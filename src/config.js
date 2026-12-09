// -----------------------------------------------------------------------------
// Integration configuration, filled in by the user from the `config_schema` of
// the manifest. This module only provides defaults and normalizes the received
// object, so the rest of the code never has to deal with `undefined`.
// -----------------------------------------------------------------------------

// Must stay consistent with the `default` values of the manifest.
export const DEFAULT_CONFIG = {
  host: '',
  password: '',
};

/**
 * Merge the user config with the defaults.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  return {
    host: String(raw.host ?? DEFAULT_CONFIG.host)
      .trim()
      // The user may paste a URL: only the host name or address is wanted.
      .replace(/^https?:\/\//i, '')
      .replace(/[:/].*$/, ''),
    password: String(raw.password ?? DEFAULT_CONFIG.password),
  };
}

/** True when the connection settings needed to reach the SHC are filled in. */
export function isConfigured(config) {
  return config.host !== '' && config.password !== '';
}
