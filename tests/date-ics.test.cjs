const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const appPath = path.join(__dirname, '..', 'app.js');
let source = fs.readFileSync(appPath, 'utf8');
const initializeAt = source.indexOf('async function initialize()');
assert.notEqual(initializeAt, -1, 'App initialization function should exist');
source = source.slice(0, initializeAt) + `\n globalThis.__testApi = {
  state, partsToISO, isoToParts, ethiopianToGregorian, gregorianToEthiopian,
  ethiopianMonthLength, isValidEthiopian, isValidGregorian, gregorianToJdn,
  jdnToGregorian, jdnToEthiopian, todayISO, addDaysISO, generateICS,
  foldICSLine, getItemOccurrences, getItemReminderDays, isReminderTriggerUpcoming, getItemUpcomingAlarmCount, getCalendarAlarmCounts, calendarSnapshot, calendarFingerprint, isCalendarExportOutdated, inAppReminderItems, nativeNotificationId, createNativeReminderPlan, renderCalendar, renderAlerts, canShareCalendarFile, sendCalendarFileToDevice
};`;

const mockMainView = { innerHTML: '' };
const mockCalendarLink = { clickCount: 0, click() { this.clickCount += 1; }, remove() {} };
const context = {
  console, TextEncoder, Intl, Date, Math, Map, Set, Object, String, Number, Array, JSON, RegExp, File, Blob, URL,
  setTimeout: () => 1,
  window: { isSecureContext: true },
  navigator: { share: async () => {}, canShare: ({ files }) => Array.isArray(files) && files.length === 1 },
  document: {
    getElementById: (id) => id === 'main-view' ? mockMainView : null,
    createElement: (tag) => { assert.equal(tag, 'a'); return mockCalendarLink; },
    body: { appendChild: () => {} }
  }
};
vm.createContext(context);
vm.runInContext(source, context, { filename: 'app.js' });
const api = context.__testApi;

// The mockup itself displays this Ethiopian date and Gregorian equivalent.
assert.equal(api.partsToISO(api.ethiopianToGregorian(2019, 4, 10)), '2026-12-19');
assert.deepEqual(
  JSON.parse(JSON.stringify(api.gregorianToEthiopian(2026, 12, 19))),
  { year: 2019, month: 4, day: 10 }
);

// Check every date in four consecutive Ethiopian years, including Pagume.
for (let year = 2018; year <= 2021; year += 1) {
  for (let month = 1; month <= 13; month += 1) {
    const monthLength = api.ethiopianMonthLength(year, month);
    for (let day = 1; day <= monthLength; day += 1) {
      const gregorian = api.ethiopianToGregorian(year, month, day);
      assert.ok(gregorian, `ET ${year}/${month}/${day} should convert`);
      const roundTrip = api.gregorianToEthiopian(gregorian.year, gregorian.month, gregorian.day);
      assert.deepEqual(
        JSON.parse(JSON.stringify(roundTrip)),
        { year, month, day },
        `ET round trip failed for ${year}/${month}/${day}`
      );
    }
  }
}

assert.equal(api.ethiopianMonthLength(2019, 13), 6);
assert.equal(api.ethiopianMonthLength(2018, 13), 5);
assert.equal(api.ethiopianToGregorian(2018, 13, 6), null);
assert.equal(api.isValidGregorian(2024, 2, 29), true);
assert.equal(api.isValidGregorian(2100, 2, 29), false);
assert.equal(api.isValidEthiopian(2018, 13, 6), false);

// Gregorian <-> Ethiopian round trips over a wider date range.
for (let jdn = api.gregorianToJdn(2024, 1, 1); jdn <= api.gregorianToJdn(2029, 12, 31); jdn += 17) {
  const g = api.jdnToGregorian(jdn);
  const e = api.gregorianToEthiopian(g.year, g.month, g.day);
  const back = api.ethiopianToGregorian(e.year, e.month, e.day);
  assert.equal(api.partsToISO(back), api.partsToISO(g));
}

