import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LivisiError, createLivisiClient } from '../src/livisi.js';

const json = (body, status = 200) => ({ ok: status < 400, status, json: async () => body });

function routedFetch(routes) {
  const calls = [];
  const fetch = async (url, init) => {
    const path = new URL(url).pathname;
    calls.push({ url, method: init.method, headers: init.headers, body: init.body });
    const route = routes[`${init.method} ${path}`];
    if (!route) throw new Error(`unexpected ${init.method} ${path}`);
    return route(init);
  };
  return { fetch, calls };
}

test('login posts the admin credentials to the SHC and keeps the token', async () => {
  const { fetch, calls } = routedFetch({
    'POST /auth/token': () => json({ access_token: 'tok' }),
    'GET /device': () => json([]),
    'GET /capability': () => json([]),
  });
  const client = createLivisiClient({ host: '10.0.0.2', password: 'pw' }, { fetch });
  await client.login();
  await client.getDevices();
  assert.equal(calls[0].url, 'http://10.0.0.2:8080/auth/token');
  assert.deepEqual(JSON.parse(calls[0].body), {
    username: 'admin',
    password: 'pw',
    grant_type: 'password',
  });
  assert.equal(calls[1].headers.Authorization, 'Bearer tok');
});

test('a wrong password is reported as such', async () => {
  const { fetch } = routedFetch({ 'POST /auth/token': () => json({ errorcode: 2009 }, 401) });
  const client = createLivisiClient({ host: 'h', password: 'bad' }, { fetch });
  await assert.rejects(
    client.login(),
    (err) => err instanceof LivisiError && err.code === 'wrong_password',
  );
});

test('an unreachable SHC is reported as such', async () => {
  const fetch = async () => {
    throw new Error('ECONNREFUSED');
  };
  const client = createLivisiClient({ host: 'h', password: 'pw' }, { fetch });
  await assert.rejects(client.login(), (err) => err.code === 'unreachable');
});

test('getDevices joins devices, capabilities and capability states', async () => {
  const { fetch } = routedFetch({
    'POST /auth/token': () => json({ access_token: 'tok' }),
    'GET /device': () => json([{ id: 'd1', type: 'PSS', config: { name: 'Plug' } }]),
    'GET /capability': () => json([{ id: 'c1', type: 'SwitchActuator', device: '/device/d1' }]),
    'GET /capability/c1/state': () => json({ onState: { value: true } }),
  });
  const client = createLivisiClient({ host: 'h', password: 'pw' }, { fetch });
  await client.login();
  const [device] = await client.getDevices();
  assert.equal(device.name, 'Plug');
  assert.deepEqual(device.capabilities, [
    { id: 'c1', type: 'SwitchActuator', state: { onState: { value: true } } },
  ]);
});

test('setState sends a SetState action on the capability', async () => {
  const { fetch, calls } = routedFetch({
    'POST /auth/token': () => json({ access_token: 'tok' }),
    'POST /action': () => json({}),
  });
  const client = createLivisiClient({ host: 'h', password: 'pw' }, { fetch });
  await client.login();
  await client.setState('c1', { onState: true });
  const body = JSON.parse(calls.at(-1).body);
  assert.equal(body.type, 'SetState');
  assert.equal(body.target, '/capability/c1');
  assert.deepEqual(body.params, { onState: { type: 'Constant', value: true } });
});

test('openEvents forwards the JSON events and reports the close once', () => {
  const listeners = {};
  class FakeSocket {
    constructor(url) {
      FakeSocket.url = url;
    }
    addEventListener(name, cb) {
      listeners[name] = cb;
    }
    close() {}
  }
  const events = [];
  let closes = 0;
  const client = createLivisiClient({ host: 'h', password: 'pw' }, { WebSocket: FakeSocket });
  client.openEvents(
    (e) => events.push(e),
    () => (closes += 1),
  );
  listeners.message({ data: JSON.stringify({ type: 'StateChanged', properties: { a: 1 } }) });
  listeners.message({ data: 'not json' });
  listeners.error();
  listeners.close();
  assert.equal(events.length, 1);
  assert.equal(closes, 1);
  assert.match(FakeSocket.url, /^ws:\/\/h:8080\/events\?token=/);
});
