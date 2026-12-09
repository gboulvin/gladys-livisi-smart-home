// Shared fixtures: a fake SHC (client double) and its devices.
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { createController } from '../src/controller.js';

export const SHC_DEVICES = [
  {
    id: 'plug1',
    type: 'PSS',
    name: 'Desk plug',
    capabilities: [
      { id: 'cap-switch', type: 'SwitchActuator', state: { onState: { value: true } } },
    ],
  },
  {
    id: 'thermo1',
    type: 'RST',
    name: 'Living room',
    capabilities: [
      { id: 'cap-set', type: 'RoomSetpoint', state: { pointTemperature: { value: 21.5 } } },
      { id: 'cap-temp', type: 'TemperatureSensor', state: { temperature: { value: 20.1 } } },
      { id: 'cap-hum', type: 'HumiditySensor', state: { humidity: { value: 45 } } },
    ],
  },
  {
    id: 'win1',
    type: 'WDS',
    name: 'Window',
    capabilities: [
      { id: 'cap-win', type: 'WindowDoorSensor', state: { isOpen: { value: false } } },
    ],
  },
  {
    id: 'shutter1',
    type: 'ROL',
    name: 'Shutter',
    capabilities: [
      { id: 'cap-roll', type: 'RollerShutterActuator', state: { shutterLevel: { value: 100 } } },
    ],
  },
  {
    id: 'remote1',
    type: 'BRC8',
    name: 'Remote',
    capabilities: [{ id: 'cap-btn', type: 'PushButtonSensor', state: {} }],
  },
  { id: 'shc', type: 'SHC', name: 'Controller', capabilities: [] },
];

/** A client double: records the writes, lets a test push events. */
export function fakeClientFactory({ devices = SHC_DEVICES, loginError } = {}) {
  const fake = { writes: [], onEvent: null, onClose: null, closed: false, logins: 0 };
  const createClient = () => ({
    async login() {
      fake.logins += 1;
      if (loginError) throw loginError;
    },
    async getDevices() {
      return devices;
    },
    async setState(capabilityId, params) {
      fake.writes.push({ capabilityId, params });
    },
    openEvents(onEvent, onClose) {
      fake.onEvent = onEvent;
      fake.onClose = onClose;
      return () => {
        fake.closed = true;
      };
    },
  });
  return { createClient, fake };
}

export async function startedController(options) {
  const gladys = createFakeGladys();
  const { createClient, fake } = fakeClientFactory(options);
  const controller = createController(gladys, { createClient });
  await controller.configure({ host: '192.168.1.50', password: 'secret' });
  return { gladys, controller, fake };
}

export const flush = () => new Promise((resolve) => setImmediate(resolve));
