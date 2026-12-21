import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

const CHANNEL_ID = 'astawash-reminders';
// TEMPORARY test notification: kept out of the reminder sync so it survives
// reschedules and can be removed together with the Settings test button.
const TEST_NOTIFICATION_ID = 2147483000;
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
      .map((entry) => Number(entry.id))
      .filter((id) => Number.isInteger(id) && id !== TEST_NOTIFICATION_ID)
      .map((id) => ({ id }));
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

// TEMPORARY: schedule a single test notification a few seconds from now using
// the same channel, sound and wake behaviour as real expiry reminders.
async function scheduleTestNotification({ title = 'Astawash test reminder', body = 'Test notification', delaySeconds = 10 } = {}) {
  if (!isNative()) throw new Error('Test notifications are only available in the installed app.');
  await ensureAndroidChannel();
  const delay = Math.max(1, Number(delaySeconds) || 10);
  const at = new Date(Date.now() + delay * 1000);
  await LocalNotifications.schedule({
    notifications: [{
      id: TEST_NOTIFICATION_ID,
      title: String(title).slice(0, 80),
      body: String(body).slice(0, 240),
      schedule: { at, allowWhileIdle: true },
      isExactNotification: false,
      channelId: CHANNEL_ID,
      sound: 'astawash_reminder.wav',
      foreground: true,
      extra: { source: 'astawash', test: true }
    }]
  });
  return { id: TEST_NOTIFICATION_ID, at: at.toISOString() };
}

async function addActionListener(callback) {
  if (!isNative() || typeof callback !== 'function') return null;
  return LocalNotifications.addListener('localNotificationActionPerformed', callback);
}

async function shareFile({ filename, content, title = 'Astawash', dialogTitle = 'Share' }) {
  if (!isNative()) throw new Error('Native sharing is not available.');
  const safeName = String(filename || 'astawash.txt').replace(/[^a-zA-Z0-9._-]/g, '_');
  const written = await Filesystem.writeFile({
    path: safeName,
    data: String(content ?? ''),
    directory: Directory.Cache,
    encoding: Encoding.UTF8
  });
  try {
    // Opens the Android share sheet with the file attached (for example an
    // .ics file offered to the user's calendar app). The chooser result is
    // reported back by the Share plugin; a cancelled chooser rejects.
    const result = await Share.share({
      title,
      dialogTitle,
      files: [written.uri]
    });
    return { shared: true, activityType: result?.activityType || '' };
  } catch (error) {
    const message = String(error?.message || '');
    if (/cancel/i.test(message)) {
      const cancelled = new Error('Share cancelled');
      cancelled.name = 'AbortError';
      throw cancelled;
    }
    throw error;
  }
}

window.AstawashNativeNotifications = {
  isNative,
  getPlatform,
  checkPermissions,
  requestPermissions,
  sync,
  addActionListener,
  scheduleTestNotification
};

window.AstawashNativeShare = {
  isNative,
  shareFile
};
