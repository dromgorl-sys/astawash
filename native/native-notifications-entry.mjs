import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { FileOpener } from '@capawesome-team/capacitor-file-opener';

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

async function writeCacheFile(filename, content) {
  const safeName = String(filename || 'astawash.txt').replace(/[^a-zA-Z0-9._-]/g, '_');
  const written = await Filesystem.writeFile({
    path: safeName,
    data: String(content ?? ''),
    directory: Directory.Cache,
    encoding: Encoding.UTF8
  });
  return written.uri;
}

async function shareUri(uri, { title = 'Astawash', dialogTitle = 'Share' } = {}) {
  try {
    // Opens the Android share sheet with the file attached. The chooser result
    // is reported back by the Share plugin; a cancelled chooser rejects.
    const result = await Share.share({ title, dialogTitle, files: [uri] });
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

async function shareFile({ filename, content, title = 'Astawash', dialogTitle = 'Share' }) {
  if (!isNative()) throw new Error('Native sharing is not available.');
  const uri = await writeCacheFile(filename, content);
  return shareUri(uri, { title, dialogTitle });
}

async function openCalendarFile({ filename, content, title = 'Astawash', dialogTitle = 'Share' }) {
  if (!isNative()) throw new Error('Native calendar opening is not available.');
  const uri = await writeCacheFile(filename, content);
  if (getPlatform() === 'android') {
    try {
      // Hand the .ics straight to the calendar app (ACTION_VIEW with
      // text/calendar). Android opens the default calendar app directly, or
      // shows the calendar apps that can import the file.
      await FileOpener.openFile({ path: uri, mimeType: 'text/calendar' });
      return { opened: true };
    } catch (error) {
      console.warn('Astawash could not open a calendar app directly; falling back to the share panel:', error);
    }
  }
  // No calendar handler (or a non-Android platform): fall back to the share panel.
  const result = await shareUri(uri, { title, dialogTitle });
  return { opened: false, ...result };
}

window.AstawashNativeNotifications = {
  isNative,
  getPlatform,
  checkPermissions,
  requestPermissions,
  sync,
  addActionListener
};

window.AstawashNativeShare = {
  isNative,
  shareFile,
  openCalendarFile
};
