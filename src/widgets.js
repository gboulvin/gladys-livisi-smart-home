// -----------------------------------------------------------------------------
// Dashboard widget (manifest `widgets`): the state of the SHC at a glance.
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';

const logger = createLogger({ name: 'widgets' });

export const SHC_STATUS_WIDGET = 'shc_status';
const ACTIONS = { REFRESH: 'refresh' };

export function createWidgets(controller) {
  return {
    [SHC_STATUS_WIDGET]: {
      async get() {
        const { connected, devices, unreachable, firstTemperature } = controller.summary();
        const components = [
          {
            type: 'status',
            items: [
              {
                label: { en: 'SHC', fr: 'SHC', de: 'SHC', es: 'SHC' },
                icon: 'wifi',
                value: connected
                  ? { en: 'Connected', fr: 'Connecté', de: 'Verbunden', es: 'Conectado' }
                  : {
                      en: 'Disconnected',
                      fr: 'Déconnecté',
                      de: 'Getrennt',
                      es: 'Desconectado',
                    },
                color: connected ? WIDGET_COLORS.SUCCESS : WIDGET_COLORS.DANGER,
              },
              {
                label: { en: 'Devices', fr: 'Appareils', de: 'Geräte', es: 'Dispositivos' },
                icon: 'cpu',
                value: String(devices),
                color: WIDGET_COLORS.NEUTRAL,
              },
              {
                label: {
                  en: 'Unreachable',
                  fr: 'Injoignables',
                  de: 'Nicht erreichbar',
                  es: 'Inaccesibles',
                },
                icon: 'alert-triangle',
                value: String(unreachable),
                color: unreachable > 0 ? WIDGET_COLORS.WARNING : WIDGET_COLORS.SUCCESS,
              },
            ],
          },
        ];
        if (firstTemperature) {
          components.push({
            type: 'value',
            label: { en: 'Temperature', fr: 'Température', de: 'Temperatur', es: 'Temperatura' },
            icon: 'thermometer',
            device_feature: firstTemperature,
          });
        }
        components.push({
          type: 'button',
          label: { en: 'Refresh', fr: 'Actualiser', de: 'Aktualisieren', es: 'Actualizar' },
          icon: 'refresh-cw',
          style: 'secondary',
          action: { key: ACTIONS.REFRESH },
        });
        return { ttl_seconds: 120, components };
      },

      async action(gladys, { actionKey }) {
        logger.info(`onWidgetAction <- ${SHC_STATUS_WIDGET}.${actionKey}`);
        if (actionKey !== ACTIONS.REFRESH) {
          throw new Error(`Unknown widget action: ${actionKey}`);
        }
        const count = await controller.refresh();
        return {
          en: `${count} device(s) refreshed.`,
          fr: `${count} appareil(s) actualisé(s).`,
          de: `${count} Gerät(e) aktualisiert.`,
          es: `${count} dispositivo(s) actualizado(s).`,
        };
      },
    },
  };
}

/** Ask the core to re-pull the widgets now instead of waiting for the TTL. */
export function refreshWidgets(gladys, widgets) {
  for (const key of Object.keys(widgets)) {
    gladys.requestWidgetRefresh(key);
  }
}
