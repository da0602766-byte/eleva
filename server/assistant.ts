import { createHash, timingSafeEqual } from 'node:crypto';
import express, { type ErrorRequestHandler, type Request } from 'express';
import {
  ASSISTANT_TOPICS, getAssistantActions, parseAssistantAssessment,
  type AssistantRequest, type AssistantTopic,
} from '../src/engine/assistant.ts';
import {
  EVENT_TYPE_LABELS, RECOMMENDED_CHECKLIST_LIBRARY, SEVERITY_LABELS,
} from '../src/engine/weatherEngine.ts';

const knownActionIds = RECOMMENDED_CHECKLIST_LIBRARY.map(({ key }) => key);
const loopbackAddresses = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);
const loopbackHost = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i;
const hourMs = 60 * 60 * 1000;

function readRequest(body: unknown): AssistantRequest | null {
  if (!body || typeof body !== 'object') return null;
  const { topic, context } = body as Record<string, unknown>;
  if (typeof topic !== 'string' || !Object.hasOwn(ASSISTANT_TOPICS, topic) ||
    !context || typeof context !== 'object') return null;
  const { event, severity, lightning, existingActionIds } = context as Record<string, unknown>;
  const values = context as Record<string, unknown>;
  const limits = {
    waterCm: 600, windKmh: 180, rainMmH: 200, hail: 3,
    assetCount: 1_000_000, atRiskCount: 1_000_000, pendingCount: 1_000_000,
  };
  if (typeof event !== 'string' || !Object.hasOwn(EVENT_TYPE_LABELS, event) ||
    typeof severity !== 'string' || !Object.hasOwn(SEVERITY_LABELS, severity) ||
    typeof lightning !== 'boolean' || !Array.isArray(existingActionIds) ||
    existingActionIds.length > knownActionIds.length ||
    existingActionIds.some((id) => typeof id !== 'string' || !knownActionIds.includes(id)) ||
    !Object.entries(limits).every(([key, max]) => {
      const value = values[key];
      return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= max &&
        (key === 'windKmh' || key === 'rainMmH' || Number.isInteger(value));
    })) return null;
  const { waterCm, windKmh, rainMmH, hail, assetCount, atRiskCount, pendingCount } =
    values as Record<keyof typeof limits, number>;
  if (atRiskCount > assetCount) return null;
  return {
    topic: topic as AssistantTopic,
    context: {
      event: event as keyof typeof EVENT_TYPE_LABELS,
      severity: severity as keyof typeof SEVERITY_LABELS,
      waterCm, windKmh, rainMmH, hail, lightning, assetCount, atRiskCount, pendingCount,
      existingActionIds: [...new Set(existingActionIds)],
    },
  };
}

function sameOrigin(req: Request): boolean {
  if (req.get('Sec-Fetch-Site') === 'cross-site') return false;
  const origin = req.get('Origin');
  if (!origin) return true;
  try {
    const url = new URL(origin);
    return (url.protocol === 'http:' || url.protocol === 'https:') && url.host === req.get('Host');
  } catch {
    return false;
  }
}

const hash = (value: string) => createHash('sha256').update(value).digest();

const instructions = [
  'Você é o assistente de planejamento preventivo do ELEVA, da NORDEN Sistemas.',
  'Responda em português do Brasil, com interpretação curta (até 350 caracteres) e até três IDs da lista de ações permitidas, em ordem de prioridade.',
  'Descreva somente o cenário hipotético e os dados fornecidos. O texto é explicativo, sem instruções operacionais.',
  'Não invente medições, previsões, perdas financeiras, diagnósticos ou fatos sobre o local.',
  'As ações são apenas para preparação em condições seguras. Não oriente evacuação, movimentação de bens em emergência, intervenções elétricas ou decisões de segurança.',
  'Selecione poucos IDs relevantes para a pergunta. Quando a lista estiver vazia, use uma lista vazia.',
].join(' ');

