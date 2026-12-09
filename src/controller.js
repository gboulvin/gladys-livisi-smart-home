// -----------------------------------------------------------------------------
// The stateful part: owns the SHC session, the device catalog, the live event
// stream and the reconnection. index.js only wires it to the SDK.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { isConfigured } from './config.js';
import { BUTTON_FEATURE, BUTTON_STATES, buildDevices } from './devices/index.js';
import { LivisiError, createLivisiClient } from './livisi.js';

const logger = createLogger({ name: 'controller' });

export const TRIGGERS = {
  OPENING_CHANGED: 'opening_changed',
  REACHABILITY_CHANGED: 'device_reachability_changed',
  BUTTON_PRESSED: 'button_pressed',
};

const RECONNECT_MIN_MS = 5_000;
const RECONNECT_MAX_MS = 60_000;

const unwrapId = (source) =>
  String(source ?? '')
    .split('/')
    .pop();

export function createController(gladys, { createClient = createLivisiClient } = {}) {
  let config = null;
  let client = null;
  let closeEvents = null;
  let reconnectTimer = null;
  let reconnectDelay = RECONNECT_MIN_MS;
  let stopped = true;
  let catalog = emptyCatalog();
  // SHC device id -> last known reachability (true when never reported).
  const reachability = new Map();
  let status = { connected: false, error: null };

  function emptyCatalog() {
    return {
      devices: [],
      bindings: new Map(),
      capabilities: new Map(),
      deviceIds: new Map(),
      featureIds: new Map(),
      initialStates: [],
    };
  }

  const setStatus = async (connected, error = null) => {
    status = { connected, error };
    await gladys.setConnectionStatus(connected, error ?? undefined).catch(() => {});
  };

  async function fire(key, data) {
    try {
      await gladys.publishSceneEvent(key, data);
    } catch (err) {
      logger.error(`publishSceneEvent ${key} failed`, err);
    }
  }

  /** Read the SHC and (re)publish the devices and their current states. */
  async function refresh() {
    const shcDevices = await client.getDevices();
    catalog = buildDevices(gladys, shcDevices);
    await gladys.publishDiscoveredDevices(catalog.devices);
    if (catalog.initialStates.length > 0) {
      await gladys.publishStates(catalog.initialStates);
    }
    return catalog.devices.length;
  }

  function scheduleReconnect() {
    if (stopped) return;
    clearTimeout(reconnectTimer);
    reconnectTimer = setTimeout(() => {
      start().catch((err) => logger.error('Reconnection failed', err));
    }, reconnectDelay);
    reconnectDelay = Math.min(reconnectDelay * 2, RECONNECT_MAX_MS);
  }

  async function handleEvent(event) {
    const properties = event.properties ?? {};
    const sourceId = unwrapId(event.source);
    const deviceExternalId =
      catalog.capabilities.get(sourceId) ?? catalog.deviceIds.get(sourceId) ?? null;

    if (event.type === 'ButtonPressed') {
      if (!deviceExternalId) return;
      const press = properties.type === 'LongPress' ? 'long' : 'short';
      const buttonId = featureOf(deviceExternalId, BUTTON_FEATURE);
      if (!buttonId) return;
      await gladys
        .publishState(buttonId, BUTTON_STATES[press])
        .catch((err) => logger.error('publishState (button) failed', err));
      await fire(TRIGGERS.BUTTON_PRESSED, {
        device: deviceExternalId,
        button: Number(properties.index ?? 0),
        press,
      });
      return;
    }
    if (event.type !== 'StateChanged') return;

    const states = [];
    for (const [property, raw] of Object.entries(properties)) {
      const bindingKey = featureOf(deviceExternalId, property);
      const binding = bindingKey && catalog.bindings.get(bindingKey);
      if (!binding) continue;
      const state = binding.spec.fromShc(raw);
      states.push({ device_feature_external_id: bindingKey, state });
      if (property === 'isOpen') {
        await fire(TRIGGERS.OPENING_CHANGED, {
          device: deviceExternalId,
          state: state === 1 ? 'open' : 'closed',
        });
      }
    }
    if (states.length > 0) {
      await gladys.publishStates(states).catch((err) => logger.error('publishStates failed', err));
    }
    if (deviceExternalId && typeof properties.isReachable === 'boolean') {
      const previous = reachability.get(deviceExternalId) ?? true;
      reachability.set(deviceExternalId, properties.isReachable);
      if (previous !== properties.isReachable) {
        await fire(TRIGGERS.REACHABILITY_CHANGED, {
          device: deviceExternalId,
          state: properties.isReachable ? 'reachable' : 'unreachable',
        });
      }
    }
  }

  async function start() {
    stopped = false;
    closeEvents?.();
    closeEvents = null;
    if (!isConfigured(config)) {
      await setStatus(false, {
        en: 'Enter the SHC address and password in the configuration.',
        fr: "Renseignez l'adresse et le mot de passe du SHC dans la configuration.",
        de: 'Geben Sie Adresse und Passwort des SHC in der Konfiguration ein.',
        es: 'Introduzca la dirección y la contraseña del SHC en la configuración.',
      });
      return false;
    }
    client = createClient(config);
    try {
      await client.login();
      await refresh();
    } catch (err) {
      const wrongPassword = err instanceof LivisiError && err.code === 'wrong_password';
      // Never log the password: the error message carries none.
      logger.error(`Connection to the SHC failed: ${err.message}`);
      await setStatus(
        false,
        wrongPassword
          ? {
              en: 'Wrong SHC password.',
              fr: 'Mot de passe du SHC incorrect.',
              de: 'Falsches SHC-Passwort.',
              es: 'Contraseña del SHC incorrecta.',
            }
          : {
              en: 'The SHC cannot be reached, retrying.',
              fr: 'Le SHC est injoignable, nouvelle tentative en cours.',
              de: 'Der SHC ist nicht erreichbar, neuer Versuch läuft.',
              es: 'No se puede acceder al SHC, reintentando.',
            },
      );
      // A wrong password will not fix itself: wait for a new configuration.
      if (!wrongPassword) scheduleReconnect();
      return false;
    }
    closeEvents = client.openEvents(
      (event) => handleEvent(event).catch((err) => logger.error('Event handling failed', err)),
      () => {
        closeEvents = null;
        setStatus(false, {
          en: 'The SHC event stream was closed, reconnecting.',
          fr: "Le flux d'événements du SHC est fermé, reconnexion en cours.",
          de: 'Der Ereignisstrom des SHC wurde geschlossen, Verbindung wird neu aufgebaut.',
          es: 'Se cerró el flujo de eventos del SHC, reconectando.',
        });
        scheduleReconnect();
      },
    );
    reconnectDelay = RECONNECT_MIN_MS;
    await setStatus(true);
    return true;
  }

  function stop() {
    stopped = true;
    clearTimeout(reconnectTimer);
    closeEvents?.();
    closeEvents = null;
  }

  const featureOf = (deviceExternalId, property) =>
    catalog.featureIds.get(deviceExternalId)?.get(property);
  const bindingOf = (featureExternalId) => catalog.bindings.get(featureExternalId);

  async function write(binding, value) {
    if (!client) throw new Error('Not connected to the SHC');
    await client.setState(binding.capabilityId, {
      [binding.spec.command]: binding.spec.toShc(value),
    });
  }

  return {
    /** Apply a (new) configuration and connect. */
    async configure(newConfig) {
      config = newConfig;
      reachability.clear();
      reconnectDelay = RECONNECT_MIN_MS;
      return start();
    },
    stop,
    refresh: async () => {
      if (!client) throw new Error('Not connected to the SHC');
      return refresh();
    },

    /** onSetValue: a feature was commanded from Gladys. */
    async setFeature(feature, value) {
      const binding = bindingOf(feature.external_id);
      if (!binding || !binding.spec.command) {
        throw new Error(`Feature ${feature.external_id} is not controllable`);
      }
      await write(binding, value);
      await gladys.publishState(feature.external_id, value);
    },

    /** Scene actions: command the first feature of a category on a device. */
    async setDeviceProperty(deviceExternalId, properties, value) {
      for (const property of properties) {
        const featureId = featureOf(deviceExternalId, property);
        const binding = featureId && bindingOf(featureId);
        if (binding) {
          await write(binding, value);
          await gladys.publishState(featureId, value);
          return true;
        }
      }
      return false;
    },

    /** Snapshot for the dashboard widget. */
    summary() {
      const unreachable = [...reachability.values()].filter((reachable) => !reachable).length;
      return {
        connected: status.connected,
        devices: catalog.devices.length,
        unreachable,
        firstTemperature: catalog.devices
          .flatMap((device) => device.features)
          .find((feature) => feature.external_id.endsWith(':temperature'))?.external_id,
      };
    },
    status: () => status,
  };
}