// Validate per-item reminder schedules in the generated calendar file.
vm.runInContext(`state.settings.language = 'en'; state.settings.calendar = 'ethiopian'; state.settings.reminders = [30, 7, 1];`, context);
const expiryISO = api.addDaysISO(api.todayISO(), 50);
const passport = {
  id: 'passport-item', name: 'Passport, renewal; check', category: 'documents',
  expiryISO, calendarType: 'gregorian', recurring: false,
  note: 'Keep this; do not fold', reminders: [14, 7]
};
const milk = {
  id: 'milk-item', name: 'Milk', category: 'medication',
  expiryISO: api.addDaysISO(api.todayISO(), 25), calendarType: 'gregorian', recurring: false,
  note: '', reminders: [7]
};
const cookingOil = {
  id: 'oil-item', name: 'Cooking oil', category: 'medication',
  expiryISO: api.addDaysISO(api.todayISO(), 90), calendarType: 'gregorian', recurring: false,
  note: '', reminders: [30]
};
const noAlarmItem = {
  id: 'no-alarm-item', name: 'No alarm item', category: 'other',
  expiryISO: api.addDaysISO(api.todayISO(), 40), calendarType: 'gregorian', recurring: false,
  note: '', reminders: []
};
const pastReminderItem = {
  id: 'past-reminder-item', name: 'Mekina', category: 'other',
  expiryISO: api.todayISO(), calendarType: 'gregorian', recurring: false,
  note: '', reminders: [7, 1]
};

// Saved settings on each item override the app-wide defaults.
assert.deepEqual(JSON.parse(JSON.stringify(api.getItemReminderDays(passport))), [14, 7]);
assert.deepEqual(JSON.parse(JSON.stringify(api.getItemReminderDays(milk))), [7]);
assert.deepEqual(JSON.parse(JSON.stringify(api.getItemReminderDays(noAlarmItem))), []);

const mixedResult = api.generateICS([passport, milk, cookingOil, noAlarmItem]);
assert.equal(mixedResult.eventCount, 4);
assert.ok(mixedResult.content.startsWith('BEGIN:VCALENDAR\r\n'));
assert.match(mixedResult.content, /PRODID:-\/\/Astawash\/\/Expiry Tracker\/\/EN/);
assert.match(mixedResult.content, /X-WR-CALNAME:Astawash expiry reminders/);
assert.ok(mixedResult.content.endsWith('END:VCALENDAR\r\n'));
assert.equal((mixedResult.content.match(/BEGIN:VEVENT/g) || []).length, 4);
const eventBlocks = mixedResult.content.split('BEGIN:VEVENT').slice(1).map((block) => block.split('END:VEVENT')[0]);
const eventForId = (id) => eventBlocks.find((block) => block.includes(`UID:${id}-`));
const passportEvent = eventForId('passport-item');
const milkEvent = eventForId('milk-item');
const oilEvent = eventForId('oil-item');
const noAlarmEvent = eventForId('no-alarm-item');
assert.ok(passportEvent, 'Passport event should be present');
assert.ok(milkEvent, 'Milk event should be present');
assert.ok(oilEvent, 'Cooking oil event should be present');
assert.ok(noAlarmEvent, 'An item with no alarm choices is still exported as a calendar event');
assert.equal((passportEvent.match(/BEGIN:VALARM/g) || []).length, 2);
assert.match(passportEvent, /TRIGGER:-P14D/);
assert.match(passportEvent, /TRIGGER:-P7D/);
assert.doesNotMatch(passportEvent, /TRIGGER:-P30D|TRIGGER:-P1D/);
assert.equal((milkEvent.match(/BEGIN:VALARM/g) || []).length, 1);
assert.match(milkEvent, /TRIGGER:-P7D/);
assert.doesNotMatch(milkEvent, /TRIGGER:-P14D|TRIGGER:-P30D|TRIGGER:-P1D/);
assert.equal((oilEvent.match(/BEGIN:VALARM/g) || []).length, 1);
assert.match(oilEvent, /TRIGGER:-P30D/);
assert.equal((noAlarmEvent.match(/BEGIN:VALARM/g) || []).length, 0);
assert.ok(passportEvent.includes('SUMMARY:Expiry: Passport\\, renewal\\; check'));
assert.match(passportEvent, /SEQUENCE:0/);
assert.match(passportEvent, /DTSTART:\d{8}T090000/);

