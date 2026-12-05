import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState } from 'react-native';

import {
  getReminderPermissionStatus,
  REMINDER_ERROR_KEYS,
  requestReminderPermission,
  syncDailyReminder,
} from '@/services/reminders';
import { useSettingsStore } from '@/stores/settings-store';

import { useUpdateSetting } from './hooks';

const DEFAULT_REMINDER_TIME = '09:00';

let syncQueue: Promise<void> = Promise.resolve();

/** Serialise schedule reconciliation so rapid setting changes cannot duplicate. */
function enqueueReminderSync(operation: () => Promise<void>): void {
  syncQueue = syncQueue.then(operation, operation).catch(() => undefined);
}

/**
 * Keep the OS schedule aligned with the stored reminder preference and the
 * active language. Runs on shell mount and whenever the enabled flag, time, or
 * localized notification copy changes. Permission is never requested here;
 * only the Reminders page asks, when the owner enables the switch.
 */
export function useDailyReminderScheduler() {
  const { t } = useTranslation();
  const hydrated = useSettingsStore((state) => state.hydrated);
  const enabled = useSettingsStore((state) => state.reminderEnabled);
  const time = useSettingsStore((state) => state.reminderTime);

  const title = t('settings.reminderNotificationTitle');
  const body = t('settings.reminderNotificationBody');
  const channelName = t('settings.reminderChannelName');

  useEffect(() => {
    if (!hydrated) return;

    enqueueReminderSync(async () => {
      if (!enabled) {
        await syncDailyReminder({ enabled: false, time });
        return;
      }

      const permission = await getReminderPermissionStatus();
      if (!permission.ok || !permission.data.granted) {
        await syncDailyReminder({ enabled: false, time });
        return;
      }

      const result = await syncDailyReminder({ enabled: true, time, title, body, channelName });
      if (!result.ok && __DEV__) {
        console.warn(
          '[reminders] Could not schedule the daily reminder:',
          result.errors[0]?.messageKey,
        );
      }
    });
  }, [body, channelName, enabled, hydrated, time, title]);
}

export type ReminderPermissionState = 'unknown' | 'granted' | 'denied';

/**
 * Permission can change while the app is backgrounded, so the Reminders page
 * re-checks when it becomes active again instead of trusting a stale result.
 */
export function useReminderPermissionState(enabled: boolean): ReminderPermissionState {
  const [state, setState] = useState<ReminderPermissionState>('unknown');

  useEffect(() => {
    if (!enabled) return;

    let cancelled = false;
    const check = async () => {
      const result = await getReminderPermissionStatus();
      if (cancelled) return;
      setState(result.ok && result.data.granted ? 'granted' : 'denied');
    };

    void check();
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') void check();
    });

    return () => {
      cancelled = true;
      subscription.remove();
    };
  }, [enabled]);

  return enabled ? state : 'unknown';
}

export type ReminderToggleResult =
  | { ok: true }
  | { ok: false; permissionDenied: true }
  | { ok: false; permissionDenied?: false; messageKey: string };

/**
 * Enable flow: create the Android channel, ask for permission, then persist the
 * preference; the app-shell scheduler reacts to the store change and schedules.
 * Denying leaves the switch off. Disabling only persists false; the scheduler
 * cancels the existing notification.
 */
export function useReminderToggle() {
  const { t } = useTranslation();
  const setSetting = useUpdateSetting();
  const reminderTime = useSettingsStore((state) => state.reminderTime);
  const [busy, setBusy] = useState(false);

  const toggle = useCallback(
    async (value: boolean): Promise<ReminderToggleResult> => {
      if (busy) return { ok: false, messageKey: REMINDER_ERROR_KEYS.unexpected };

      setBusy(true);
      try {
        if (!value) {
          const saved = await setSetting('reminderEnabled', false);
          return saved ? { ok: true } : { ok: false, messageKey: REMINDER_ERROR_KEYS.unexpected };
        }

        const permission = await requestReminderPermission(t('settings.reminderChannelName'));
        if (!permission.ok) {
          return {
            ok: false,
            messageKey: permission.errors[0]?.messageKey ?? REMINDER_ERROR_KEYS.unexpected,
          };
        }
        if (!permission.data.granted) {
          return { ok: false, permissionDenied: true };
        }

        if (reminderTime === null) {
          const timeSaved = await setSetting('reminderTime', DEFAULT_REMINDER_TIME);
          if (!timeSaved) {
            return { ok: false, messageKey: REMINDER_ERROR_KEYS.unexpected };
          }
        }

        const saved = await setSetting('reminderEnabled', true);
        return saved ? { ok: true } : { ok: false, messageKey: REMINDER_ERROR_KEYS.unexpected };
      } finally {
        setBusy(false);
      }
    },
    [busy, reminderTime, setSetting, t],
  );

  return { busy, toggle };
}
