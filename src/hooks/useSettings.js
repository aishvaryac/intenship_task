import { useCallback, useEffect, useState } from "react";
import { settingsSchema, defaultSettings } from "../schemas/settingsSchema.js";

const KEY = "pulseworks.settings.v1";

function load() {
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) || "null");
    const result = settingsSchema.safeParse({ ...defaultSettings, ...stored });
    return result.success ? result.data : defaultSettings;
  } catch {
    return defaultSettings;
  }
}

export function useSettings() {
  const [settings, setSettings] = useState(load);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(settings));
    } catch {
      /* storage unavailable */
    }
  }, [settings]);

  const saveSettings = useCallback((next) => setSettings(next), []);
  const resetSettings = useCallback(() => setSettings(defaultSettings), []);
  return { settings, saveSettings, resetSettings };
}
