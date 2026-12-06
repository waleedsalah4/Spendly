import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import {
  getReminderPermissionStatus,
  isReminderPermissionGranted,
  parseReminderTime,
  REMINDER_CHANNEL_ID,
  REMINDER_DATA_KEY,
  REMINDER_DATA_MARKER,
  REMINDER_ERROR_KEYS,
  requestReminderPermission,
  syncDailyReminder,
} from '@/services/reminders';

jest.mock('expo-notifications', () => ({
  SchedulableTriggerInputTypes: { DAILY: 'daily' },
  AndroidImportance: { DEFAULT: 5 },
  IosAuthorizationStatus: {
    NOT_DETERMINED: 0,
    DENIED: 1,
    AUTHORIZED: 2,
    PROVISIONAL: 3,
    EPHEMERAL: 4,
  },
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  setNotificationChannelAsync: jest.fn(),
  getAllScheduledNotificationsAsync: jest.fn(),
  cancelScheduledNotificationAsync: jest.fn(),
  scheduleNotificationAsync: jest.fn(),
  setNotificationHandler: jest.fn(),
}));

const notifications = jest.mocked(Notifications);
const originalPlatform = Platform.OS;

function permissionStatus(
  overrides: Partial<Notifications.NotificationPermissionsStatus> = {},
): Notifications.NotificationPermissionsStatus {
  return {
    status: 'granted',
    granted: true,
    canAskAgain: true,
    expires: 'never',
    ...overrides,
  } as Notifications.NotificationPermissionsStatus;
}

function scheduledRequest(identifier: string, data: Record<string, unknown>) {
  return {
    identifier,
    content: { data },
    trigger: null,
  } as unknown as Notifications.NotificationRequest;
}

beforeEach(() => {
  jest.clearAllMocks();
  notifications.getAllScheduledNotificationsAsync.mockResolvedValue([]);
  notifications.scheduleNotificationAsync.mockResolvedValue('notification-1');
  notifications.getPermissionsAsync.mockResolvedValue(permissionStatus());
  notifications.requestPermissionsAsync.mockResolvedValue(permissionStatus());
  notifications.setNotificationChannelAsync.mockResolvedValue(null);
  notifications.cancelScheduledNotificationAsync.mockResolvedValue();
});

afterEach(() => {
  Platform.OS = originalPlatform;
  jest.restoreAllMocks();
});

describe('parseReminderTime', () => {
  it('accepts canonical 24-hour times and rejects malformed values', () => {
    expect(parseReminderTime('00:00')).toEqual({ hour: 0, minute: 0 });
    expect(parseReminderTime('09:05')).toEqual({ hour: 9, minute: 5 });
    expect(parseReminderTime('23:59')).toEqual({ hour: 23, minute: 59 });
    expect(parseReminderTime(' 07:30 ')).toEqual({ hour: 7, minute: 30 });

    expect(parseReminderTime(null)).toBeNull();
    expect(parseReminderTime('')).toBeNull();
    expect(parseReminderTime('9:05')).toBeNull();
    expect(parseReminderTime('24:00')).toBeNull();
    expect(parseReminderTime('09:60')).toBeNull();
  });
});

describe('isReminderPermissionGranted', () => {
  it('accepts the root grant and the iOS provisional/authorized states', () => {
    expect(isReminderPermissionGranted(permissionStatus())).toBe(true);

    const provisional = {
      granted: false,
      ios: { status: Notifications.IosAuthorizationStatus.PROVISIONAL },
    } as unknown as Notifications.NotificationPermissionsStatus;
    expect(isReminderPermissionGranted(provisional)).toBe(true);

    const denied = {
      granted: false,
      ios: { status: Notifications.IosAuthorizationStatus.DENIED },
    } as unknown as Notifications.NotificationPermissionsStatus;
    expect(isReminderPermissionGranted(denied)).toBe(false);
  });
});

describe('getReminderPermissionStatus', () => {
  it('maps the native permission flags', async () => {
    notifications.getPermissionsAsync.mockResolvedValue(
      permissionStatus({ granted: false, canAskAgain: false }),
    );

    await expect(getReminderPermissionStatus()).resolves.toEqual({
      ok: true,
      data: { granted: false, canAskAgain: false },
    });
  });
});

