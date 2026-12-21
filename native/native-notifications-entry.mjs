import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';

const CHANNEL_ID = 'astawash-reminders';
let syncQueue = Promise.resolve();
let channelReady = false;

function isNative() {
  return Capacitor.isNativePlatform();
}

function getPlatform() {
  return isNative() ? Capacitor.getPlatform() : 'web';
}

async function checkPermissions() {
  if (!isNative()) {
    return { supported: false, platform: 'web', permission: 'unsupported', enabled: false, granted: false };
  }
  const [permission, enabledResult] = await Promise.all([
    LocalNotifications.checkPermissions(),
    LocalNotifications.areEnabled()
  ]);
  const enabled = Boolean(enabledResult?.value);
  return {
    supported: true,
    platform: getPlatform(),
    permission: permission?.display || 'prompt',
    enabled,
    granted: permission?.display === 'granted' && enabled
  };
}

async function ensureAndroidChannel() {
  if (getPlatform() !== 'android' || channelReady) return;
  await LocalNotifications.createChannel({
    id: CHANNEL_ID,
    name: 'Expiry reminders',
    description: 'Reminders for expiry dates saved in Astawash',
    importance: 4,
    visibility: 1,
    sound: 'astawash_reminder.wav',
    vibration: true
  });
  channelReady = true;
}

async function requestPermissions() {
  if (!isNative()) {
    return { supported: false, platform: 'web', permission: 'unsupported', enabled: false, granted: false };
  }
  let status = await LocalNotifications.checkPermissions();
  if (status.display !== 'granted') status = await LocalNotifications.requestPermissions();
  const enabledResult = await LocalNotifications.areEnabled();
  if (status.display === 'granted' && enabledResult?.value) await ensureAndroidChannel();
  return {
    supported: true,
    platform: getPlatform(),
    permission: status?.display || 'prompt',
    enabled: Boolean(enabledResult?.value),
    granted: status?.display === 'granted' && Boolean(enabledResult?.value)
  };
}

function sync(notifications = []) {
  if (!isNative()) return Promise.resolve({ scheduled: 0, omitted: 0 });
  const task = async () => {
    const permission = await checkPermissions();
    if (!permission.granted) throw new Error('Notification permission is not enabled.');
    await ensureAndroidChannel();

    // This plugin is dedicated to Astawash reminders in this app. Replace the full
    // pending set so edits, deletes, imports and repeated syncs cannot leave stale alarms.
    const pending = await LocalNotifications.getPending();
    const pendingIds = (pending?.notifications || [])
      .map((entry) => ({ id: Number(entry.id) }))
      .filter((entry) => Number.isInteger(entry.id));
    if (pendingIds.length) await LocalNotifications.cancel({ notifications: pendingIds });

    const normalized = (notifications || []).map((notification) => ({
      ...notification,
      schedule: {
        ...notification.schedule,
        at: new Date(notification.schedule.at),
        // Allow an inexact reminder to pass through Doze where Android permits it.
        // Expiry reminders do not need exact-to-the-minute scheduling or special access.
        allowWhileIdle: true
      },
      isExactNotification: false,
      channelId: CHANNEL_ID,
      sound: 'astawash_reminder.wav',
      foreground: true
    }));
    if (!normalized.length) return { scheduled: 0, omitted: 0, warning: null };
    const result = await LocalNotifications.schedule({ notifications: normalized });
    const scheduled = Array.isArray(result?.notifications) ? result.notifications.length : normalized.length;
    return {
      scheduled,
      omitted: Math.max(0, normalized.length - scheduled),
      warning: result?.warning?.message || null
    };
  };
  syncQueue = syncQueue.then(task, task);
  return syncQueue;
}

async function addActionListener(callback) {
  if (!isNative() || typeof callback !== 'function') return null;
  return LocalNotifications.addListener('localNotificationActionPerformed', callback);
}

window.AstawashNativeNotifications = {
  isNative,
  getPlatform,
  checkPermissions,
  requestPermissions,
  sync,
  addActionListener
};