// Native local notifications are generated from each item's saved reminder schedule.
const nativeNow = new Date(2027, 0, 1, 10, 0, 0);
const nativePassport = {
  id: 'native-passport', name: 'Passport', expiryISO: '2027-01-30',
  calendarType: 'gregorian', recurring: false, reminders: [14, 7]
};
const nativeMilk = {
  id: 'native-milk', name: 'Milk', expiryISO: '2027-01-20',
  calendarType: 'gregorian', recurring: false, reminders: [7]
};
const nativeNoAlarm = {
  id: 'native-no-alarm', name: 'No alarm', expiryISO: '2027-01-25',
  calendarType: 'gregorian', recurring: false, reminders: []
};
const nativePlan = api.createNativeReminderPlan([nativePassport, nativeMilk, nativeNoAlarm], 'en', nativeNow, 60);
assert.equal(nativePlan.total, 3);
assert.equal(nativePlan.notifications.length, 3);
assert.equal(nativePlan.omitted, 0);
assert.deepEqual(JSON.parse(JSON.stringify(nativePlan.notifications.map((entry) => entry.schedule.at.toISOString()))), [
  new Date(2027, 0, 13, 9, 0, 0).toISOString(),
  new Date(2027, 0, 16, 9, 0, 0).toISOString(),
  new Date(2027, 0, 23, 9, 0, 0).toISOString()
]);
assert.equal(nativePlan.notifications.filter((entry) => entry.extra.itemId === 'native-passport').length, 2);
assert.equal(nativePlan.notifications.filter((entry) => entry.extra.itemId === 'native-milk').length, 1);
assert.ok(nativePlan.notifications.every((entry) => entry.channelId === 'astawash-reminders'));
assert.ok(nativePlan.notifications.every((entry) => Number.isInteger(entry.id) && entry.id > 0 && entry.id <= 0x7fffffff));
assert.equal(api.nativeNotificationId('stable-key'), api.nativeNotificationId('stable-key'), 'Notification IDs must be stable between refreshes');
const collisionIds = new Set([api.nativeNotificationId('collision-key')]);
assert.notEqual(api.nativeNotificationId('collision-key', collisionIds), [...collisionIds][0], 'Collision handling must produce a distinct 32-bit ID');
const limitedNativePlan = api.createNativeReminderPlan([nativePassport, nativeMilk], 'en', nativeNow, 2);
assert.equal(limitedNativePlan.notifications.length, 2);
assert.equal(limitedNativePlan.omitted, 1);

// Yearly recurring items get the same individual alarm offsets for the next three occurrences.
const nativeRecurringPlan = api.createNativeReminderPlan([{ ...nativePassport, recurring: true }], 'en', nativeNow, 60);
assert.equal(nativeRecurringPlan.notifications.length, 6);
assert.deepEqual(JSON.parse(JSON.stringify([...new Set(nativeRecurringPlan.notifications.map((entry) => entry.extra.expiryISO))])), [
  '2027-01-30', '2028-01-30', '2029-01-30'
]);
assert.equal(nativeRecurringPlan.notifications.filter((entry) => entry.extra.leadDays === 14).length, 3);
assert.equal(nativeRecurringPlan.notifications.filter((entry) => entry.extra.leadDays === 7).length, 3);

// Same-day native alerts respect the existing 09:00 local reminder cutoff.
const nativeSameDay = { ...nativePassport, expiryISO: '2027-01-30', reminders: [14] };
const beforeNativeTrigger = api.createNativeReminderPlan([nativeSameDay], 'en', new Date(2027, 0, 16, 8, 59), 60);
const atNativeTrigger = api.createNativeReminderPlan([nativeSameDay], 'en', new Date(2027, 0, 16, 9, 0), 60);
assert.equal(beforeNativeTrigger.notifications.length, 1);
assert.equal(atNativeTrigger.notifications.length, 0);

