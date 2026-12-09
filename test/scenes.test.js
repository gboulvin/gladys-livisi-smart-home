import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createSceneActions } from '../src/scenes.js';
import { startedController } from './helpers.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const outputsOf = (key) =>
  manifest.scene_actions.find((a) => a.key === key).outputs.map((o) => o.key);

test('set_target_temperature commands the thermostat and returns declared outputs', async () => {
  const { gladys, controller, fake } = await startedController();
  const actions = createSceneActions(controller);
  const device = gladys.externalIds('device', 'thermo1').device;
  const outputs = await actions.set_target_temperature(gladys, {
    fields: { device, temperature: 19 },
  });
  assert.deepEqual(outputs, { applied: true });
  assert.deepEqual(fake.writes.at(-1).params, { pointTemperature: 19 });
  assert.deepEqual(Object.keys(outputs), outputsOf('set_target_temperature'));
});

test('set_target_temperature reports a device that is not a thermostat', async () => {
  const { gladys, controller, fake } = await startedController();
  const actions = createSceneActions(controller);
  const device = gladys.externalIds('device', 'plug1').device;
  assert.deepEqual(
    await actions.set_target_temperature(gladys, { fields: { device, temperature: 19 } }),
    { applied: false },
  );
  assert.equal(fake.writes.length, 0);
});

test('set_shutter_position clamps the position to 0-100', async () => {
  const { gladys, controller, fake } = await startedController();
  const actions = createSceneActions(controller);
  const device = gladys.externalIds('device', 'shutter1').device;
  assert.deepEqual(
    await actions.set_shutter_position(gladys, { fields: { device, position: 150 } }),
    { applied: true },
  );
  assert.deepEqual(fake.writes.at(-1).params, { shutterLevel: 100 });
});

test('refresh_devices returns the number of devices', async () => {
  const { gladys, controller } = await startedController();
  const actions = createSceneActions(controller);
  const outputs = await actions.refresh_devices(gladys, { fields: {} });
  assert.deepEqual(outputs, { devices: 5 });
  assert.deepEqual(Object.keys(outputs), outputsOf('refresh_devices'));
});
