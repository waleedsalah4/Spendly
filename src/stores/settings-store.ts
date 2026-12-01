import type { SQLiteDatabase } from 'expo-sqlite';
import { create } from 'zustand';

import { DEFAULT_SETTINGS, readAppSettings, type AppSettings } from '@/services/settings';

interface SettingsState extends AppSettings {
  hydrated: boolean;
  hydrate: (db: SQLiteDatabase) => Promise<void>;
  /**
   * Re-read the SQLite settings after a restore replaced the table. The store
   * never writes to SQLite itself; feature hooks own that call.
   */
  refresh: (db: SQLiteDatabase) => Promise<void>;
  /**
   * Apply a value the settings service already validated and persisted. The
   * store never writes to SQLite itself; feature hooks own that call.
   */
  applySetting: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void;
}

let hydration: Promise<void> | null = null;

/**
 * App-level settings persisted through the settings service (plan §4.1 / §4.3).
 * Theme and language are separate, because they must be known before the
 * database opens — see preferences-store.
 */
export const useSettingsStore = create<SettingsState>((set, get) => ({
  ...DEFAULT_SETTINGS,
  hydrated: false,

  hydrate: async (db) => {
    if (get().hydrated) return;
    if (hydration) return hydration;

    hydration = (async () => {
      try {
        const settings = await readAppSettings(db);
        set({ ...settings, hydrated: true });
      } catch {
        // Fall back to defaults rather than blocking the first render forever.
        set({ ...DEFAULT_SETTINGS, hydrated: true });
      }
    })();

    return hydration;
  },

  applySetting: (key, value) => {
    set({ [key]: value } as Pick<SettingsState, typeof key>);
  },

  refresh: async (db) => {
    const settings = await readAppSettings(db);
    set({ ...settings, hydrated: true });
  },
}));