// The native bridge explicitly schedules inexact alarms and never asks for exact-alarm permission.
const nativeBridgeSource = fs.readFileSync(path.join(__dirname, '..', 'native/native-notifications-entry.mjs'), 'utf8');
assert.match(nativeBridgeSource, /isExactNotification:\s*false/);
assert.doesNotMatch(nativeBridgeSource, /changeExactNotificationSetting|SCHEDULE_EXACT_ALARM/);
assert.match(nativeBridgeSource, /LocalNotifications\.createChannel/);
const appSourceForNotificationChecks = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
assert.match(appSourceForNotificationChecks, /async function enableNativeRemindersForSavedItem\(item\)/);
assert.match(appSourceForNotificationChecks, /await enableNativeRemindersForSavedItem\(item\)/, 'Saving an item with reminder intervals must request native notification permission and schedule device alarms');
assert.match(appSourceForNotificationChecks, /nativeNotificationsSavedPermissionNeeded/);
assert.match(nativeBridgeSource, /sound:\s*'astawash_reminder\.wav'/);
assert.match(nativeBridgeSource, /const pendingIds = \(pending\?\.notifications \|\| \[\]\)/);
assert.match(nativeBridgeSource, /allowWhileIdle:\s*true/);
assert.match(nativeBridgeSource, /result\?\.notifications/);
assert.match(nativeBridgeSource, /FileOpener\.openFile\(\{ path: uri, mimeType: 'text\/calendar' \}\)/, 'Android calendar export opens the calendar app directly with ACTION_VIEW');
assert.match(nativeBridgeSource, /openCalendarFile/);
assert.doesNotMatch(nativeBridgeSource, /scheduleTestNotification/, 'The temporary test notification has been removed');
assert.match(appSourceForNotificationChecks, /await requestNotificationPermissionOnLaunch\(\)/, 'The app requests notification permission automatically on launch');
assert.match(appSourceForNotificationChecks, /nativeShare\.openCalendarFile/, 'The app uses the direct calendar opener when the native bridge provides it');
const capacitorConfig = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'capacitor.config.json'), 'utf8'));
assert.equal(capacitorConfig.appId, 'com.astawash.app');
assert.equal(capacitorConfig.plugins.LocalNotifications.sound, 'astawash_reminder.wav');
assert.ok(fs.existsSync(path.join(__dirname, '..', 'assets', 'astawash_reminder.wav')));
const packageConfig = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'));
assert.ok(packageConfig.dependencies['@capacitor/local-notifications']);
assert.ok(packageConfig.dependencies['@capawesome-team/capacitor-file-opener']);
assert.ok(packageConfig.devDependencies['@capacitor/android']);
assert.equal(packageConfig.devDependencies['@capacitor/ios'], undefined, 'The GitHub distribution build targets Android APK; iPhone users use the PWA.');
assert.equal(packageConfig.scripts['cap:add:android'], 'node scripts/prepare-android.cjs');
assert.ok(fs.existsSync(path.join(__dirname, '..', '.github/workflows/android-apk.yml')));
assert.ok(fs.existsSync(path.join(__dirname, '..', 'scripts/configure-android-build.cjs')));
const browserBridgeSource = fs.readFileSync(path.join(__dirname, '..', 'native-notifications.js'), 'utf8');
assert.match(browserBridgeSource, /isNative:\s*\(\)\s*=>\s*false/);

// A reminder due today at the calendar's 09:00 event time is still usable before 09:00,
// but has passed at or after 09:00 local time.
const expiryInSevenDays = api.addDaysISO('2026-12-19', 7);
assert.equal(api.isReminderTriggerUpcoming(expiryInSevenDays, 7, new Date(2026, 11, 19, 8, 59, 0)), true);
assert.equal(api.isReminderTriggerUpcoming(expiryInSevenDays, 7, new Date(2026, 11, 19, 9, 0, 0)), false);
assert.equal(api.isReminderTriggerUpcoming(expiryInSevenDays, 7, new Date(2026, 11, 18, 12, 0, 0)), true);
assert.equal(api.isReminderTriggerUpcoming(expiryInSevenDays, 7, new Date(2026, 12, 20, 12, 0, 0)), false);

// Alarm counts are based on each item's own schedule.
const counts = api.getCalendarAlarmCounts([passport, milk, cookingOil, noAlarmItem, pastReminderItem]);
assert.equal(counts.events, 5);
assert.equal(counts.configuredItems, 4);
assert.equal(counts.alarms, 4);
assert.equal(api.getItemUpcomingAlarmCount(noAlarmItem), 0);
assert.equal(api.getItemUpcomingAlarmCount(passport), 2);

// A recurring record repeats its own reminder intervals for each future occurrence.
const recurringPassport = { ...passport, recurring: true };
const recurringResult = api.generateICS([recurringPassport], 3);
assert.equal(recurringResult.eventCount, 3);
assert.equal((recurringResult.content.match(/BEGIN:VEVENT/g) || []).length, 3);
assert.equal((recurringResult.content.match(/BEGIN:VALARM/g) || []).length, 6);
assert.equal((recurringResult.content.match(/TRIGGER:-P14D/g) || []).length, 3);
assert.equal((recurringResult.content.match(/TRIGGER:-P7D/g) || []).length, 3);
assert.match(api.generateICS([passport], 4).content, /SEQUENCE:4/);

