export const SETTINGS_KEY = "ios_keepalive";
export const DEFAULTS = Object.freeze({ enabled: true, lingerSeconds: 60 });
export const MAX_LINGER_SECONDS = 600;

/** @param {unknown} value */
export function cleanLinger(value) {
  const seconds = Math.round(Number(value));
  if (value === "" || value === null || !Number.isFinite(seconds)) return DEFAULTS.lingerSeconds;
  return Math.min(MAX_LINGER_SECONDS, Math.max(0, seconds));
}

/** Read fresh each time: SillyTavern can swap the settings object underneath us. */
export function getSettings() {
  const { extensionSettings } = SillyTavern.getContext();
  const saved = extensionSettings[SETTINGS_KEY];
  if (saved?.lingerSeconds === undefined || saved?.enabled === undefined) {
    extensionSettings[SETTINGS_KEY] = { ...DEFAULTS, ...saved };
  }
  return extensionSettings[SETTINGS_KEY];
}

/** @param {Partial<typeof DEFAULTS>} changes */
export function updateSettings(changes) {
  Object.assign(getSettings(), changes);
  SillyTavern.getContext().saveSettingsDebounced();
}
