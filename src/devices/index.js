// -----------------------------------------------------------------------------
// Translation of the SHC devices into Gladys devices.
//
// A SHC device exposes "capabilities" (SwitchActuator, TemperatureSensor,
// WindowDoorSensor...), each holding named state properties. The mapping is
// driven by those PROPERTIES, which are stable across the SHC models:
//
//   onState                                -> switch (plugs, light switches)
//   pointTemperature / setpointTemperature -> thermostat target temperature
//   temperature                            -> temperature sensor
//   humidity                               -> humidity sensor
//   isOpen                                 -> opening sensor (windows, doors)
//   shutterLevel                           -> shutter position (0-100)
//   (capability named *Button*)            -> wall transmitter button
//
// The SHC device id is the platform id of the Gladys device (stable, never the
// name the user can change), so external ids survive a rename.
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
} from '@gladysassistant/integration-sdk';

export const DEVICE_TYPE = 'device';
export const BUTTON_FEATURE = 'button';

// Gladys click values for the button feature.
export const BUTTON_STATES = { short: 1, long: 3 };

const toBinary = (value) => (value === true || value === 1 ? 1 : 0);

// One entry per supported state property. `command` is the SHC parameter name
// used to write it (absent: read-only).
export const PROPERTY_SPECS = {
  onState: {
    name: 'On/Off',
    category: DEVICE_FEATURE_CATEGORIES.SWITCH,
    type: DEVICE_FEATURE_TYPES.SWITCH.BINARY,
    min: 0,
    max: 1,
    read_only: false,
    has_feedback: true,
    command: 'onState',
    fromShc: toBinary,
    toShc: (value) => value === 1,
  },
  pointTemperature: thermostatSpec('pointTemperature'),
  setpointTemperature: thermostatSpec('setpointTemperature'),
  temperature: {
    name: 'Temperature',
    category: DEVICE_FEATURE_CATEGORIES.TEMPERATURE_SENSOR,
    type: DEVICE_FEATURE_TYPES.SENSOR.DECIMAL,
    unit: DEVICE_FEATURE_UNITS.CELSIUS,
    min: -40,
    max: 100,
    read_only: true,
    has_feedback: false,
    fromShc: Number,
  },
  humidity: {
    name: 'Humidity',
    category: DEVICE_FEATURE_CATEGORIES.HUMIDITY_SENSOR,
    type: DEVICE_FEATURE_TYPES.SENSOR.DECIMAL,
    unit: DEVICE_FEATURE_UNITS.PERCENT,
    min: 0,
    max: 100,
    read_only: true,
    has_feedback: false,
    fromShc: Number,
  },
  isOpen: {
    name: 'Opening',
    category: DEVICE_FEATURE_CATEGORIES.OPENING_SENSOR,
    type: DEVICE_FEATURE_TYPES.SENSOR.BINARY,
    min: 0,
    max: 1,
    read_only: true,
    has_feedback: false,
    fromShc: toBinary,
  },
  shutterLevel: {
    name: 'Shutter position',
    category: DEVICE_FEATURE_CATEGORIES.SHUTTER,
    type: DEVICE_FEATURE_TYPES.SHUTTER.POSITION,
    unit: DEVICE_FEATURE_UNITS.PERCENT,
    min: 0,
    max: 100,
    read_only: false,
    has_feedback: true,
    command: 'shutterLevel',
    fromShc: Number,
    toShc: Number,
  },
};

function thermostatSpec(property) {
  return {
    name: 'Target temperature',
    category: DEVICE_FEATURE_CATEGORIES.THERMOSTAT,
    type: DEVICE_FEATURE_TYPES.THERMOSTAT.TARGET_TEMPERATURE,
    unit: DEVICE_FEATURE_UNITS.CELSIUS,
    min: 6,
    max: 30,
    read_only: false,
    has_feedback: true,
    command: property,
    fromShc: Number,
    toShc: Number,
  };
}

const BUTTON_SPEC = {
  name: 'Button',
  category: DEVICE_FEATURE_CATEGORIES.BUTTON,
  type: DEVICE_FEATURE_TYPES.BUTTON.CLICK,
  min: 0,
  max: 3,
  read_only: true,
  has_feedback: false,
};

const rawValue = (entry) =>
  entry && typeof entry === 'object' && 'value' in entry ? entry.value : entry;

// The discovery payload only carries the Gladys-side description of the feature.
const toFeature = (ids, key, spec) => ({
  name: spec.name,
  category: spec.category,
  type: spec.type,
  ...(spec.unit ? { unit: spec.unit } : {}),
  min: spec.min,
  max: spec.max,
  read_only: spec.read_only,
  has_feedback: spec.has_feedback,
  external_id: ids.feature(key),
  keep_history: true,
});

/**
 * Turn the SHC devices into Gladys devices.
 *
 * Returns the discovery payload and the lookup tables the controller needs:
 *  - `bindings`: feature external_id -> { capabilityId, property, spec }
 *  - `capabilities`: SHC capability id -> device external_id
 *  - `featureIds`: device external_id -> Map(property -> feature external_id)
 *  - `deviceIds`: SHC device id -> device external_id
 *  - `initialStates`: the states to publish right after discovery
 */
export function buildDevices(gladys, shcDevices) {
  const devices = [];
  const bindings = new Map();
  const capabilities = new Map();
  const deviceIds = new Map();
  const featureIds = new Map();
  const initialStates = [];

  for (const shc of shcDevices) {
    const ids = gladys.externalIds(DEVICE_TYPE, shc.id);
    const features = [];
    const ownFeatureIds = new Map();
    for (const capability of shc.capabilities) {
      for (const [property, entry] of Object.entries(capability.state ?? {})) {
        const spec = PROPERTY_SPECS[property];
        // Two capabilities exposing the same property: keep the first one.
        if (!spec || bindings.has(ids.feature(property))) continue;
        features.push(toFeature(ids, property, spec));
        ownFeatureIds.set(property, ids.feature(property));
        bindings.set(ids.feature(property), { capabilityId: capability.id, property, spec });
        capabilities.set(capability.id, ids.device);
        initialStates.push({
          device_feature_external_id: ids.feature(property),
          state: spec.fromShc(rawValue(entry)),
        });
      }
      if (/button/i.test(capability.type) && !ownFeatureIds.has(BUTTON_FEATURE)) {
        features.push(toFeature(ids, BUTTON_FEATURE, BUTTON_SPEC));
        ownFeatureIds.set(BUTTON_FEATURE, ids.feature(BUTTON_FEATURE));
        capabilities.set(capability.id, ids.device);
      }
    }
    if (features.length === 0) continue; // the SHC itself, bridges...
    deviceIds.set(shc.id, ids.device);
    featureIds.set(ids.device, ownFeatureIds);
    devices.push({
      name: shc.name,
      external_id: ids.device,
      model: shc.type,
      should_poll: false,
      features,
    });
  }
  return { devices, bindings, capabilities, deviceIds, featureIds, initialStates };
}
