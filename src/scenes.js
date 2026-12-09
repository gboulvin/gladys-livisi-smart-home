// -----------------------------------------------------------------------------
// Scene actions (manifest `scene_actions`). Each handler receives the RESOLVED
// fields and returns the declared outputs. A refusal is an output, not an
// exception: the scene author gates the next actions on it.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';

const logger = createLogger({ name: 'scenes' });

export function createSceneActions(controller) {
  return {
    async set_target_temperature(gladys, { fields }) {
      logger.info(`Scene action set_target_temperature <- ${fields.device}`);
      const temperature = Number(fields.temperature);
      if (!Number.isFinite(temperature)) return { applied: false };
      const applied = await controller.setDeviceProperty(
        fields.device,
        ['setpointTemperature', 'pointTemperature'],
        temperature,
      );
      return { applied };
    },

    async set_shutter_position(gladys, { fields }) {
      logger.info(`Scene action set_shutter_position <- ${fields.device}`);
      const position = Number(fields.position);
      if (!Number.isFinite(position)) return { applied: false };
      const applied = await controller.setDeviceProperty(
        fields.device,
        ['shutterLevel'],
        Math.min(100, Math.max(0, position)),
      );
      return { applied };
    },

    async refresh_devices() {
      logger.info('Scene action refresh_devices');
      return { devices: await controller.refresh() };
    },
  };
}
