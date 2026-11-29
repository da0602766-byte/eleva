import assert from 'node:assert/strict';
import { once } from 'node:events';
import test, { type TestContext } from 'node:test';
import express from 'express';
import { createAssistantRouter } from './assistant';

const validRequest = {
  topic: 'scenario',
  context: {
    event: 'estavel', severity: 'normal', waterCm: 0, windKmh: 20, rainMmH: 0, hail: 0,
    lightning: false, assetCount: 8, atRiskCount: 2, pendingCount: 2, existingActionIds: [],
  },
};

async function startApi(t: TestContext, env: NodeJS.ProcessEnv, provider?: typeof fetch) {
  const app = express();
  app.use(createAssistantRouter(env, provider));
  const server = app.listen(0, '127.0.0.1');
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  return `http://127.0.0.1:${address.port}/api/assistant`;
}

function send(url: string, data: unknown, headers?: Record<string, string>) {
  return fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(data),
  });
}

test('reports local mode when no Gemini credential is configured', async (t) => {
  const url = await startApi(t, {});
  assert.deepEqual(await (await fetch(`${url}/status`)).json(), {
    available: false, requiresAccessCode: false,
  });
  assert.equal((await send(url, validRequest)).status, 503);
});

test('checks access, strips private input fields and enforces quota', async (t) => {
  let calls = 0;
  const assessment = {
    interpretation: 'Cenário simulado sem lâmina acima do piso.',
    actionIds: ['rec_estavel_contatos'],
  };
  const provider: typeof fetch = async (address, options) => {
    calls += 1;
    assert.match(String(address), /^https:\/\/generativelanguage\.googleapis\.com\//);
    assert.equal(new Headers(options?.headers).get('x-goog-api-key'), 'test-key');
    const contents = JSON.parse(String(options?.body)).contents;
    const payload = JSON.parse(contents[0].parts[0].text);
    assert.equal(payload.context.assetCount, 8);
    assert.ok(!Object.hasOwn(payload.context, 'company'));
    assert.ok(!JSON.stringify(payload).includes('Informação privada'));
    return Response.json({
      candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(assessment) }] } }],
    });
  };
  const auth = { Authorization: 'Bearer test-access' };
  const url = await startApi(t, {
    GEMINI_API_KEY: 'test-key',
    ELEVA_AI_ACCESS_CODE: 'test-access',
    ELEVA_AI_REQUESTS_PER_HOUR: '1',
  }, provider);
  assert.equal((await send(url, validRequest)).status, 401);
  assert.equal((await send(url, validRequest, { ...auth, Origin: 'https://example.com' })).status, 403);
  assert.equal((await send(url, { ...validRequest, context: {} }, auth)).status, 400);
  assert.equal((await send(url, ' '.repeat(5000), auth)).status, 413);
  const response = await send(url, {
    ...validRequest, context: { ...validRequest.context, company: 'Informação privada' },
  }, auth);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await response.json(), assessment);
  assert.equal((await send(url, validRequest, auth)).status, 429);
  assert.equal(calls, 1);
});

test('rejects recommendations outside the local action catalog', async (t) => {
  const url = await startApi(t, { GEMINI_API_KEY: 'test-key' }, async () => Response.json({
    candidates: [{
      finishReason: 'STOP',
      content: { parts: [{ text: '{"interpretation":"Cenário estável","actionIds":["desconhecida"]}' }] },
    }],
  }));
  assert.equal((await send(url, validRequest)).status, 502);
});
