import { useEffect, useRef, useState } from 'react';
import { ArrowRight, ClipboardPlus, Sparkles } from 'lucide-react';
import {
  ASSISTANT_TOPICS, assessLocally, getAssistantActions, parseAssistantAssessment,
  type AssistantAssessment, type AssistantContext, type AssistantTopic,
} from '../engine/assistant';
import { EVENT_TYPE_LABELS, SEVERITY_LABELS, formatBrlFromCents } from '../engine/weatherEngine';

interface AssistantViewProps {
  context: AssistantContext;
  headline: string;
  exposedValueCents: number;
  onAddRecommendation: (id: string) => void;
  onOpenChecklist: () => void;
}

interface Connection {
  available: boolean;
  requiresAccessCode: boolean;
}

const isPagesBuild = import.meta.env.MODE === 'pages';

export function AssistantView({
  context, headline, exposedValueCents, onAddRecommendation, onOpenChecklist,
}: AssistantViewProps) {
  const [topic, setTopic] = useState<AssistantTopic>('scenario');
  const [connection, setConnection] = useState<Connection | null>(null);
  const [accessCode, setAccessCode] = useState('');
  const [assessment, setAssessment] = useState<AssistantAssessment | null>(null);
  const [isAi, setIsAi] = useState(false);
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState('');
  const requestRef = useRef<AbortController | null>(null);
  const actions = getAssistantActions(context);
  const result = assessment ?? assessLocally({ topic, context }, headline);

  useEffect(() => {
    if (isPagesBuild) return;
    const controller = new AbortController();
    fetch('/api/assistant/status', { signal: controller.signal, cache: 'no-store' })
      .then(async (response) => {
        if (!response.ok) throw new Error('Status indisponível');
        const status = await response.json() as Partial<Connection>;
        setConnection({
          available: status.available === true,
          requiresAccessCode: status.requiresAccessCode === true,
        });
      })
      .catch(() => {
        if (!controller.signal.aborted) setConnection({ available: false, requiresAccessCode: false });
      });
    return () => {
      controller.abort();
      requestRef.current?.abort();
    };
  }, []);

  async function consultAi() {
    if (isPagesBuild || !connection?.available || requestRef.current) return;
    const controller = new AbortController();
    requestRef.current = controller;
    setPending(true);
    setNotice('');
    setAssessment(null);
    setIsAi(false);
    try {
      const response = await fetch('/api/assistant', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(accessCode.trim() ? { Authorization: `Bearer ${accessCode.trim()}` } : {}),
        },
        body: JSON.stringify({ topic, context }),
        signal: controller.signal,
      });
      if (!response.ok) {
        const error = await response.json().catch(() => null);
        throw new Error(typeof error?.error === 'string' ? error.error : 'A consulta com IA falhou.');
      }
      const next = parseAssistantAssessment(await response.json(), actions.map(({ key }) => key));
      if (!next) throw new Error('A consulta retornou uma resposta incompleta.');
      setAssessment(next);
      setIsAi(true);
    } catch (error) {
      if (!controller.signal.aborted) {
        setNotice(error instanceof Error ? error.message : 'A consulta com IA falhou.');
      }
    } finally {
      requestRef.current = null;
      if (!controller.signal.aborted) setPending(false);
    }
  }

  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-sky-400/30 bg-[#0b1b30]/95 p-5 sm:p-6">
        <div className="flex items-center gap-3">
          <Sparkles className="size-6 shrink-0 text-sky-300" aria-hidden="true" />
          <h1 className="text-2xl font-bold text-white">Assistente ELEVA</h1>
        </div>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-300">
          Interprete o cenário simulado, revise a exposição do patrimônio e leve ações de preparação ao checklist.
        </p>
        <dl className="mt-5 grid grid-cols-2 gap-3 text-sm md:grid-cols-4">
          <div><dt className="text-slate-400">Cenário</dt><dd className="mt-1 font-semibold">{EVENT_TYPE_LABELS[context.event]}</dd></div>
          <div><dt className="text-slate-400">Nível simulado</dt><dd className="mt-1 font-semibold">{SEVERITY_LABELS[context.severity]}</dd></div>
          <div><dt className="text-slate-400">Bens em risco</dt><dd className="mt-1 font-semibold">{context.atRiskCount} de {context.assetCount}</dd></div>
          <div><dt className="text-slate-400">Valor conhecido exposto</dt><dd className="mt-1 break-words font-semibold">{formatBrlFromCents(exposedValueCents)}</dd></div>
        </dl>
      </section>

      <section className="rounded-xl border border-white/12 bg-[#081324]/95 p-5 sm:p-6">
        <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); void consultAi(); }}>
          <label className="block text-sm font-semibold text-slate-200">
            O que você quer revisar?
            <select
              className="mt-2 block w-full max-w-sm rounded-lg border border-white/20 bg-slate-900 p-2.5"
              value={topic}
              disabled={pending}
              onChange={(event) => {
                setTopic(event.target.value as AssistantTopic);
                setAssessment(null);
                setIsAi(false);
                setNotice('');
              }}
            >
              {Object.entries(ASSISTANT_TOPICS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          {connection?.available && connection.requiresAccessCode && (
            <label className="block text-sm font-semibold text-slate-200">
              Código de acesso à IA
              <input
                type="password"
                value={accessCode}
                onChange={(event) => setAccessCode(event.target.value)}
                maxLength={200}
                autoComplete="off"
                className="mt-2 block w-full max-w-sm rounded-lg border border-white/20 bg-slate-900 p-2.5"
                required
              />
            </label>
          )}
          {connection?.available ? (
            <>
              <p className="max-w-xl text-sm text-slate-400">
                A consulta envia ao Gemini apenas indicadores simulados, contagens e códigos das ações padrão, sem nomes, descrições ou valores do patrimônio.
              </p>
              <button type="submit" disabled={pending} className="inline-flex items-center gap-2 rounded-lg bg-sky-400 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-sky-300 disabled:opacity-60">
                <Sparkles className="size-4" aria-hidden="true" />
                {pending ? 'Analisando com IA…' : 'Analisar com IA'}
              </button>
            </>
          ) : (
            <p className="text-sm text-slate-400" role="status">
              {isPagesBuild
                ? 'No GitHub Pages, o assistente usa análise local.'
                : connection === null
                  ? 'Verificando a conexão com a IA…'
                  : 'IA indisponível. A análise local está disponível abaixo.'}
            </p>
          )}
          {notice && <p className="text-sm text-amber-200" role="alert">{notice}</p>}
        </form>
      </section>

      <section className="rounded-xl border border-white/12 bg-[#081324]/95 p-5 sm:p-6" aria-busy={pending}>
        <div aria-live="polite">
          <h2 className="text-lg font-bold text-white">{isAi ? 'Análise do Gemini' : 'Análise local'}</h2>
          <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-200">{result.interpretation}</p>
        </div>
        <p className="mt-3 text-sm text-slate-400">
          Use as sugestões para preparação em condições seguras. Em uma emergência real, siga a Defesa Civil e priorize as pessoas.
        </p>
        <ul className="mt-4 divide-y divide-white/10">
          {result.actionIds.map((id) => {
            const action = actions.find(({ key }) => key === id);
            return action && (
              <li key={id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p className="font-semibold text-white">{action.title}</p>
                  <p className="mt-1 text-sm text-slate-400">{action.description}</p>
                </div>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => onAddRecommendation(id)}
                  className="inline-flex shrink-0 self-start items-center gap-2 rounded-lg border border-sky-400/30 px-3 py-2 text-sm font-semibold text-sky-200 hover:bg-sky-400/10 disabled:opacity-50"
                >
                  <ClipboardPlus className="size-4" aria-hidden="true" /> Adicionar ao checklist
                </button>
              </li>
            );
          })}
        </ul>
        {!result.actionIds.some((id) => actions.some(({ key }) => key === id)) && (
          <p className="text-sm text-slate-400">Sem novas ações sugeridas para este cenário.</p>
        )}
        <button type="button" onClick={onOpenChecklist} className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-sky-200 hover:text-white">
          Abrir checklist <ArrowRight className="size-4" aria-hidden="true" />
        </button>
      </section>
    </div>
  );
}
