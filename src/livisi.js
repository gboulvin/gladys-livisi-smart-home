// -----------------------------------------------------------------------------
// Client of the LIVISI Smart Home Controller (SHC) local API.
//
// The SHC (classic, "SHC 1/2") serves a REST API and an event WebSocket on its
// port 8080, over plain HTTP, on the home network: nothing goes through the
// LIVISI cloud. The calls mirror the `aiolivisi` library used by the Home
// Assistant integration:
//   POST /auth/token            login (user `admin` + the SHC password)
//   GET  /device, /capability   the devices and the capabilities they expose
//   GET  /capability/<id>/state the current values of one capability
//   POST /action                SetState on a capability
//   WS   /events?token=...      state changes, button presses, in real time
//
// `fetch` and `WebSocket` are injectable so the tests never touch the network.
// -----------------------------------------------------------------------------

import { randomUUID } from 'node:crypto';

export const SHC_PORT = 8080;
const USERNAME = 'admin';
// Public client credentials of the SHC OAuth endpoint (the same for every SHC).
const CLIENT_AUTH = `Basic ${Buffer.from('clientId:clientPass').toString('base64')}`;
const REQUEST_TIMEOUT_MS = 10_000;

export class LivisiError extends Error {
  constructor(message, { code } = {}) {
    super(message);
    this.name = 'LivisiError';
    this.code = code;
  }
}

/**
 * @param {{ host: string, password: string }} connection
 * @param {{ fetch?: typeof fetch, WebSocket?: typeof WebSocket }} [deps]
 */
export function createLivisiClient({ host, password }, deps = {}) {
  const doFetch = deps.fetch ?? globalThis.fetch;
  const WebSocketImpl = deps.WebSocket ?? globalThis.WebSocket;
  const baseUrl = `http://${host}:${SHC_PORT}`;
  let token = null;

  async function send(method, path, { body, headers, retryOnExpiry = true } = {}) {
    let response;
    try {
      response = await doFetch(`${baseUrl}${path}`, {
        method,
        headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...headers },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (err) {
      throw new LivisiError(`SHC unreachable: ${err.message}`, { code: 'unreachable' });
    }
    const data = await response.json().catch(() => null);
    // 2007 = expired token: log in again once, then replay the request.
    if (data?.errorcode === 2007 && retryOnExpiry && headers?.Authorization?.startsWith('Bearer')) {
      await login();
      return send(method, path, { body, retryOnExpiry: false });
    }
    if (data?.errorcode === 2009) {
      throw new LivisiError('Wrong SHC password', { code: 'wrong_password' });
    }
    if (!response.ok || data?.errorcode !== undefined) {
      throw new LivisiError(`SHC answered ${response.status} ${data?.errorcode ?? ''}`.trim(), {
        code: 'http',
      });
    }
    return data;
  }

  const authorized = (method, path, body) =>
    send(method, path, { body, headers: { Authorization: `Bearer ${token}` } });

  async function login() {
    const data = await send('POST', '/auth/token', {
      headers: { Authorization: CLIENT_AUTH },
      body: { username: USERNAME, password, grant_type: 'password' },
      retryOnExpiry: false,
    });
    if (!data?.access_token) {
      throw new LivisiError('The SHC sent no access token', { code: 'wrong_password' });
    }
    token = data.access_token;
  }

  async function setState(capabilityId, params) {
    const wrapped = Object.fromEntries(
      Object.entries(params).map(([key, value]) => [key, { type: 'Constant', value }]),
    );
    await authorized('POST', '/action', {
      id: randomUUID().replaceAll('-', ''),
      type: 'SetState',
      namespace: 'core.RWE',
      target: `/capability/${capabilityId}`,
      params: wrapped,
    });
  }

  return {
    login,

    /** Devices with their capabilities (`{ id, type, name, capabilities: [{ id, type, state }] }`). */
    async getDevices() {
      const [devices, capabilities] = await Promise.all([
        authorized('GET', '/device'),
        authorized('GET', '/capability'),
      ]);
      const byDevice = new Map();
      for (const capability of capabilities) {
        const deviceId = String(capability.device ?? '')
          .split('/')
          .pop();
        if (!deviceId) continue;
        if (!byDevice.has(deviceId)) byDevice.set(deviceId, []);
        byDevice.get(deviceId).push({ id: capability.id, type: capability.type });
      }
      const withStates = await Promise.all(
        devices.map(async (device) => {
          const caps = await Promise.all(
            (byDevice.get(device.id) ?? []).map(async (cap) => ({
              ...cap,
              state: await authorized('GET', `/capability/${cap.id}/state`).catch(() => ({})),
            })),
          );
          return {
            id: device.id,
            type: device.type,
            name: device.config?.name ?? device.id,
            capabilities: caps,
          };
        }),
      );
      return withStates;
    },

    setState,

    /**
     * Open the event stream. `onEvent` gets `{ type, source, properties }`;
     * `onClose` runs once when the stream ends. Returns a `close` function.
     */
    openEvents(onEvent, onClose) {
      const socket = new WebSocketImpl(
        `ws://${host}:${SHC_PORT}/events?token=${encodeURIComponent(token)}`,
      );
      let closed = false;
      const finish = () => {
        if (!closed) {
          closed = true;
          onClose();
        }
      };
      socket.addEventListener('message', (message) => {
        try {
          const event = JSON.parse(message.data);
          if (event && typeof event === 'object' && event.properties) onEvent(event);
        } catch {
          // Not JSON: nothing to do with it.
        }
      });
      socket.addEventListener('close', finish);
      socket.addEventListener('error', finish);
      return () => {
        closed = true;
        socket.close();
      };
    },
  };
}
