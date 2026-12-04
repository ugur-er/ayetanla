import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useSQLiteContext } from 'expo-sqlite';
import { DEFAULT_SETTINGS, loadSettings, saveSetting, type Settings } from '../db';

type SettingsContextValue = {
  settings: Settings;
  updateSettings: (patch: Partial<Settings>) => Promise<void>;
};

const SettingsContext = createContext<SettingsContextValue | null>(null);

export function SettingsProvider({ children, fallback }: { children: React.ReactNode; fallback: React.ReactNode }) {
  const db = useSQLiteContext();
  const [settings, setSettings] = useState<Settings | null>(null);

  useEffect(() => {
    let alive = true;
    loadSettings(db)
      .then((loaded) => {
        if (alive) setSettings(loaded);
      })
      .catch(() => {
        if (alive) setSettings(DEFAULT_SETTINGS);
      });
    return () => {
      alive = false;
    };
  }, [db]);

  const updateSettings = useCallback(
    async (patch: Partial<Settings>) => {
      setSettings((prev) => (prev ? { ...prev, ...patch } : prev));
      await Promise.all(
        Object.entries(patch).map(([key, value]) => saveSetting(db, key, value as string | number | boolean)),
      );
    },
    [db],
  );

  if (!settings) return <>{fallback}</>;

  return <SettingsContext.Provider value={{ settings, updateSettings }}>{children}</SettingsContext.Provider>;
}

export function useAppSettings(): SettingsContextValue {
  const value = useContext(SettingsContext);
  if (!value) {
    throw new Error('useAppSettings must be used inside <SettingsProvider>');
  }
  return value;
}
