import {
  AndroidImportance,
  IosAuthorizationStatus,
  SchedulableTriggerInputTypes,
  cancelScheduledNotificationAsync,
  getAllScheduledNotificationsAsync,
  getPermissionsAsync,
  requestPermissionsAsync,
  scheduleNotificationAsync,
  setNotificationChannelAsync,
  setNotificationHandler,
  type DailyTriggerInput,
  type NotificationPermissionsStatus,
} from 'expo-notifications';
import { Platform } from 'react-native';

/**
 * Local daily reminder (plan §5.14 / phase 9.2). This service owns the
 * notification channel, permission status, and the single repeating schedule.
 * It never requests a push token or sends anything over the network.
 */

export const REMINDER_CHANNEL_ID = 'daily-reminder';
export const REMINDER_DATA_KEY = 'spendlyReminder';
export const REMINDER_DATA_MARKER = 'daily-v1';

export const REMINDER_ERROR_KEYS = {
  invalidTime: 'settings.reminderErrors.invalidTime',
  unavailable: 'settings.reminderErrors.unavailable',
  unexpected: 'settings.reminderErrors.unexpected',
} as const;

/** A dev client built before expo-notifications was linked needs a rebuild. */
function isUnavailableError(error: unknown): boolean {
  return (
    error instanceof Error &&
    (error.name === 'UnavailabilityError' || error.message.includes('UnavailabilityError'))
  );
}

export interface ReminderTime {
  hour: number;
  minute: number;
}

/** Parse the stored canonical `HH:MM` value; null means "no valid time". */
export function parseReminderTime(value: string | null): ReminderTime | null {
  if (!value) return null;

  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value.trim());
  if (!match) return null;

  return { hour: Number(match[1]), minute: Number(match[2]) };
}

export interface ReminderPermission {
  granted: boolean;
  canAskAgain: boolean;
}

export type ReminderPermissionResult =
  { ok: true; data: ReminderPermission } | { ok: false; errors: { messageKey: string }[] };

/**
 * iOS reports provisional authorization through `ios.status` rather than the
 * root `granted` flag, so both sources are checked (SDK 58 docs).
 */
export function isReminderPermissionGranted(status: NotificationPermissionsStatus): boolean {
  console.log('granted ?', status.granted);
  if (status.granted) return true;

  const iosStatus = status.ios?.status;
  return (
    iosStatus === IosAuthorizationStatus.AUTHORIZED ||
    iosStatus === IosAuthorizationStatus.PROVISIONAL ||
    iosStatus === IosAuthorizationStatus.EPHEMERAL
  );
}

function toPermissionResult(status: NotificationPermissionsStatus): ReminderPermissionResult {
  return {
    ok: true,
    data: {
      granted: isReminderPermissionGranted(status),
      canAskAgain: status.canAskAgain,
    },
  };
}

function unexpectedPermissionResult(error?: unknown): ReminderPermissionResult {
  return {
    ok: false,
    errors: [
      {
        messageKey: isUnavailableError(error)
          ? REMINDER_ERROR_KEYS.unavailable
          : REMINDER_ERROR_KEYS.unexpected,
      },
    ],
  };
}

/** Android 13+ only shows the permission prompt after a channel exists. */
async function ensureReminderChannel(channelName: string): Promise<void> {
  if (Platform.OS !== 'android') return;

  console.log('in ensureReminderChannel');
  await setNotificationChannelAsync(REMINDER_CHANNEL_ID, {
    name: channelName,
    importance: AndroidImportance.DEFAULT,
  });
}

export async function getReminderPermissionStatus(): Promise<ReminderPermissionResult> {
  try {
    return toPermissionResult(await getPermissionsAsync());
  } catch (error) {
    return unexpectedPermissionResult(error);
  }
}

/**
 * Ask only for the notification permission this feature needs. The channel is
 * created first because Android 13 will not prompt without one.
 */
export async function requestReminderPermission(
  channelName: string,
): Promise<ReminderPermissionResult> {
  try {
    await ensureReminderChannel(channelName);

    const current = await getPermissionsAsync();
    if (isReminderPermissionGranted(current)) {
      console.log('current', current);
      return toPermissionResult(current);
    }

    // Android 12 and below have no runtime notification permission. The app
    // may still have notifications disabled in system settings, but that is an
    // app-level toggle the user can change; do not block the switch on it.
    if (Platform.OS === 'android' && Number(Platform.Version) < 33) {
      return { ok: true, data: { granted: true, canAskAgain: false } };
    }

    if (!current.canAskAgain) {
      return toPermissionResult(current);
    }

    const requested = await requestPermissionsAsync({
      ios: {
        allowAlert: true,
        allowSound: true,
        allowBadge: false,
      },
    });
    return toPermissionResult(requested);
  } catch (error) {
    return unexpectedPermissionResult(error);
  }
}

async function cancelOwnScheduledReminders(): Promise<void> {
  const scheduled = await getAllScheduledNotificationsAsync();
  const own = scheduled.filter(
    (request) => request.content.data?.[REMINDER_DATA_KEY] === REMINDER_DATA_MARKER,
  );

  await Promise.all(own.map((request) => cancelScheduledNotificationAsync(request.identifier)));
}

export type DailyReminderConfig =
  | { enabled: false; time: string | null }
  | {
      enabled: true;
      time: string | null;
      title: string;
      body: string;
      channelName: string;
    };

export type ReminderSyncResult =
  | { ok: true; data: { scheduled: boolean; identifier: string | null } }
  | { ok: false; errors: { messageKey: string }[] };

/**
 * Reconcile the system schedule with the stored preference: disabled cancels
 * only this app's reminder, enabled cancels first and schedules exactly one
 * repeating daily notification. `delivery: 'bestEffort'` is the SDK default, so
 * no exact-alarm permission is requested.
 */
export async function syncDailyReminder(config: DailyReminderConfig): Promise<ReminderSyncResult> {
  try {
    if (!config.enabled) {
      await cancelOwnScheduledReminders();
      return { ok: true, data: { scheduled: false, identifier: null } };
    }

    const time = parseReminderTime(config.time);
    if (!time) {
      return {
        ok: false,
        errors: [{ messageKey: REMINDER_ERROR_KEYS.invalidTime }],
      };
    }

    await ensureReminderChannel(config.channelName);
    await cancelOwnScheduledReminders();

    const trigger: DailyTriggerInput = {
      type: SchedulableTriggerInputTypes.DAILY,
      hour: time.hour,
      minute: time.minute,
    };
    if (Platform.OS === 'android') trigger.channelId = REMINDER_CHANNEL_ID;

    const identifier = await scheduleNotificationAsync({
      content: {
        title: config.title,
        body: config.body,
        data: { [REMINDER_DATA_KEY]: REMINDER_DATA_MARKER },
      },
      trigger,
    });

    return { ok: true, data: { scheduled: true, identifier } };
  } catch (error) {
    return {
      ok: false,
      errors: [
        {
          messageKey: isUnavailableError(error)
            ? REMINDER_ERROR_KEYS.unavailable
            : REMINDER_ERROR_KEYS.unexpected,
        },
      ],
    };
  }
}

/**
 * Show the reminder while the app is open too. Sound stays off in the
 * foreground; the Android channel still controls delivery when backgrounded.
 */
export function configureReminderNotificationHandler(): void {
  if (Platform.OS === 'web') return;

  setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}