// Long Amharic text is folded without exceeding the iCalendar 75-octet line limit.
const longLine = `SUMMARY:${'አስታዋሽ የማለቂያ ማስታወሻ '.repeat(12)}`;
const folded = api.foldICSLine(longLine);
for (const line of folded.split('\r\n')) {
  assert.ok(Buffer.byteLength(line, 'utf8') <= 75, `Folded line exceeds 75 octets: ${Buffer.byteLength(line, 'utf8')}`);
}

// Alarms whose trigger date has already passed are not emitted.
const nearExpiry = { ...passport, expiryISO: api.todayISO() };
const nearResult = api.generateICS([nearExpiry]);
assert.equal((nearResult.content.match(/BEGIN:VALARM/g) || []).length, 0);

// Calendar freshness tracks each exported item's own reminder choices.
vm.runInContext(`state.items = [${JSON.stringify(passport)}];`, context);
const snapshot = api.calendarSnapshot([passport]);
vm.runInContext(`state.settings.calendarExport = { createdAt: new Date().toISOString(), snapshot: ${JSON.stringify(snapshot)}, fingerprint: ${JSON.stringify(api.calendarFingerprint(snapshot))} };`, context);
assert.equal(api.isCalendarExportOutdated(), false);
vm.runInContext('state.settings.reminders = [30,14,7,1];', context);
assert.equal(api.isCalendarExportOutdated(), false, 'Changing defaults for new items should not change an existing export');
vm.runInContext('state.items[0].reminders = [7];', context);
assert.equal(api.isCalendarExportOutdated(), true, 'Changing one saved item schedule should mark the calendar export outdated');
vm.runInContext(`state.items[0].reminders = [14,7]; state.items[0].note = 'Changed note';`, context);
assert.equal(api.isCalendarExportOutdated(), true);

// Old export snapshots without item-level reminder settings are flagged for refresh.
vm.runInContext(`state.items = [${JSON.stringify(passport)}]; state.settings.calendarExport = { createdAt: new Date().toISOString(), snapshot: [{ id: 'passport-item', name: 'Passport, renewal; check', expiryISO: '${expiryISO}', recurring: false, note: 'Keep this; do not fold' }] };`, context);
assert.equal(api.isCalendarExportOutdated(), true);

// The in-app banner/badge window is driven by each saved reminder schedule.
const due14 = { ...passport, id: 'due14', name: 'Due in 10 days', expiryISO: api.addDaysISO(api.todayISO(), 10), reminders: [14, 7] };
const notYetDue = { ...milk, id: 'not-yet-due', name: 'Due in 20 days', expiryISO: api.addDaysISO(api.todayISO(), 20), reminders: [7] };
const due7 = { ...milk, id: 'due7', name: 'Due in 7 days', expiryISO: api.addDaysISO(api.todayISO(), 7), reminders: [7] };
const expiredNoAlarm = { ...noAlarmItem, id: 'expired-no-alarm', name: 'Expired item', expiryISO: api.addDaysISO(api.todayISO(), -1), reminders: [] };
const dueTodayNoAlarm = { ...noAlarmItem, id: 'due-today-no-alarm', name: 'Due today', expiryISO: api.todayISO(), reminders: [] };
vm.runInContext(`state.items = ${JSON.stringify([due14, notYetDue, due7, expiredNoAlarm, dueTodayNoAlarm])};`, context);
const inAppAlerts = JSON.parse(JSON.stringify(api.inAppReminderItems().map((item) => item.id)));
assert.deepEqual(inAppAlerts, ['expired-no-alarm', 'due-today-no-alarm', 'due7', 'due14'].sort((a, b) => {
  const order = ['expired-no-alarm', 'due-today-no-alarm', 'due7', 'due14'];
  return order.indexOf(a) - order.indexOf(b);
}));

