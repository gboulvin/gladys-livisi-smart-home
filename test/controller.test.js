import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { LivisiError } from '../src/livisi.js';
import { TRIGGERS, createController } from '../src/controller.js';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { fakeClientFactory, flush, startedController } from './helpers.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const id = (gladys, shcId, feature) => gladys.externalIds('device', shcId).feature(feature);

test('connecting publishes the devices, their states and the connected status', async () => {
  const { gladys, fake } = await startedController();
  assert.equal(gladys.fake.discoveredDevices.length, 5);
  assert.equal(gladys.fake.lastState(id(gladys, 'plug1', 'onState')), 1);
  assert.equal(gladys.fake.connectionStatus.connected, true);
  assert.equal(typeof fake.onEvent, 'function');
});

test('an unconfigured integration reports it and does not connect', async () => {
  const gladys = createFakeGladys();
  const { createClient, fake } = fakeClientFactory();
  const controller = createController(gladys, { createClient });
  assert.equal(await controller.configure({ host: '', password: '' }), false);
  assert.equal(fake.logins, 0);
  assert.equal(gladys.fake.connectionStatus.connected, false);
});

test('a wrong password is reported and not retried', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const gladys = createFakeGladys();
  const { createClient, fake } = fakeClientFactory({
    loginError: new LivisiError('bad', { code: 'wrong_password' }),
  });
  const controller = createController(gladys, { createClient });
  assert.equal(await controller.configure({ host: 'h', password: 'bad' }), false);
  t.mock.timers.tick(120_000);
  assert.equal(fake.logins, 1);
  assert.equal(gladys.fake.connectionStatus.connected, false);
});

test('an unreachable SHC is retried with a backoff, and stops with the integration', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const gladys = createFakeGladys();
  const { createClient, fake } = fakeClientFactory({
    loginError: new LivisiError('down', { code: 'unreachable' }),
  });
  const controller = createController(gladys, { createClient });
  await controller.configure({ host: 'h', password: 'pw' });
  t.mock.timers.tick(5_000);
  await flush();
  assert.equal(fake.logins, 2);
  controller.stop();
  t.mock.timers.tick(120_000);
  await flush();
  assert.equal(fake.logins, 2);
});

test('a closed event stream triggers a reconnection', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { fake, controller } = await startedController();
  fake.onClose();
  t.mock.timers.tick(5_000);
  await flush();
  assert.equal(fake.logins, 2);
  controller.stop();
});

test('a state event is published on the matching feature', async () => {
  const { gladys, fake } = await startedController();
  fake.onEvent({
    type: 'StateChanged',
    source: '/capability/cap-switch',
    properties: { onState: false },
  });
  await flush();
  assert.equal(gladys.fake.lastState(id(gladys, 'plug1', 'onState')), 0);
  fake.onEvent({
    type: 'StateChanged',
    source: '/capability/cap-temp',
    properties: { temperature: 19.5 },
  });
  await flush();
  assert.equal(gladys.fake.lastState(id(gladys, 'thermo1', 'temperature')), 19.5);
});

test('opening and reachability changes fire their triggers with declared data only', async () => {
  const { gladys, fake } = await startedController();
  fake.onEvent({
    type: 'StateChanged',
    source: '/capability/cap-win',
    properties: { isOpen: true },
  });
  fake.onEvent({
    type: 'StateChanged',
    source: '/device/win1',
    properties: { isReachable: false },
  });
  // Same reachability again: no second event.
  fake.onEvent({
    type: 'StateChanged',
    source: '/device/win1',
    properties: { isReachable: false },
  });
  await flush();
  const events = gladys.fake.sceneEvents;
  assert.deepEqual(
    events.map((e) => e.key),
    [TRIGGERS.OPENING_CHANGED, TRIGGERS.REACHABILITY_CHANGED],
  );
  assert.equal(events[0].data.state, 'open');
  assert.equal(events[1].data.state, 'unreachable');
  for (const event of events) {
    const trigger = manifest.scene_triggers.find((t) => t.key === event.key);
    const declared = [...trigger.fields, ...trigger.variables].map((f) => f.key);
    for (const key of Object.keys(event.data))
      assert.ok(declared.includes(key), `${event.key}.${key}`);
    assert.equal(event.data.device, gladys.externalIds('device', 'win1').device);
    const options = trigger.fields.find((f) => f.key === 'state').options.map((o) => o.value);
    assert.ok(options.includes(event.data.state));
  }
});

test('a button press updates the button feature and fires button_pressed', async () => {
  const { gladys, fake } = await startedController();
  fake.onEvent({
    type: 'ButtonPressed',
    source: '/capability/cap-btn',
    properties: { index: 2, type: 'LongPress' },
  });
  await flush();
  assert.equal(gladys.fake.lastState(id(gladys, 'remote1', 'button')), 3);
  const [event] = gladys.fake.sceneEvents;
  assert.equal(event.key, TRIGGERS.BUTTON_PRESSED);
  assert.deepEqual(
    { button: event.data.button, press: event.data.press },
    { button: 2, press: 'long' },
  );
});

test('every trigger the code fires is declared in the manifest, and vice versa', () => {
  assert.deepEqual(
    manifest.scene_triggers.map((t) => t.key).sort(),
    Object.values(TRIGGERS).sort(),
  );
});

test('onSetValue writes the SHC parameter and publishes the new state', async () => {
  const { gladys, controller, fake } = await startedController();
  const feature = { external_id: id(gladys, 'plug1', 'onState') };
  await controller.setFeature(feature, 0);
  assert.deepEqual(fake.writes.at(-1), { capabilityId: 'cap-switch', params: { onState: false } });
  assert.equal(gladys.fake.lastState(feature.external_id), 0);
  await controller.setFeature({ external_id: id(gladys, 'thermo1', 'pointTemperature') }, 22);
  assert.deepEqual(fake.writes.at(-1), {
    capabilityId: 'cap-set',
    params: { pointTemperature: 22 },
  });
});

test('a read-only feature refuses a command', async () => {
  const { gladys, controller } = await startedController();
  await assert.rejects(
    controller.setFeature({ external_id: id(gladys, 'win1', 'isOpen') }, 1),
    /not controllable/,
  );
});

test('summary counts the devices and the unreachable ones', async () => {
  const { controller, fake } = await startedController();
  fake.onEvent({
    type: 'StateChanged',
    source: '/device/plug1',
    properties: { isReachable: false },
  });
  await flush();
  const summary = controller.summary();
  assert.equal(summary.devices, 5);
  assert.equal(summary.unreachable, 1);
  assert.ok(summary.firstTemperature.endsWith(':temperature'));
});