export function createAssistantRouter(env: NodeJS.ProcessEnv, requestGemini = fetch) {
  const router = express.Router();
  const apiKey = env.GEMINI_API_KEY?.trim();
  const model = env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite';
  const accessCode = env.ELEVA_AI_ACCESS_CODE?.trim();
  const codeDigest = accessCode ? hash(accessCode) : null;
  const available = Boolean(apiKey && /^gemini-[a-z0-9.-]+$/.test(model));
  const hourlyLimit = Number(env.ELEVA_AI_REQUESTS_PER_HOUR ?? 30);
  const limit = Number.isSafeInteger(hourlyLimit) && hourlyLimit > 0 ? hourlyLimit : 30;
  const sentAt: number[] = [];
  let inFlight = 0;

  function permitsLocalAccess(req: Request): boolean {
    return loopbackHost.test(req.get('Host') ?? '') &&
      loopbackAddresses.has(req.socket?.remoteAddress ?? '');
  }

  router.use('/api/assistant', (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  router.get('/api/assistant/status', (req, res) => {
    res.json({
      available: available && (Boolean(codeDigest) || permitsLocalAccess(req)),
      requiresAccessCode: Boolean(codeDigest),
    });
  });

  router.post('/api/assistant', (req, res, next) => {
    if (!sameOrigin(req)) {
      res.status(403).json({ error: 'Acesso à IA permitido apenas a partir do ELEVA.' });
      return;
    }
    if (!available || (!codeDigest && !permitsLocalAccess(req))) {
      res.status(503).json({ error: 'IA indisponível neste servidor.' });
      return;
    }
    const authorization = req.get('Authorization') ?? '';
    if (codeDigest && (!authorization.startsWith('Bearer ') ||
      !timingSafeEqual(codeDigest, hash(authorization.slice(7))))) {
      res.status(401).json({ error: 'Informe um código de acesso válido.' });
      return;
    }
    if (!req.is('application/json')) {
      res.status(415).json({ error: 'Envie o cenário em JSON.' });
      return;
    }
    next();
  }, express.json({ limit: '4kb', inflate: false }), async (req, res) => {
    const input = readRequest(req.body);
    if (!input) {
      res.status(400).json({ error: 'Dados do cenário inválidos.' });
      return;
    }
    const now = Date.now();
    while (sentAt.length && sentAt[0] <= now - hourMs) sentAt.shift();
    if (inFlight >= 2 || sentAt.length >= limit) {
      const wait = sentAt.length >= limit ? Math.ceil((sentAt[0] + hourMs - now) / 1000) : 10;
      res.set('Retry-After', String(wait)).status(429).json({ error: 'Limite de consultas atingido. Tente mais tarde.' });
      return;
    }
    sentAt.push(now);
    inFlight += 1;
    const actions = getAssistantActions(input.context).map(({ key, title }) => ({ id: key, title }));
    try {
      const upstream = await requestGemini(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey! },
          signal: AbortSignal.timeout(15_000),
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: instructions }] },
            contents: [{ role: 'user', parts: [{ text: JSON.stringify({ ...input, actions }) }] }],
            generationConfig: {
              maxOutputTokens: 1000,
              responseMimeType: 'application/json',
              responseSchema: {
                type: 'OBJECT',
                required: ['interpretation', 'actionIds'],
                properties: {
                  interpretation: { type: 'STRING' },
                  actionIds: { type: 'ARRAY', items: { type: 'STRING' } },
                },
              },
            },
          }),
        },
      );
      if (!upstream.ok) {
        console.warn(`Gemini respondeu com HTTP ${upstream.status}.`);
        await upstream.body?.cancel();
        res.status(502).json({ error: 'O provedor de IA está indisponível. Tente novamente.' });
        return;
      }
      const payload = await upstream.json() as {
        candidates?: { finishReason?: string; content?: { parts?: { text?: string; thought?: boolean }[] } }[];
      };
      const candidate = payload.candidates?.[0];
      const output = candidate?.content?.parts?.filter((part) => !part.thought).map((part) => part.text ?? '').join('');
      const assessment = candidate?.finishReason === 'STOP' && output
        ? parseAssistantAssessment(JSON.parse(output), actions.map(({ id }) => id))
        : null;
      if (!assessment) {
        res.status(502).json({ error: 'O provedor retornou uma análise incompleta.' });
        return;
      }
      res.json(assessment);
    } catch (error) {
      const timeout = error instanceof Error && error.name === 'TimeoutError';
      res.status(timeout ? 504 : 502).json({ error: 'Não foi possível obter a análise com IA. Tente novamente.' });
    } finally {
      inFlight -= 1;
    }
  });

  const handleJsonError: ErrorRequestHandler = (error, _req, res, _next) => {
    if (error.status === 413) {
      res.status(413).json({ error: 'O cenário excede o tamanho permitido.' });
      return;
    }
    res.status(error.status === 415 ? 415 : 400).json({ error: 'Não foi possível ler os dados do cenário.' });
  };
  router.use('/api/assistant', handleJsonError);
  return router;
}
