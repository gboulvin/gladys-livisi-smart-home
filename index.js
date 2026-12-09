// -----------------------------------------------------------------------------
// Entry point of the Gladys external integration: SDK wiring only. The SHC
// logic lives in src/ (controller, client, device mapping).
// The SDK reads GLADYS_HOST_API_URL, GLADYS_INTEGRATION_TOKEN and
// GLADYS_INTEGRATION_SELECTOR from the environment by itself.
// -----------------------------------------------------------------------------

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { normalizeConfig } from './src/config.js';
import { createController } from './src/controller.js';
import { createSceneActions } from './src/scenes.js';
import { createWidgets, refreshWidgets } from './src/widgets.js';

const gladys = new GladysIntegration();
const controller = createController(gladys);
const sceneActions = createSceneActions(controller);
const widgets = createWidgets(controller);

// Handlers are registered BEFORE connect().

// Discovery: the devices are read from the SHC, publish them again.
gladys.onScanRequest(async () => {
  logger.info('onScanRequest -> refreshing the devices from the SHC');
  await controller.refresh();
});

// Command: the user acts on a controllable feature.
gladys.onSetValue(async (device, feature, value) => {
  logger.info(`onSetValue <- ${feature.external_id} = ${value}`);
  await controller.setFeature(feature, value);
});

for (const [actionKey, handler] of Object.entries(sceneActions)) {
  gladys.onSceneAction(actionKey, (fields) => handler(gladys, { fields }));
}

for (const [widgetKey, widget] of Object.entries(widgets)) {
  gladys.onWidgetGet(widgetKey, () => widget.get(gladys));
  gladys.onWidgetAction(widgetKey, (actionKey, params) =>
    widget.action(gladys, { actionKey, params }),
  );
}

// Manifest action: the "Test the connection" button of the Configuration screen.
gladys.onAction('refresh_devices', async () => {
  const count = await controller.refresh();
  return {
    en: `${count} device(s) found on the SHC.`,
    fr: `${count} appareil(s) trouvé(s) sur le SHC.`,
    de: `${count} Gerät(e) am SHC gefunden.`,
    es: `${count} dispositivo(s) encontrado(s) en el SHC.`,
  };
});

gladys.onConfigUpdated(async (newConfig) => {
  logger.info('onConfigUpdated -> new configuration received');
  await controller.configure(normalizeConfig(newConfig));
  refreshWidgets(gladys, widgets);
});

gladys.on('connected', async () => {
  try {
    await controller.configure(normalizeConfig(await gladys.getConfig()));
    refreshWidgets(gladys, widgets);
  } catch (err) {
    logger.error('Post-connection initialization failed', err);
  }
});

gladys.handleShutdown((signal) => {
  logger.info(`Received ${signal} -> graceful shutdown`);
  controller.stop();
});

logger.info('Starting the LIVISI Smart Home integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