describe('requestReminderPermission', () => {
  it('creates the Android channel before prompting', async () => {
    Platform.OS = 'android';
    notifications.getPermissionsAsync.mockResolvedValue(permissionStatus({ granted: false }));

    await expect(requestReminderPermission('Daily reminder')).resolves.toEqual({
      ok: true,
      data: { granted: true, canAskAgain: true },
    });

    expect(notifications.setNotificationChannelAsync).toHaveBeenCalledWith(REMINDER_CHANNEL_ID, {
      name: 'Daily reminder',
      importance: 5,
    });
    expect(notifications.requestPermissionsAsync).toHaveBeenCalledWith({
      ios: { allowAlert: true, allowSound: true, allowBadge: false },
    });
  });

  it('does not prompt again when permission is already granted', async () => {
    await requestReminderPermission('Daily reminder');
    expect(notifications.requestPermissionsAsync).not.toHaveBeenCalled();
  });

  it('allows enabling on Android 12 even when app notifications are off', async () => {
    Platform.OS = 'android';
    jest.spyOn(Platform, 'Version', 'get').mockReturnValue(31);
    notifications.getPermissionsAsync.mockResolvedValue(
      permissionStatus({ granted: false, canAskAgain: false }),
    );

    await expect(requestReminderPermission('Daily reminder')).resolves.toEqual({
      ok: true,
      data: { granted: true, canAskAgain: false },
    });

    expect(notifications.setNotificationChannelAsync).toHaveBeenCalled();
    expect(notifications.requestPermissionsAsync).not.toHaveBeenCalled();
  });

  it('reports a missing native notifications module clearly', async () => {
    Platform.OS = 'android';
    const unavailable = new Error('native module unavailable');
    unavailable.name = 'UnavailabilityError';
    notifications.setNotificationChannelAsync.mockRejectedValue(unavailable);

    await expect(requestReminderPermission('Daily reminder')).resolves.toEqual({
      ok: false,
      errors: [{ messageKey: REMINDER_ERROR_KEYS.unavailable }],
    });
  });

  it('returns a denied status without prompting when the OS cannot ask again', async () => {
    notifications.getPermissionsAsync.mockResolvedValue(
      permissionStatus({ granted: false, canAskAgain: false }),
    );

    await expect(requestReminderPermission('Daily reminder')).resolves.toEqual({
      ok: true,
      data: { granted: false, canAskAgain: false },
    });
    expect(notifications.requestPermissionsAsync).not.toHaveBeenCalled();
  });
});

describe('syncDailyReminder', () => {
  it('cancels only this app’s own reminder when disabled', async () => {
    notifications.getAllScheduledNotificationsAsync.mockResolvedValue([
      scheduledRequest('ours', { [REMINDER_DATA_KEY]: REMINDER_DATA_MARKER }),
      scheduledRequest('other', { other: true }),
    ]);

    await expect(syncDailyReminder({ enabled: false, time: '09:05' })).resolves.toEqual({
      ok: true,
      data: { scheduled: false, identifier: null },
    });

    expect(notifications.cancelScheduledNotificationAsync).toHaveBeenCalledTimes(1);
    expect(notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith('ours');
    expect(notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it('creates the channel and schedules one daily reminder on Android', async () => {
    Platform.OS = 'android';

    await expect(
      syncDailyReminder({
        enabled: true,
        time: '09:05',
        title: 'Log today',
        body: 'Remember your entries',
        channelName: 'Daily reminder',
      }),
    ).resolves.toEqual({ ok: true, data: { scheduled: true, identifier: 'notification-1' } });

    expect(notifications.setNotificationChannelAsync).toHaveBeenCalledWith(REMINDER_CHANNEL_ID, {
      name: 'Daily reminder',
      importance: 5,
    });
    expect(notifications.scheduleNotificationAsync).toHaveBeenCalledWith({
      content: {
        title: 'Log today',
        body: 'Remember your entries',
        data: { [REMINDER_DATA_KEY]: REMINDER_DATA_MARKER },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: 9,
        minute: 5,
        channelId: REMINDER_CHANNEL_ID,
      },
    });
  });

  it('omits the Android channel id on iOS', async () => {
    Platform.OS = 'ios';

    await syncDailyReminder({
      enabled: true,
      time: '21:30',
      title: 'Log today',
      body: 'Remember your entries',
      channelName: 'Daily reminder',
    });

    expect(notifications.setNotificationChannelAsync).not.toHaveBeenCalled();
    const request = notifications.scheduleNotificationAsync.mock.calls[0]?.[0];
    expect(request?.trigger).toEqual({
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour: 21,
      minute: 30,
    });
  });

  it('rejects an enabled reminder without a valid time', async () => {
    await expect(
      syncDailyReminder({
        enabled: true,
        time: null,
        title: 'Log today',
        body: 'Remember your entries',
        channelName: 'Daily reminder',
      }),
    ).resolves.toEqual({
      ok: false,
      errors: [{ messageKey: REMINDER_ERROR_KEYS.invalidTime }],
    });

    expect(notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it('maps a scheduling failure to the unexpected key', async () => {
    notifications.scheduleNotificationAsync.mockRejectedValue(new Error('scheduler unavailable'));

    await expect(
      syncDailyReminder({
        enabled: true,
        time: '09:05',
        title: 'Log today',
        body: 'Remember your entries',
        channelName: 'Daily reminder',
      }),
    ).resolves.toEqual({
      ok: false,
      errors: [{ messageKey: REMINDER_ERROR_KEYS.unexpected }],
    });
  });
});