// The actual Alerts and calendar wizard markup reflects the individual schedules.
vm.runInContext(`state.settings.language = 'en'; state.items = ${JSON.stringify([passport, milk, cookingOil, noAlarmItem, pastReminderItem])}; state.calendarSelectedIds = ['passport-item', 'milk-item', 'oil-item', 'no-alarm-item', 'past-reminder-item']; state.calendarStep = 1;`, context);
api.renderAlerts();
assert.match(mockMainView.innerHTML, /Passport/);
assert.doesNotMatch(mockMainView.innerHTML, /data-action="open-calendar"/, 'The browser PWA must not offer calendar export');
context.window.AstawashNativeNotifications = { isNative: () => true };
api.renderAlerts();
assert.match(mockMainView.innerHTML, /data-action="open-calendar"/, 'The installed Android app keeps its calendar option');
context.window.AstawashNativeNotifications = undefined;
api.renderAlerts();
assert.match(mockMainView.innerHTML, /14 days before · 7 days before/);
assert.match(mockMainView.innerHTML, /Milk/);
assert.match(mockMainView.innerHTML, /No reminder times selected/);
vm.runInContext('state.calendarStep = 2;', context);
api.renderCalendar();
assert.match(mockMainView.innerHTML, /Saved reminder schedules/);
assert.match(mockMainView.innerHTML, /data-action="calendar-open"/);
assert.match(mockMainView.innerHTML, /data-action="calendar-download"/);
assert.match(mockMainView.innerHTML, /14 days before · 7 days before/);
assert.doesNotMatch(mockMainView.innerHTML, /data-calendar-reminder/);
assert.match(mockMainView.innerHTML, /No future calendar alarm is available for these items/);
assert.match(mockMainView.innerHTML, /Mekina/);
assert.match(mockMainView.innerHTML, /The selected reminder dates have already passed/);
assert.match(mockMainView.innerHTML, /No reminder times are selected for this item/);
assert.match(mockMainView.innerHTML, /Cooking oil/);

// Share is progressive enhancement: require both file-sharing methods and
// check support for the exact .ics File before opening the OS share panel.
const sampleCalendarFile = new File(['BEGIN:VCALENDAR\r\nEND:VCALENDAR\r\n'], 'astawash-test.ics', { type: 'text/calendar' });
assert.equal(api.canShareCalendarFile(sampleCalendarFile), true);
context.navigator.canShare = () => false;
assert.equal(api.canShareCalendarFile(sampleCalendarFile), false, 'A browser that rejects this .ics file uses the download fallback');
context.navigator.canShare = ({ files }) => Array.isArray(files) && files.length === 1 && files[0].type === 'text/calendar';
let capturedShareData = null;
context.navigator.share = (data) => { capturedShareData = data; return Promise.resolve(); };
assert.equal(api.canShareCalendarFile(sampleCalendarFile), true);
api.sendCalendarFileToDevice({ file: sampleCalendarFile });
assert.equal(capturedShareData.files[0], sampleCalendarFile, 'Native share receives the exact calendar file');
assert.equal(capturedShareData.files[0].type, 'text/calendar');
context.window.isSecureContext = false;
assert.equal(api.canShareCalendarFile(sampleCalendarFile), true, 'Astawash has no app-level HTTPS gate; real browser capability detection decides');
context.navigator.share = undefined;
assert.equal(api.canShareCalendarFile(sampleCalendarFile), false, 'Browsers without the Web Share API use the .ics download fallback');
context.navigator.share = async () => {};
context.navigator.canShare = undefined;
assert.equal(api.canShareCalendarFile(sampleCalendarFile), false, 'Sharing files requires canShare() to validate the file type');
context.navigator.canShare = ({ files }) => Array.isArray(files) && files.length === 1;
context.window.isSecureContext = true;

// The calendar step explains the capability-based native-share/download flow.
vm.runInContext(`state.calendarStep = 2; state.calendarShareError = false;`, context);
api.renderCalendar();
assert.match(mockMainView.innerHTML, /Send to Calendar/);
assert.match(mockMainView.innerHTML, /Browsers that support calendar-file sharing/);
assert.match(mockMainView.innerHTML, /Download the file/);
vm.runInContext(`state.calendarShareError = true;`, context);
api.renderCalendar();
assert.match(mockMainView.innerHTML, /The sharing attempt did not work/);

// The finish screen distinguishes a share handoff from a downloaded file.
vm.runInContext(`state.calendarStep = 3; state.calendarDelivery = 'shared';`, context);
api.renderCalendar();
assert.match(mockMainView.innerHTML, /Choose Calendar if it appears in the share options/);
vm.runInContext(`state.calendarDelivery = 'download';`, context);
api.renderCalendar();
assert.match(mockMainView.innerHTML, /The .ics file was downloaded/);

console.log('Astawash date and calendar-export tests passed.');
