import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { buildDevices } from '../src/devices/index.js';
import { SHC_DEVICES } from './helpers.js';

const gladys = createFakeGladys();
const catalog = buildDevices(gladys, SHC_DEVICES);
const byName = (name) => catalog.devices.find((device) => device.name === name);

test('devices without a supported capability (the SHC itself) are skipped', () => {
  assert.equal(catalog.devices.length, 5);
  assert.equal(byName('Controller'), undefined);
});

test('external ids are built from the SHC device id, not from its name', () => {
  assert.equal(byName('Desk plug').external_id, gladys.externalIds('device', 'plug1').device);
});

test('Gladys accepts the discovery payload', async () => {
  const fresh = createFakeGladys();
  await fresh.publishDiscoveredDevices(catalog.devices);
  assert.equal(fresh.fake.discoveredDevices.length, 5);
});

test('every feature carries the columns Gladys needs to create it', () => {
  for (const device of catalog.devices) {
    for (const feature of device.features) {
      const where = `${device.name} / ${feature.name}`;
      assert.ok(feature.name, `${where}: name`);
      assert.ok(Number.isFinite(feature.min), `${where}: min`);
      assert.ok(Number.isFinite(feature.max), `${where}: max`);
      assert.ok(feature.min <= feature.max, `${where}: min <= max`);
      assert.equal(typeof feature.read_only, 'boolean', `${where}: read_only`);
      assert.equal(typeof feature.has_feedback, 'boolean', `${where}: has_feedback`);
    }
  }
});

test('the thermostat exposes target temperature, temperature and humidity', () => {
  const categories = byName('Living room').features.map((feature) => feature.category);
  assert.deepEqual(categories, ['thermostat', 'temperature-sensor', 'humidity-sensor']);
});

test('initial states are converted to Gladys values', () => {
  const states = Object.fromEntries(
    catalog.initialStates.map((s) => [s.device_feature_external_id.split(':').pop(), s.state]),
  );
  assert.equal(states.onState, 1);
  assert.equal(states.isOpen, 0);
  assert.equal(states.pointTemperature, 21.5);
  assert.equal(states.shutterLevel, 100);
});

test('the wall transmitter gets a button feature', () => {
  assert.deepEqual(
    byName('Remote').features.map((feature) => feature.category),
    ['button'],
  );
});

test('only the commandable features have a write binding', () => {
  const writable = [...catalog.bindings.values()]
    .filter((b) => b.spec.command)
    .map((b) => b.property);
  assert.deepEqual(writable.sort(), ['onState', 'pointTemperature', 'shutterLevel']);
});
