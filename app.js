'use strict';

/*
 * Astawash — device-local expiry tracker PWA
 * All item records are stored in IndexedDB. No application data is sent to a server.
 */

const DB_NAME = 'astawash-local-data';
const LEGACY_DB_NAME = 'tebaki-local-data'; // pre-release name, read once for migration
const DB_VERSION = 1;
const APP_SETTINGS_KEY = 'app-settings';
const ETHIOPIAN_EPOCH = 1723856;
const REMINDER_CHOICES = [30, 14, 7, 1];
const DEFAULT_SETTINGS = {
  language: 'am',
  theme: 'light',
  calendar: 'ethiopian',
  reminders: [30, 7, 1],
  calendarExport: null,
  lastBannerDate: '',
  installHelpSeen: false,
  onboardingSeen: false
};

const ETH_MONTHS = [
  { am: 'መስከረም', en: 'Meskerem' },
  { am: 'ጥቅምት', en: 'Tikimt' },
  { am: 'ኅዳር', en: 'Hidar' },
  { am: 'ታኅሣሥ', en: 'Tahsas' },
  { am: 'ጥር', en: 'Tir' },
  { am: 'የካቲት', en: 'Yekatit' },
  { am: 'መጋቢት', en: 'Megabit' },
  { am: 'ሚያዝያ', en: 'Miazia' },
  { am: 'ግንቦት', en: 'Ginbot' },
  { am: 'ሰኔ', en: 'Sene' },
  { am: 'ሐምሌ', en: 'Hamle' },
  { am: 'ነሐሴ', en: 'Nehase' },
  { am: 'ጳጉሜ', en: 'Pagume' }
];

const CATEGORY_META = {
  documents: { icon: '▣', am: 'ሰነዶች', en: 'Documents' },
  medication: { icon: '✚', am: 'ምግብ እና መድኃኒት', en: 'Food & medicine' },
  subscriptions: { icon: '↻', am: 'ደንበኝነት እና ዋስትና', en: 'Subscriptions & warranty' },
  vehicle: { icon: '▰', am: 'ተሽከርካሪ', en: 'Vehicle' },
  other: { icon: '◇', am: 'ሌላ', en: 'Other' }
};

const STRINGS = {
  am: {
    privateDevice: 'በስልክ ላይ', loading: 'በመጫን ላይ…', home: 'መነሻ', items: 'ንብረቶች', reminders: 'ማስታወሻ', settings: 'ቅንብሮች',
    today: 'የዛሬ ቀን', attention: 'ትኩረት የሚፈልጉ', overdue: 'ጊዜው አልፏል', thisWeek: 'በዚህ ሳምንት', thisMonth: 'በዚህ ወር', safe: 'ደህና ነው',
    upcoming: 'በቅርብ የሚያልቁ', showAll: 'ሁሉንም አሳይ', add: 'ጨምር', addFirst: 'የመጀመሪያውን ነገር ጨምር',
    emptyTitle: 'ገና ምንም አልተመዘገበም', emptyBody: 'ፓስፖርት፣ መድኃኒት፣ ምግብ ወይም ሌላ የሚያልቅ ነገር ይጨምሩ። ከማለቁ በፊት እናስታውስዎታለን።',
    calendarOutdated: 'የቀን መቁጠሪያ ፋይልዎ ሊዘመን ይችላል።', calendarOutdatedBody: 'ከመጨረሻው የማውረድ ጊዜ ጀምሮ የተመረጡ ነገሮች ተቀይረዋል።', updateCalendar: 'ቀን መቁጠሪያውን አዘምን',
    allItems: 'ሁሉም ንብረቶች', search: 'ንብረት ፈልግ…', all: 'ሁሉም', filterOverdue: 'ያለፉ', filterWeek: 'በ7 ቀን ውስጥ', filterMonth: 'በ30 ቀን ውስጥ', filterSafe: 'ደህና',
    addItem: 'አዲስ ነገር ጨምር', editItem: 'ንብረት አስተካክል', itemName: 'የነገሩ ስም', category: 'ምድብ', expiryDate: 'የማለቂያ ቀን', ethiopian: 'ኢትዮጵያ', gregorian: 'ግሪጎሪያን',
    year: 'ዓ.ም', month: 'ወር', day: 'ቀን', chooseDate: 'ቀን ይምረጡ', reminderWhen: 'መቼ ያስታውሰኝ?', before: 'ቀን በፊት', note: 'ማስታወሻ', optional: 'አማራጭ', photo: 'ፎቶ', addPhoto: 'ፎቶ ይምረጡ', repeatYearly: 'በየዓመቱ ይደገማል',
    save: 'አስቀምጥ', cancel: 'ሰርዝ', delete: 'ሰርዝ', back: 'ተመለስ', edit: 'አስተካክል',
    expiredStatus: 'ጊዜው አልፏል', todayStatus: 'ዛሬ ያበቃል', inDays: 'በ{{n}} ቀናት ውስጥ', daysAgo: 'ከ{{n}} ቀናት በፊት',
    attentionSummary: '{{overdue}} ጊዜው አልፏል · {{reminder}} የተቀመጠላቸው ማስታወሻ ጊዜ ደርሷል', noAlerts: 'ምንም ንብረት አልተመዘገበም', alertsBody: 'እያንዳንዱ ንብረት የተመረጠለትን የማስታወሻ ጊዜ እዚህ ይመልከቱ። በተጫነው የAndroid መተግበሪያ ውስጥ ማንቂያዎች በስልኩ ላይ ይቀመጣሉ፤ በብራውዘር ላይ ግን ጊዜዎቹ እዚህ ብቻ ይታያሉ፣ ከመተግበሪያው ውጭ ማንቂያ አይላክም።', noReminderSet: 'የማስታወሻ ጊዜ አልተመረጠም', calendarNoAlarms: 'ከታች ላሉት ንብረቶች ወደፊት የሚሰራ ማንቂያ የለም፦', calendarNoReminderConfigured: 'ለዚህ ንብረት የማስታወሻ ጊዜ አልተመረጠም።', calendarReminderDatesPassed: 'የተመረጡት የማስታወሻ ቀናት አልፈዋል። ቅንብሮቹ ተቀምጠዋል፣ ግን ወደፊት የሚሰራ ማንቂያ አይታቀድም።', savedSchedules: 'የተቀመጡ የማስታወሻ ጊዜያት', itemsWithAlarms: 'የማስታወሻ ጊዜ የተመረጠላቸው ንብረቶች',
    calendarTitle: 'ወደ ቀን መቁጠሪያ ጨምር', calendarIntro: 'የስልክዎ ቀን መቁጠሪያ ያስታውስዎታል። የማስታወሻ ፋይሉ በዚህ ስልክ ላይ ይፈጠራል።',
    chooseItems: 'ደረጃ 1 · ነገሮችን ይምረጡ', downloadStep: 'ደረጃ 2 · ይክፈቱ ወይም ያውርዱ', finishStep: 'ደረጃ 3 · ያስገቡ', selectAll: 'ሁሉንም ምረጥ', selectedItems: 'የተመረጡ ነገሮች', reminderTimes: 'የማስታወሻ ጊዜያት', continue: 'ቀጥል', downloadICS: 'የቀን መቁጠሪያ ፋይል አውርድ',
    calendarPrivacy: 'ይህ ፋይል በስልክዎ ላይ በአካባቢው ይፈጠራል። የንብረት ዝርዝሮችዎ ወደ ሰርቨር አይላኩም።', calendarReminderScope: 'እያንዳንዱ ንብረት የተቀመጠለትን የራሱን የማስታወሻ ጊዜ ይጠቀማል።', readyFileBody: 'ወደ ቀን መቁጠሪያ ላክ የሚለውን ይጫኑ። የ.ics ፋይል ማጋራትን የሚደግፉ ብራውዘሮች የመሳሪያውን የማጋሪያ ምናሌ ይከፍታሉ፤ ሌሎቹ ፋይሉን ለማስገባት ያወርዳሉ።',
    sendToCalendar: 'ወደ ቀን መቁጠሪያ ላክ', downloadFallback: 'ፋይሉን አውርድ', calendarShareHint: 'የቀን መቁጠሪያ መተግበሪያ ይምረጡና ክስተቶቹን ማከል ያረጋግጡ።', calendarActionHint: 'ይህ ብራውዘር ፋይል ማጋራትን ከደገፈ የማጋሪያ ምናሌውን ያሳያል። ካልደገፈ የ.ics ፋይሉ ይወርዳል፤ ከFiles/Downloads ከፍተው ወደ ቀን መቁጠሪያ ያስገቡ።',
    calendarShareSent: 'የቀን መቁጠሪያ ፋይሉ ወደ መሳሪያዎ ተልኳል።', calendarShareCancelled: 'ማጋራቱ ተሰርዟል። እንደገና መሞከር ይችላሉ።', calendarShareUnavailable: 'የቀን መቁጠሪያ ፋይሉን ማጋራት አልተቻለም። ከታች ያለውን «ፋይሉን አውርድ» ቁልፍ ይጠቀሙ።', calendarDownloadFallbackNotice: 'ይህ ብራውዘር የቀን መቁጠሪያ ፋይል በቀጥታ ማጋራትን አይደግፍም። .ics ፋይሉ ወርዷል፤ ከFiles/Downloads ከፍተው ወደ Calendar ያስገቡ።', calendarShareErrorManual: 'የማጋራት ሙከራው አልተሳካም። ከታች ያለውን «ፋይሉን አውርድ» ቁልፍ ይጠቀሙ።', calendarShareErrorNative: 'የቀን መቁጠሪያ መተግበሪያውን ወይም የማጋሪያ ምናሌውን መክፈት አልተቻለም። እንደገና ይሞክሩ።', calendarActionHintNative: 'ከ.ics ፋይሉ ጋር የቀን መቁጠሪያ መተግበሪያዎን ይከፍታል። የቀን መቁጠሪያ መተግበሪያ ካልተገኘ የማጋሪያ ምናሌው ይታያል።',
    calendarShareDoneBody: 'በማጋሪያ ምናሌው ውስጥ Calendar ከታየ ይምረጡትና Add/Save ያረጋግጡ። ካልታየ .ics ፋይሉን ወደ Files ያስቀምጡና ከዚያ ይክፈቱት።', calendarOpened: 'The calendar app was opened. Confirm adding the events.', calendarOpenedDoneBody: 'Your calendar app was opened with the events. Review them and confirm Import, Save or Add. Astawash cannot verify that the events were imported.', androidOpenInstruction: 'Review the events in your calendar app, then tap Save, Import or Add. If no calendar app opened, return to Astawash and try again.', calendarOpened: 'የቀን መቁጠሪያ መተግበሪያው ተከፍቷል። ክስተቶቹን ማከል ያረጋግጡ።', calendarOpenedDoneBody: 'የቀን መቁጠሪያ መተግበሪያዎ ከክስተቶቹ ጋር ተከፍቷል። ይመልከቱና Import፣ Save ወይም Add ያረጋግጡ። አስታዋሽ ክስተቶቹ መግባታቸውን ማረጋገጥ አይችልም።', androidOpenInstruction: 'በቀን መቁጠሪያ መተግበሪያዎ ውስጥ ክስተቶቹን ይመልከቱ፣ ከዚያ Save፣ Import ወይም Add ይንኩ። የቀን መቁጠሪያ መተግበሪያ ካልተከፈተ ወደ አስታዋሽ ተመልሰው እንደገና ይሞክሩ።', calendarDownloadDoneBody: 'የ.ics ፋይሉ ወርዷል። ከDownloads ወይም Files ይክፈቱትና ወደ ቀን መቁጠሪያ ያስገቡ።',
    android: 'አንድሮይድ', iphone: 'አይፎን', androidInstruction: 'የወረደውን .ics ፋይል ከFiles ወይም Downloads ይክፈቱ፣ ከዚያ Calendar መተግበሪያን ይምረጡና Import/Add ያረጋግጡ።',
    iphoneInstruction: 'የ.ics ፋይሉን ከFiles ወይም Safari ይክፈቱ። ካስፈለገ Share በመጫን Calendar ይምረጡና Add All ያረጋግጡ።', androidShareInstruction: 'Calendar በማጋሪያ ምናሌው ውስጥ ከታየ ይምረጡና Import/Add ያረጋግጡ። ካልታየ ፋይሉን ያስቀምጡና ከFiles/Downloads ይክፈቱት።', iphoneShareInstruction: 'Calendar ከታየ ይምረጡና Add All ያረጋግጡ። ካልታየ ፋይሉን ወደ Files ያስቀምጡና ከዚያ ይክፈቱት።',
    finishNote: 'ፋይሉን ማውረድ ብቻ በቀን መቁጠሪያ ውስጥ አያስገባውም። ቀድሞ የገባ የአስታዋሽ ክስተት ካለ አዲሱን ከማስገባት በፊት አሮጌውን ያስወግዱ ወይም ያዘምኑ።', homeAgain: 'ወደ መነሻ ተመለስ',
    step: 'ደረጃ', of: 'ከ3', events: 'የቀን መቁጠሪያ ክስተቶች', alarms: 'የማስታወሻ ማንቂያዎች',
    settingsTitle: 'ቅንብሮች', language: 'ቋንቋ', defaultCalendar: 'ነባሪ ቀን መቁጠሪያ', darkMode: 'ጨለማ ገጽታ', defaultReminders: 'ነባሪ የማስታወሻ ጊዜያት',
    backupTitle: 'መጠባበቂያ (Backup)', backupBody: 'ወደ አዲስ ስልክ ሲቀይሩ የንብረት ዝርዝርዎን ፋይል ያውርዱ።', exportBackup: 'መጠባበቂያ አውርድ', importBackup: 'መጠባበቂያ አስገባ',
    privacyTitle: 'ግላዊነት', privacyBody: 'አስታዋሽ መለያ አይጠይቅም። ዝርዝሮችዎ በዚህ መሣሪያ ላይ ብቻ ይቀመጣሉ።', reminderTitle: 'ማስታወሻዎች እንዴት ይሰራሉ?', reminderBody: 'በተጫነው የስልክ መተግበሪያ ውስጥ አስታዋሽ ማንቂያዎችን በራሱ ያቀዳል። ቀን መቁጠሪያ ወይም ኢንተርኔት አያስፈልግም።',
    nativeNotificationsTitle: 'የስልክ ማንቂያዎች', nativeNotificationsBodyNative: 'አስታዋሽ የተመረጡትን የማስታወሻ ጊዜያት በስልኩ ላይ በቀጥታ ያቀዳል። የቀን መቁጠሪያ አያስፈልግም።', nativeNotificationsBodyWeb: 'ቀጥተኛ የስልክ ማንቂያዎች በAndroid ላይ በተጫነው የAstawash መተግበሪያ ውስጥ ይሰራሉ። በዚህ ብራውዘር ውስጥ የተቀመጡ የማስታወሻ ቀኖች በAstawash ውስጥ ይታያሉ፣ ግን ከመተግበሪያው ውጭ ማንቂያ አይላክም።', nativeNotificationsEnable: 'የስልክ ማንቂያዎችን አንቃ', nativeNotificationsUpdate: 'ማንቂያዎችን አዘምን', nativeNotificationsGranted: 'የማንቂያ ፈቃድ ተሰጥቷል።', nativeNotificationsDenied: 'የማንቂያ ፈቃድ አልተሰጠም። በስልኩ ቅንብሮች ውስጥ ማንቂያዎችን ያንቁ።', nativeNotificationsPrompt: 'ማንቂያዎች ገና አልተነቁም።', nativeNotificationsUnsupported: 'በዚህ ብራውዘር ውስጥ የሚሰራ ቀጥተኛ የስልክ ማንቂያ የለም።', nativeNotificationsCount: '{{count}} ማንቂያዎች በስልኩ ላይ ተዘጋጅተዋል።', nativeNotificationsSavedScheduled: 'ንብረቱ ተቀምጧል፤ የስልክ ማንቂያዎች ተዘጋጅተዋል።', nativeNotificationsSavedPermissionNeeded: 'ንብረቱ ተቀምጧል። ማንቂያዎችን ለማግኘት የማሳወቂያ ፈቃድ ይስጡ።', nativeNotificationsLimit: '{{count}} ተጨማሪ ማንቂያዎች በመሣሪያው የማንቂያ ገደብ ምክንያት አልተዘጋጁም። አስታዋሽን በኋላ እንደገና ይክፈቱ።', nativeNotificationsApproximate: 'በAndroid ላይ የባትሪ ቁጠባ ወይም የስርዓት አስተዳደር ማንቂያውን በጥቂት ሊያዘገይ ይችላል።',
    enableBadge: 'የመተግበሪያ ባጅ ፍቀድ', badgeBody: 'ባጅ በሚደግፉ የተጫኑ መተግበሪያዎች ላይ ቁጥር ያሳያል። የስልክ ቀን መቁጠሪያ ማንቂያዎችን አይተካም።', install: 'ወደ መነሻ ማያ ገጽ ጫን',
    saved: 'ተቀምጧል', deleted: 'ተሰርዟል', backupDone: 'መጠባበቂያው ወርዷል', backupRestored: 'መጠባበቂያው ተመልሷል', calendarDownloaded: 'የቀን መቁጠሪያ ፋይሉ ወርዷል', permissionGranted: 'ፈቃድ ተሰጥቷል', permissionDenied: 'ፈቃድ አልተሰጠም',
    nameRequired: 'የነገሩን ስም ያስገቡ።', dateRequired: 'ትክክለኛ የወደፊት ቀን ይምረጡ።', noFutureItems: 'ወደፊት የሚያልቅ ንብረት የለም።', selectAtLeastOne: 'ቢያንስ አንድ ነገር ይምረጡ።', selectReminder: 'ቢያንስ አንድ የማስታወሻ ጊዜ ይምረጡ።',
    noNotes: 'ማስታወሻ የለም', removePhoto: 'ፎቶ አስወግድ', confirmDelete: 'ይህን ንብረት መሰረዝ ይፈልጋሉ?', confirmImport: 'ይህ መጠባበቂያ በዚህ ስልክ ያሉትን ዝርዝሮች ይተካል። ይቀጥሉ?',
    noneSelected: 'ምንም አልተመረጠም', dueSoon: 'በቅርቡ ያበቃል', allCaughtUp: 'ሁሉም በጥሩ ሁኔታ ነው',
    day: 'ቀን', days: 'ቀናት', calendarNoSupport: 'የመተግበሪያ ባጅ በዚህ ብራውዘር ላይ አይደገፍም።',
    notImportedYet: 'ገና አልተጨመረም', statusExpired: 'ያለፈ', statusUrgent: 'በቅርቡ', statusSoon: 'በዚህ ወር', statusSafe: 'ደህና',
    allDay: 'በማለቂያ ቀኑ 09:00 ሰዓት ላይ የሚደረግ ክስተት', noFutureHint: 'አዲስ ንብረት ካከሉ በኋላ የቀን መቁጠሪያ ማንቂያ ማዘጋጀት ይችላሉ።',
    onboardingSkip: 'ዝለል', onboardingNext: 'ቀጥል', onboardingStart: 'ያለ ኢንተርኔት ጀምር', onboardingOneTitle: 'የሚያልቁ ነገሮችን በአንድ ቦታ ይከታተሉ', onboardingOneBody: 'ፓስፖርት፣ መታወቂያ፣ መድኃኒት፣ ምግብ፣ የመኪና ቦሎ እና ዋስትናዎች ከማለቃቸው በፊት ይመዝግቡ።', onboardingTwoTitle: 'ማስታወሻዎች እንዴት ይሰራሉ?', onboardingTwoBody: 'በተጫነው የAstawash Android መተግበሪያ ውስጥ ማንቂያዎች በስልኩ ላይ በቀጥታ ይቀመጣሉ። በብራውዘር ላይ ግን የማስታወሻ ቀኖች በAstawash ውስጥ ብቻ ይታያሉ፤ ከመተግበሪያው ውጭ ማንቂያ አይላክም።', onboardingThreeTitle: 'መረጃዎ በስልክዎ ላይ ብቻ ይቆያል', onboardingThreeBody: 'መለያ አያስፈልግም። ዝርዝሮችዎና ፎቶዎችዎ በዚህ መሳሪያ ላይ ብቻ ይቀመጣሉ።', installHelpTitle: 'ወደ መነሻ ማያ ገጽ ጫን', installHelpIntro: 'አስታዋሽን እንደ መደበኛ መተግበሪያ ከመነሻ ማያዎ ይክፈቱት።', androidInstallTitle: 'አንድሮይድ (Android)', androidInstallOne: 'በብራውዘር ላይ ያለውን ⋮ ምናሌ ይክፈቱ።', androidInstallTwo: 'Add to Home screen ወይም Install app ይምረጡ።', androidInstallThree: 'Install ወይም Add በመጫን ያረጋግጡ።', iphoneInstallTitle: 'አይፎን (iPhone)', iphoneInstallOne: 'በSafari ውስጥ Share ምልክቱን ይንኩ።', iphoneInstallTwo: 'ወደ ታች ይሸብልሉና Add to Home Screen ይምረጡ።', iphoneInstallThree: 'ከላይ ያለውን Add ይንኩ።', installHelpNote: 'ለመጫንና ያለ ኢንተርኔት ለመስራት ድረ-ገጹን በHTTPS አድራሻ ክፈቱ።'
  },
  en: {
    privateDevice: 'On this device', loading: 'Loading…', home: 'Home', items: 'Items', reminders: 'Alerts', settings: 'Settings',
    today: 'Today', attention: 'Need attention', overdue: 'Expired', thisWeek: 'This week', thisMonth: 'This month', safe: 'All good',
    upcoming: 'Expiring soon', showAll: 'View all', add: 'Add item', addFirst: 'Add your first item',
    emptyTitle: 'Nothing tracked yet', emptyBody: 'Add a passport, medicine, food item, or anything else with an expiry date. Astawash will help you stay ahead of it.',
    calendarOutdated: 'Your calendar file may need an update.', calendarOutdatedBody: 'Some selected items changed after the last export.', updateCalendar: 'Update calendar',
    allItems: 'All items', search: 'Search your items…', all: 'All', filterOverdue: 'Expired', filterWeek: 'Within 7 days', filterMonth: 'Within 30 days', filterSafe: 'Safe',
    addItem: 'Add a new item', editItem: 'Edit item', itemName: 'Item name', category: 'Category', expiryDate: 'Expiry date', ethiopian: 'Ethiopian', gregorian: 'Gregorian',
    year: 'E.C.', month: 'Month', day: 'Day', chooseDate: 'Choose a date', reminderWhen: 'Remind me when?', before: 'days before', note: 'Note', optional: 'Optional', photo: 'Photo', addPhoto: 'Choose a photo', repeatYearly: 'Repeats every year',
    save: 'Save item', cancel: 'Cancel', delete: 'Delete', back: 'Back', edit: 'Edit',
    expiredStatus: 'Expired', todayStatus: 'Expires today', inDays: 'In {{n}} days', daysAgo: '{{n}} days ago',
    attentionSummary: '{{overdue}} expired · {{reminder}} are within their saved reminder window', noAlerts: 'No items saved yet', alertsBody: 'Every item’s saved reminder schedule is shown here. The installed Android app schedules device notifications; browser reminders are shown here but are not sent as background alerts.', noReminderSet: 'No reminder times selected', calendarNoAlarms: 'No future calendar alarm is available for these items:', calendarNoReminderConfigured: 'No reminder times are selected for this item.', calendarReminderDatesPassed: 'The selected reminder dates have already passed. Your settings are still saved, but no future alarm can be scheduled for this item.', savedSchedules: 'Saved reminder schedules', itemsWithAlarms: 'Items with reminder schedules',
    calendarTitle: 'Add to calendar', calendarIntro: 'Your phone calendar will handle the alarms. The calendar file is created on this device.',
    chooseItems: 'Step 1 · Choose items', downloadStep: 'Step 2 · Open or download', finishStep: 'Step 3 · Import', selectAll: 'Select all', selectedItems: 'Selected items', reminderTimes: 'Reminder times', continue: 'Continue', downloadICS: 'Download calendar file',
    calendarPrivacy: 'This file is generated locally on your device. Your item details are not uploaded to a server.', calendarReminderScope: 'Each item uses its own saved reminder times. Calendar alarms are generated from those settings.',
    sendToCalendar: 'Send to Calendar', downloadFallback: 'Download the file', calendarShareHint: 'Choose a calendar app, then confirm adding the events.', calendarActionHint: 'If this browser supports calendar-file sharing, it opens the device share panel. Otherwise, Astawash downloads the .ics file for manual import.',
    calendarShareSent: 'The calendar file was handed to your device.', calendarShareCancelled: 'Sharing was cancelled. You can try again.', calendarShareUnavailable: 'Astawash could not share the calendar file. Use the download button below.', calendarDownloadFallbackNotice: 'This browser cannot share calendar files directly. The .ics file has been downloaded; open it from Files or Downloads to import it into Calendar.', calendarShareErrorManual: 'The sharing attempt did not work. Use the download button below to continue.', calendarShareErrorNative: 'Could not open the calendar app or the share panel. Please try again.', calendarActionHintNative: 'Opens your calendar app with the .ics file. If no calendar app is found, the share panel appears instead.',
    calendarShareDoneBody: 'Choose Calendar if it appears in the share options, then confirm Add/Save. If Calendar is not listed, save the .ics file to Files and open it from there. Astawash cannot verify that the events were imported.', calendarDownloadDoneBody: 'The .ics file was downloaded. Open it from Downloads or Files and choose Calendar or Import.',
    readyFile: 'Your calendar file is ready', readyFileBody: 'Tap Send to Calendar. Browsers that support calendar-file sharing open the device share panel; other browsers download the .ics file for manual import.',
    android: 'Android', iphone: 'iPhone', androidInstruction: 'Open the downloaded .ics file from Files or Downloads, choose a Calendar app, then confirm Import/Add.',
    iphoneInstruction: 'Open the .ics file from Files or Safari. If needed, use Share, choose Calendar, and confirm Add All.', androidShareInstruction: 'Choose a Calendar app if it appears. If it does not, save the file and open it from Files or Downloads.', iphoneShareInstruction: 'Choose Calendar if it appears. Otherwise save the file to Files, open it there, and confirm Add All if prompted.',
    finishNote: 'Downloading does not import events automatically. When replacing an earlier export, remove the old Astawash events/calendar first if your calendar app does not update matching events; then import the new file.', homeAgain: 'Back to home',
    step: 'Step', of: 'of 3', events: 'Calendar events', alarms: 'Reminder alarms',
    settingsTitle: 'Settings', language: 'Language', defaultCalendar: 'Default calendar', darkMode: 'Dark appearance', defaultReminders: 'Default reminder times',
    backupTitle: 'Backup', backupBody: 'Download a copy of your item list before moving to a new phone.', exportBackup: 'Download backup', importBackup: 'Restore backup',
    privacyTitle: 'Privacy', privacyBody: 'Astawash does not require an account. Your records stay inside Astawash on this device.', reminderTitle: 'How reminders work', reminderBody: 'In the installed mobile app, Astawash schedules reminders directly on the phone. No calendar app or internet connection is needed.',
    nativeNotificationsTitle: 'Device notifications', nativeNotificationsBodyNative: 'Astawash schedules each saved reminder directly on this phone. You do not need a calendar app.', nativeNotificationsBodyWeb: 'Automatic device notifications are available in the installed Android app. In this browser, your saved reminder dates remain visible in Astawash, but background alerts are not sent.', nativeNotificationsEnable: 'Enable device reminders', nativeNotificationsUpdate: 'Refresh scheduled reminders', nativeNotificationsGranted: 'Notification permission is enabled.', nativeNotificationsDenied: 'Notification permission is off. Enable notifications for Astawash in your device settings.', nativeNotificationsPrompt: 'Notifications have not been enabled yet.', nativeNotificationsUnsupported: 'Direct device notifications are not available in this browser.', nativeNotificationsCount: '{{count}} reminders scheduled on this device.', nativeNotificationsSavedScheduled: 'Saved. Your phone reminders are now scheduled.', nativeNotificationsSavedPermissionNeeded: 'Item saved. Allow Astawash notifications to receive its reminders.', nativeNotificationsLimit: '{{count}} additional reminders could not be queued within the device notification limit. Reopen Astawash later to refresh the schedule.', nativeNotificationsApproximate: 'On Android, battery optimisation and system power management can delay a notification slightly.',
    enableBadge: 'Allow app badge', badgeBody: 'Shows a count on installed apps on supported devices. It does not replace phone-calendar alarms.', install: 'Install on home screen',
    saved: 'Saved', deleted: 'Deleted', backupDone: 'Backup downloaded', backupRestored: 'Backup restored', calendarDownloaded: 'Calendar file downloaded', permissionGranted: 'Permission granted', permissionDenied: 'Permission was not granted',
    nameRequired: 'Please enter an item name.', dateRequired: 'Choose a valid date in the future.', noFutureItems: 'There are no future expiry dates to export.', selectAtLeastOne: 'Select at least one item.', selectReminder: 'Choose at least one reminder time.',
    noNotes: 'No note', removePhoto: 'Remove photo', confirmDelete: 'Delete this item?', confirmImport: 'This backup will replace the records on this device. Continue?',
    noneSelected: 'None selected', dueSoon: 'Due soon', allCaughtUp: 'You are all caught up',
    day: 'day', days: 'days', calendarNoSupport: 'App-icon badges are not supported by this browser.',
    notImportedYet: 'Not imported yet', statusExpired: 'Expired', statusUrgent: 'Urgent', statusSoon: 'Soon', statusSafe: 'Safe',
    allDay: 'A calendar event at 09:00 on the expiry date', noFutureHint: 'Add an item with a future date to create calendar alarms.',
    onboardingSkip: 'Skip', onboardingNext: 'Continue', onboardingStart: 'Start offline', onboardingOneTitle: 'Track expiring things in one place', onboardingOneBody: 'Add passports, IDs, medicine, food, vehicle documents, subscriptions, and warranties so you can act before they expire.', onboardingTwoTitle: 'How reminders work', onboardingTwoBody: 'In the installed Astawash Android app, reminders are scheduled directly on the phone. In the browser, saved reminder dates are shown in Astawash, but background alerts are not sent.', onboardingThreeTitle: 'Your information stays on your device', onboardingThreeBody: 'No account is needed. Your records, notes, and photos are stored in this browser on this device.', installHelpTitle: 'Install on your home screen', installHelpIntro: 'Open Astawash from your home screen like a regular app.', androidInstallTitle: 'Android', androidInstallOne: 'Open the browser menu (⋮).', androidInstallTwo: 'Choose Add to Home screen or Install app.', androidInstallThree: 'Confirm by tapping Install or Add.', iphoneInstallTitle: 'iPhone', iphoneInstallOne: 'In Safari, tap the Share icon.', iphoneInstallTwo: 'Scroll and choose Add to Home Screen.', iphoneInstallThree: 'Tap Add in the top corner.', installHelpNote: 'Use an HTTPS address to install Astawash and enable offline caching.'
  }
};

const state = {
  items: [],
  settings: { ...DEFAULT_SETTINGS },
  route: 'home',
  onboardingStep: 1,
  filter: 'all',
  query: '',
  editingId: null,
  detailId: null,
  calendarStep: 1,
  calendarSelectedIds: [],
  calendarDelivery: '',
  calendarShareError: false,
  bannerDismissed: false,
  pendingInstallPrompt: null,
  swRegistration: null,
  formPhoto: '',
  formPhotoChanged: false,
  nativeNotificationStatus: { supported: false, platform: 'web', permission: 'unsupported', enabled: false, granted: false, scheduled: 0, omitted: 0, error: '' }
};

let dbPromise = null;
let toastTimer = null;

function t(key, values = {}) {
  const lang = state.settings.language === 'en' ? 'en' : 'am';
  let value = STRINGS[lang][key] ?? STRINGS.en[key] ?? key;
  Object.entries(values).forEach(([name, replacement]) => {
    value = value.replaceAll(`{{${name}}}`, String(replacement));
  });
  return value;
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}

function safeImageData(value) {
  if (typeof value !== 'string' || value.length > 5_000_000) return '';
  return /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value) ? value : '';
}

function showToast(message) {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2600);
}

function openDatabase() {
  if (!('indexedDB' in window)) return Promise.reject(new Error('IndexedDB unavailable'));
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('items')) db.createObjectStore('items', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('settings')) db.createObjectStore('settings', { keyPath: 'key' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Could not open local database'));
  });
  return dbPromise;
}

async function idbRequest(storeName, mode, action) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    let request;
    try { request = action(store); } catch (error) { reject(error); return; }
    tx.oncomplete = () => resolve(request ? request.result : undefined);
    tx.onerror = () => reject(tx.error || new Error('Local storage transaction failed'));
    tx.onabort = () => reject(tx.error || new Error('Local storage transaction aborted'));
    if (request) request.onerror = () => reject(request.error || new Error('Local database request failed'));
  });
}

async function loadLocalData() {
  try {
    state.items = await idbRequest('items', 'readonly', (store) => store.getAll());
    const saved = await idbRequest('settings', 'readonly', (store) => store.get(APP_SETTINGS_KEY));
    state.settings = { ...DEFAULT_SETTINGS, ...(saved?.value || {}) };
  } catch (error) {
    console.warn('Using localStorage fallback for this browser:', error);
    try {
      state.items = JSON.parse(localStorage.getItem('astawash-items') || '[]');
      state.settings = { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem('astawash-settings') || '{}') };
    } catch (_) {
      state.items = [];
      state.settings = { ...DEFAULT_SETTINGS };
      showToast('Local storage could not be read.');
    }
  }
  if (!state.items.length) await migrateLegacyData();
  applyPreferences();
}

// One-time import of data saved under the pre-release name ("tebaki-*") so nobody loses records.
async function migrateLegacyData() {
  let items = [];
  let settings = null;
  try {
    if ('indexedDB' in window && typeof indexedDB.databases === 'function') {
      const known = await indexedDB.databases();
      if (known.some((entry) => entry.name === LEGACY_DB_NAME)) {
        const legacy = await new Promise((resolve) => {
          const request = indexedDB.open(LEGACY_DB_NAME);
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => resolve(null);
        });
        if (legacy) {
          const read = (storeName, action) => new Promise((resolve) => {
            if (!legacy.objectStoreNames.contains(storeName)) { resolve(undefined); return; }
            const request = action(legacy.transaction(storeName, 'readonly').objectStore(storeName));
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => resolve(undefined);
          });
          items = (await read('items', (store) => store.getAll())) || [];
          settings = (await read('settings', (store) => store.get(APP_SETTINGS_KEY)))?.value || null;
          legacy.close();
        }
      }
    }
    if (!items.length) items = JSON.parse(localStorage.getItem('tebaki-items') || '[]');
    if (!settings) settings = JSON.parse(localStorage.getItem('tebaki-settings') || 'null');
  } catch (error) {
    console.warn('Legacy data could not be read:', error);
    return;
  }
  if (!Array.isArray(items) || !items.length) return;
  state.items = items;
  if (settings && typeof settings === 'object') state.settings = { ...DEFAULT_SETTINGS, ...settings };
  try {
    for (const item of items) await persistItem(item);
    await persistSettings();
  } catch (error) {
    console.warn('Could not save migrated data:', error);
  }
}

async function persistItem(item) {
  try {
    await idbRequest('items', 'readwrite', (store) => store.put(item));
  } catch (error) {
    console.warn('IndexedDB write failed, trying localStorage:', error);
    const index = state.items.findIndex((entry) => entry.id === item.id);
    if (index >= 0) state.items[index] = item;
    else state.items.push(item);
    try { localStorage.setItem('astawash-items', JSON.stringify(state.items)); }
    catch (_) { throw new Error('The device is out of storage. Remove a photo or export a backup.'); }
  }
}

async function persistDelete(id) {
  try { await idbRequest('items', 'readwrite', (store) => store.delete(id)); }
  catch (error) {
    console.warn(error);
    state.items = state.items.filter((item) => item.id !== id);
    try { localStorage.setItem('astawash-items', JSON.stringify(state.items)); } catch (_) { /* Storage can be disabled in restricted browser contexts. */ }
  }
}

async function persistSettings() {
  const value = { ...state.settings };
  try { await idbRequest('settings', 'readwrite', (store) => store.put({ key: APP_SETTINGS_KEY, value })); }
  catch (error) {
    console.warn(error);
    try { localStorage.setItem('astawash-settings', JSON.stringify(value)); } catch (_) { /* Keep the current session usable if storage is blocked. */ }
  }
}

function applyPreferences() {
  document.documentElement.dataset.theme = state.settings.theme === 'dark' ? 'dark' : 'light';
  document.documentElement.lang = state.settings.language === 'en' ? 'en' : 'am';
  const langButton = document.getElementById('language-toggle');
  if (langButton) langButton.textContent = state.settings.language === 'en' ? 'አማ' : 'EN';
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) metaTheme.content = state.settings.theme === 'dark' ? '#111318' : '#0E3566';
}

function localTodayParts() {
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() };
}

function partsToISO({ year, month, day }) {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function isoToParts(iso) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
  if (!match) return null;
  const parts = { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
  if (!isValidGregorian(parts.year, parts.month, parts.day)) return null;
  return parts;
}

function todayISO() { return partsToISO(localTodayParts()); }

function isGregorianLeapYear(year) {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

function gregorianMonthLength(year, month) {
  return [31, isGregorianLeapYear(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1] || 0;
}

function isValidGregorian(year, month, day) {
  return Number.isInteger(year) && year >= 1 && Number.isInteger(month) && month >= 1 && month <= 12 && Number.isInteger(day) && day >= 1 && day <= gregorianMonthLength(year, month);
}

function gregorianToJdn(year, month, day) {
  const a = Math.floor((14 - month) / 12);
  const y = year + 4800 - a;
  const m = month + 12 * a - 3;
  return day + Math.floor((153 * m + 2) / 5) + 365 * y + Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400) - 32045;
}

function jdnToGregorian(jdn) {
  const a = jdn + 32044;
  const b = Math.floor((4 * a + 3) / 146097);
  const c = a - Math.floor(146097 * b / 4);
  const d = Math.floor((4 * c + 3) / 1461);
  const e = c - Math.floor(1461 * d / 4);
  const m = Math.floor((5 * e + 2) / 153);
  const day = e - Math.floor((153 * m + 2) / 5) + 1;
  const month = m + 3 - 12 * Math.floor(m / 10);
  const year = 100 * b + d - 4800 + Math.floor(m / 10);
  return { year, month, day };
}

function isEthiopianLeapYear(year) { return (year + 1) % 4 === 0; }
function ethiopianMonthLength(year, month) {
  if (month < 1 || month > 13) return 0;
  return month <= 12 ? 30 : (isEthiopianLeapYear(year) ? 6 : 5);
}
function isValidEthiopian(year, month, day) {
  return Number.isInteger(year) && year >= 1 && Number.isInteger(month) && month >= 1 && month <= 13 && Number.isInteger(day) && day >= 1 && day <= ethiopianMonthLength(year, month);
}
function ethiopianStartJdn(year) {
  return ETHIOPIAN_EPOCH + 365 * year + Math.floor(year / 4);
}
function ethiopianToJdn(year, month, day) {
  return ethiopianStartJdn(year) + 30 * (month - 1) + day - 1;
}
function jdnToEthiopian(jdn) {
  const elapsed = jdn - ETHIOPIAN_EPOCH;
  let year = Math.floor(elapsed / 365.25);
  while (ethiopianStartJdn(year + 1) <= jdn) year += 1;
  while (ethiopianStartJdn(year) > jdn) year -= 1;
  const dayOfYear = jdn - ethiopianStartJdn(year) + 1;
  const month = Math.floor((dayOfYear - 1) / 30) + 1;
  const day = ((dayOfYear - 1) % 30) + 1;
  return { year, month, day };
}
function ethiopianToGregorian(year, month, day) {
  if (!isValidEthiopian(year, month, day)) return null;
  return jdnToGregorian(ethiopianToJdn(year, month, day));
}
function gregorianToEthiopian(year, month, day) {
  if (!isValidGregorian(year, month, day)) return null;
  return jdnToEthiopian(gregorianToJdn(year, month, day));
}
function addDaysISO(iso, amount) {
  const p = isoToParts(iso);
  if (!p) return '';
  return partsToISO(jdnToGregorian(gregorianToJdn(p.year, p.month, p.day) + amount));
}
function daysUntil(iso) {
  const p = isoToParts(iso);
  const today = localTodayParts();
  if (!p) return 0;
  return gregorianToJdn(p.year, p.month, p.day) - gregorianToJdn(today.year, today.month, today.day);
}
function formatGregorian(iso, language = state.settings.language) {
  const p = isoToParts(iso);
  if (!p) return '';
  const date = new Date(0);
  date.setUTCFullYear(p.year, p.month - 1, p.day);
  date.setUTCHours(12, 0, 0, 0);
  return new Intl.DateTimeFormat(language === 'en' ? 'en-GB' : 'am-ET', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' }).format(date);
}
function formatEthiopian(iso, language = state.settings.language) {
  const p = isoToParts(iso);
  if (!p) return '';
  const e = gregorianToEthiopian(p.year, p.month, p.day);
  const month = ETH_MONTHS[e.month - 1]?.[language === 'en' ? 'en' : 'am'] || '';
  return `${month} ${e.day}, ${e.year}`;
}
function formatExpiry(iso, calendar = state.settings.calendar) {
  return calendar === 'ethiopian' ? formatEthiopian(iso) : formatGregorian(iso);
}
function dateForUser(iso) {
  const main = formatExpiry(iso);
  const secondary = state.settings.calendar === 'ethiopian' ? formatGregorian(iso, 'en') : formatEthiopian(iso, 'en');
  return { main, secondary };
}

function categoryMeta(category) { return CATEGORY_META[category] || CATEGORY_META.other; }
function categoryLabel(category) { const meta = categoryMeta(category); return state.settings.language === 'en' ? meta.en : meta.am; }
function getItemDays(item) { return daysUntil(item.expiryISO); }
function getItemStatus(item) {
  const days = getItemDays(item);
  if (days < 0) return 'overdue';
  if (days <= 7) return 'urgent';
  if (days <= 30) return 'soon';
  return 'safe';
}
function getStatusText(item) {
  const days = getItemDays(item);
  if (days < 0) return t('daysAgo', { n: Math.abs(days) });
  if (days === 0) return t('todayStatus');
  return t('inDays', { n: days });
}
function getStatusClass(item) { return getItemStatus(item); }
function sortedItems(items = state.items) {
  return [...items].sort((a, b) => a.expiryISO.localeCompare(b.expiryISO) || a.name.localeCompare(b.name));
}
function getItemReminderDays(item) {
  const configured = Array.isArray(item?.reminders)
    ? item.reminders
    : (state.settings.reminders || DEFAULT_SETTINGS.reminders);
  return [...new Set(configured.map(Number).filter((days) => REMINDER_CHOICES.includes(days)))].sort((a, b) => b - a);
}
function reminderScheduleText(item) {
  const days = getItemReminderDays(item);
  return days.length ? days.map((n) => `${n} ${t('before')}`).join(' · ') : t('noReminderSet');
}
function inAppReminderItems() {
  return sortedItems(state.items.filter((item) => {
    const remaining = getItemDays(item);
    if (remaining <= 0) return true;
    const reminderDays = getItemReminderDays(item);
    return reminderDays.length > 0 && remaining <= Math.max(...reminderDays);
  }));
}
function attentionCount() { return inAppReminderItems().length; }

function updateBadges() {
  const count = attentionCount();
  const navCount = document.getElementById('nav-alert-count');
  if (navCount) {
    navCount.textContent = count > 99 ? '99+' : String(count);
    navCount.hidden = count === 0;
  }
  try {
    if (count > 0 && typeof navigator.setAppBadge === 'function') navigator.setAppBadge(count).catch(() => {});
    else if (count === 0 && typeof navigator.clearAppBadge === 'function') navigator.clearAppBadge().catch(() => {});
  } catch (_) { /* App badges are an optional enhancement; the in-app count remains visible. */ }
}

function renderAttentionBanner() {
  const banner = document.getElementById('attention-banner');
  const items = inAppReminderItems();
  if (!banner) return;
  if (!items.length || state.bannerDismissed) { banner.hidden = true; return; }
  const overdue = items.filter((item) => getItemDays(item) < 0).length;
  const reminderWindow = items.filter((item) => getItemDays(item) >= 0).length;
  document.getElementById('attention-title').textContent = state.settings.language === 'en'
    ? `${items.length} item${items.length === 1 ? '' : 's'} need attention`
    : `${items.length} ነገሮች ትኩረት ይፈልጋሉ`;
  document.getElementById('attention-message').textContent = t('attentionSummary', { overdue, reminder: reminderWindow });
  banner.hidden = false;
}

function isCalendarExportOutdated() {
  const last = state.settings.calendarExport;
  if (!last || !Array.isArray(last.snapshot)) return false;
  const current = new Map(state.items.map((item) => [item.id, item]));
  const changed = last.snapshot.some((snapshot) => {
    const item = current.get(snapshot.id);
    return !item || item.expiryISO !== snapshot.expiryISO || item.name !== snapshot.name || (item.note || '') !== (snapshot.note || '') || Boolean(item.recurring) !== Boolean(snapshot.recurring) || !Array.isArray(snapshot.reminders) || JSON.stringify(getItemReminderDays(item)) !== JSON.stringify([...snapshot.reminders].sort((a, b) => b - a));
  });
  const exportedIds = new Set(last.snapshot.map((snapshot) => snapshot.id));
  const exportedAt = new Date(last.createdAt || 0).getTime();
  const newlyAdded = state.items.some((item) => !exportedIds.has(item.id) && item.createdAt && new Date(item.createdAt).getTime() > exportedAt && getItemDays(item) >= 0);
  return changed || newlyAdded;
}

function statCard(kind, count, label) {
  return `<button class="stat-card ${kind}" type="button" data-filter="${kind}"><span class="stat-label"><i class="stat-dot"></i>${escapeHtml(label)}</span><strong class="stat-number">${count}</strong></button>`;
}

function renderItemCard(item) {
  const meta = categoryMeta(item.category);
  const date = dateForUser(item.expiryISO);
  return `<button class="item-card" type="button" data-open-item="${escapeHtml(item.id)}">
    <span class="item-icon" aria-hidden="true">${meta.icon}</span>
    <span class="item-main"><span class="item-title">${escapeHtml(item.name)}</span><span class="item-category">${escapeHtml(categoryLabel(item.category))}${item.recurring ? ` · ↻ ${state.settings.language === 'en' ? 'Yearly' : 'ዓመታዊ'}` : ''}</span></span>
    <span class="item-meta"><span class="item-status ${getStatusClass(item)}">${escapeHtml(getStatusText(item))}</span><span class="item-date">${escapeHtml(date.main)}</span></span>
    <span class="item-chevron" aria-hidden="true">›</span>
  </button>`;
}

function renderOnboarding() {
  const step = Math.min(3, Math.max(1, state.onboardingStep));
  const titles = [t('onboardingOneTitle'), t('onboardingTwoTitle'), t('onboardingThreeTitle')];
  const bodies = [t('onboardingOneBody'), t('onboardingTwoBody'), t('onboardingThreeBody')];
  let illustration = '';
  if (step === 1) {
    illustration = `<div class="onboarding-illustration item-illustration"><div class="onboarding-mini-card"><span class="onboarding-mini-icon">▣</span><span><strong>${state.settings.language === 'en' ? 'Passport' : 'ፓስፖርት'}</strong><small>${state.settings.language === 'en' ? 'Document' : 'ሰነድ'}</small></span><b>✓</b></div><div class="onboarding-mini-card"><span class="onboarding-mini-icon">✚</span><span><strong>${state.settings.language === 'en' ? 'Medicine' : 'መድኃኒት'}</strong><small>${state.settings.language === 'en' ? 'Health' : 'ጤና'}</small></span><b>✓</b></div><div class="onboarding-mini-card"><span class="onboarding-mini-icon">▰</span><span><strong>${state.settings.language === 'en' ? 'Vehicle papers' : 'የመኪና ሰነድ'}</strong><small>${state.settings.language === 'en' ? 'Vehicle' : 'ተሽከርካሪ'}</small></span><b>✓</b></div></div>`;
  } else if (step === 2) {
    illustration = `<div class="onboarding-illustration calendar-illustration"><div class="calendar-illustration-head"><span>▦</span><strong>${state.settings.language === 'en' ? 'Phone calendar' : 'የስልክ ቀን መቁጠሪያ'}</strong></div><div class="calendar-alarm-grid"><span>30 ${escapeHtml(t('before'))}</span><span>14 ${escapeHtml(t('before'))}</span><span>7 ${escapeHtml(t('before'))}</span><span>1 ${escapeHtml(t('before'))}</span></div><div class="calendar-illustration-foot"><span class="privacy-dot"></span>${state.settings.language === 'en' ? 'Reminders run in your calendar' : 'ማስታወሻዎች በቀን መቁጠሪያዎ ይሰራሉ'}</div></div>`;
  } else {
    illustration = `<div class="onboarding-illustration privacy-illustration"><div class="privacy-shield"><svg viewBox="0 0 90 90" aria-hidden="true"><path d="M45 7 75 18v21c0 21-13 35-30 44C28 74 15 60 15 39V18L45 7Z" fill="currentColor"/><path d="m31 44 9 9 20-22" fill="none" stroke="#F5A16D" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg></div><strong>${state.settings.language === 'en' ? '100% on this device' : '100% በዚህ ስልክ ላይ ብቻ'}</strong><span>${state.settings.language === 'en' ? 'No account · No cloud upload' : 'መለያ የለም · ወደ ደመና አይላክም'}</span></div>`;
  }
  const dots = [1, 2, 3].map((n) => `<span class="onboarding-dot ${n === step ? 'active' : ''}"></span>`).join('');
  document.getElementById('main-view').innerHTML = `<section class="onboarding-screen"><div class="onboarding-topline"><span class="onboarding-kicker">${state.settings.language === 'en' ? `WELCOME · ${step}/3` : `እንኳን ደህና መጡ · ${step}/3`}</span><button class="text-button" type="button" data-action="onboarding-skip">${escapeHtml(t('onboardingSkip'))}</button></div>${illustration}<div class="onboarding-content"><div class="onboarding-dots">${dots}</div><h1>${escapeHtml(titles[step - 1])}</h1><p>${escapeHtml(bodies[step - 1])}</p></div><div class="onboarding-actions">${step > 1 ? `<button class="ghost-button" type="button" data-action="onboarding-back">${escapeHtml(t('back'))}</button>` : '<span></span>'}<button class="primary-button" type="button" data-action="onboarding-next">${escapeHtml(step === 3 ? t('onboardingStart') : t('onboardingNext'))} ${step === 3 ? '✓' : '→'}</button></div></section>`;
}

async function completeOnboarding() {
  state.settings.onboardingSeen = true;
  await persistSettings();
  navigate('home');
}

function renderHome() {
  const today = todayISO();
  const ethToday = formatEthiopian(today, state.settings.language);
  const gregToday = formatGregorian(today, 'en');
  const overdue = state.items.filter((item) => getItemDays(item) < 0).length;
  const week = state.items.filter((item) => getItemDays(item) >= 0 && getItemDays(item) <= 7).length;
  const month = state.items.filter((item) => getItemDays(item) > 7 && getItemDays(item) <= 30).length;
  const safe = state.items.filter((item) => getItemDays(item) > 30).length;
  const upcoming = sortedItems().slice(0, 5);
  const outdated = isCalendarExportOutdated();
  const sync = outdated ? `<div class="sync-card"><span class="sync-icon" aria-hidden="true">↻</span><span class="sync-copy"><strong>${escapeHtml(t('calendarOutdated'))}</strong><span>${escapeHtml(t('calendarOutdatedBody'))}</span></span><button class="secondary-button small" type="button" data-action="open-calendar">${escapeHtml(t('updateCalendar'))}</button></div>` : '';
  const list = state.items.length ? `<div class="item-list">${upcoming.map(renderItemCard).join('')}</div>` : `<div class="empty-state"><div class="empty-illustration" aria-hidden="true">＋</div><h2>${escapeHtml(t('emptyTitle'))}</h2><p>${escapeHtml(t('emptyBody'))}</p><button class="primary-button" type="button" data-action="add-item">＋ ${escapeHtml(t('addFirst'))}</button></div>`;
  document.getElementById('main-view').innerHTML = `
    <section class="date-intro"><div><span class="date-intro-label">${escapeHtml(t('today'))}</span><strong class="date-intro-date">${escapeHtml(ethToday)}</strong><span class="date-intro-sub">${escapeHtml(gregToday)}</span></div><span class="date-intro-tag"><span></span>${escapeHtml(t('privateDevice'))}</span></section>
    <div class="stats-grid">${statCard('overdue', overdue, t('overdue'))}${statCard('week', week, t('thisWeek'))}${statCard('month', month, t('thisMonth'))}${statCard('safe', safe, t('safe'))}</div>
    ${sync}
    <div class="section-row"><h2>${escapeHtml(t('upcoming'))}</h2>${state.items.length > 5 ? `<button type="button" class="text-button" data-nav="items">${escapeHtml(t('showAll'))} →</button>` : ''}</div>
    ${list}
    <button type="button" class="fab" data-action="add-item" aria-label="${escapeHtml(t('add'))}">＋</button>`;
}

function filterMatches(item, filter) {
  const days = getItemDays(item);
  if (filter === 'overdue') return days < 0;
  if (filter === 'week') return days >= 0 && days <= 7;
  if (filter === 'month') return days > 7 && days <= 30;
  if (filter === 'safe') return days > 30;
  return true;
}

function renderItems() {
  const filters = [
    ['all', t('all')], ['overdue', t('filterOverdue')], ['week', t('filterWeek')], ['month', t('filterMonth')], ['safe', t('filterSafe')]
  ];
  const matches = sortedItems().filter((item) => filterMatches(item, state.filter) && `${item.name} ${categoryLabel(item.category)} ${item.note || ''}`.toLowerCase().includes(state.query.toLowerCase()));
  const list = matches.length ? `<div class="item-list">${matches.map(renderItemCard).join('')}</div>` : `<div class="empty-state"><div class="empty-illustration">⌕</div><h2>${escapeHtml(state.query ? (state.settings.language === 'en' ? 'No matching items' : 'የሚዛመድ ነገር አልተገኘም') : t('emptyTitle'))}</h2><p>${escapeHtml(state.query ? (state.settings.language === 'en' ? 'Try another search or filter.' : 'ሌላ ፍለጋ ወይም ማጣሪያ ይሞክሩ።') : t('emptyBody'))}</p>${!state.items.length ? `<button class="primary-button" type="button" data-action="add-item">＋ ${escapeHtml(t('add'))}</button>` : ''}</div>`;
  document.getElementById('main-view').innerHTML = `
    <div class="page-heading"><div><h1>${escapeHtml(t('allItems'))}</h1><p>${state.items.length} ${state.settings.language === 'en' ? 'tracked items' : 'የተመዘገቡ ነገሮች'}</p></div><button class="primary-button" type="button" data-action="add-item">＋ ${escapeHtml(t('add'))}</button></div>
    <input class="search-field" id="item-search" type="search" value="${escapeHtml(state.query)}" placeholder="${escapeHtml(t('search'))}" aria-label="${escapeHtml(t('search'))}">
    <div class="filter-row">${filters.map(([key, label]) => `<button class="filter-chip ${state.filter === key ? 'selected' : ''}" type="button" data-filter="${key}">${escapeHtml(label)}</button>`).join('')}</div>
    ${list}`;
}

function renderReminderCard(item) {
  const meta = categoryMeta(item.category);
  const date = dateForUser(item.expiryISO);
  const reminderText = reminderScheduleText(item);
  return `<button class="item-card reminder-card" type="button" data-open-item="${escapeHtml(item.id)}">
    <span class="item-icon" aria-hidden="true">${meta.icon}</span>
    <span class="item-main"><span class="item-title">${escapeHtml(item.name)}</span><span class="item-category">${escapeHtml(categoryLabel(item.category))}</span><span class="reminder-card-schedule">${escapeHtml(t('reminderWhen'))}: ${escapeHtml(reminderText)}</span></span>
    <span class="item-meta"><span class="item-status ${getStatusClass(item)}">${escapeHtml(getStatusText(item))}</span><span class="item-date">${escapeHtml(date.main)}</span></span>
    <span class="item-chevron" aria-hidden="true">›</span>
  </button>`;
}

function renderAlerts() {
  const items = sortedItems();
  const configuredCount = items.filter((item) => getItemReminderDays(item).length > 0).length;
  const list = items.length ? `<div class="item-list">${items.map(renderReminderCard).join('')}</div>` : `<div class="empty-state"><div class="empty-illustration">✓</div><h2>${escapeHtml(t('noAlerts'))}</h2><p>${escapeHtml(t('alertsBody'))}</p><button class="primary-button" type="button" data-action="add-item">＋ ${escapeHtml(t('add'))}</button></div>`;
  document.getElementById('main-view').innerHTML = `
    <div class="page-heading"><div><h1>${escapeHtml(t('reminders'))}</h1><p>${items.length} ${state.settings.language === 'en' ? 'saved items' : 'የተቀመጡ ንብረቶች'} · ${configuredCount} ${escapeHtml(t('itemsWithAlarms'))}</p></div>${isNativeApp() ? `<button class="primary-button" type="button" data-action="open-calendar">▦ ${escapeHtml(t('calendarTitle'))}</button>` : ''}</div>
    ${list}
    <div class="section-row"><h2>${escapeHtml(t('reminderTitle'))}</h2></div>
    <div class="settings-card"><p>${escapeHtml(t('reminderBody'))}</p>${isNativeApp() ? `<button class="secondary-button full" type="button" data-action="open-calendar">▦ ${escapeHtml(t('calendarTitle'))}</button>` : ''}</div>`;
}

function renderInstallHelp() {
  document.getElementById('main-view').innerHTML = `<div class="page-heading"><div><h1>${escapeHtml(t('installHelpTitle'))}</h1><p>${escapeHtml(t('installHelpIntro'))}</p></div><button class="ghost-button small" type="button" data-action="back">← ${escapeHtml(t('back'))}</button></div><div class="install-help-grid"><section class="settings-card"><h2>${escapeHtml(t('androidInstallTitle'))}</h2><ol class="install-steps"><li>${escapeHtml(t('androidInstallOne'))}</li><li>${escapeHtml(t('androidInstallTwo'))}</li><li>${escapeHtml(t('androidInstallThree'))}</li></ol></section><section class="settings-card"><h2>${escapeHtml(t('iphoneInstallTitle'))}</h2><ol class="install-steps"><li>${escapeHtml(t('iphoneInstallOne'))}</li><li>${escapeHtml(t('iphoneInstallTwo'))}</li><li>${escapeHtml(t('iphoneInstallThree'))}</li></ol></section></div><p class="field-hint install-help-note">${escapeHtml(t('installHelpNote'))}</p><button class="primary-button full" type="button" data-action="back">${escapeHtml(t('back'))}</button>`;
}

function renderNativeNotificationsCard() {
  const bridge = window.AstawashNativeNotifications;
  const isNative = Boolean(bridge && typeof bridge.isNative === 'function' && bridge.isNative());
  const status = state.nativeNotificationStatus || {};
  if (!isNative) {
    return `<section class="settings-card"><h2>${escapeHtml(t('nativeNotificationsTitle'))}</h2><p>${escapeHtml(t('nativeNotificationsBodyWeb'))}</p></section>`;
  }
  let statusText = t('nativeNotificationsPrompt');
  if (status.permission === 'granted' && status.enabled) statusText = t('nativeNotificationsGranted');
  else if (status.permission === 'denied' || (status.enabled === false && status.checked)) statusText = t('nativeNotificationsDenied');
  const buttonLabel = status.permission === 'granted' && status.enabled ? t('nativeNotificationsUpdate') : t('nativeNotificationsEnable');
  const countText = status.permission === 'granted' && status.enabled && Number.isFinite(status.scheduled)
    ? `<p class="field-hint">${escapeHtml(t('nativeNotificationsCount', { count: status.scheduled }))}</p>` : '';
  const limitText = status.omitted > 0 ? `<p class="field-hint">${escapeHtml(t('nativeNotificationsLimit', { count: status.omitted }))}</p>` : '';
  const approximateText = status.platform === 'android' ? `<p class="field-hint">${escapeHtml(t('nativeNotificationsApproximate'))}</p>` : '';
  const errorText = status.error ? `<p class="field-hint">${escapeHtml(status.error)}</p>` : '';
  return `<section class="settings-card"><h2>${escapeHtml(t('nativeNotificationsTitle'))}</h2><p>${escapeHtml(t('nativeNotificationsBodyNative'))}</p><div class="setting-line"><div class="setting-copy"><strong>${escapeHtml(statusText)}</strong><span>${escapeHtml(status.platform === 'ios' ? 'iOS' : 'Android')}</span></div></div>${countText}${limitText}${approximateText}${errorText}<button class="primary-button full" type="button" data-action="native-notifications-enable">${escapeHtml(buttonLabel)}</button></section>`;
}

function renderSettings() {
  const lang = state.settings.language;
  const reminders = state.settings.reminders || DEFAULT_SETTINGS.reminders;
  const badgeAvailable = typeof navigator.setAppBadge === 'function';
  const installButton = state.pendingInstallPrompt ? `<button class="secondary-button" type="button" data-action="install">${escapeHtml(t('install'))}</button>` : '';
  document.getElementById('main-view').innerHTML = `
    <div class="page-heading"><div><h1>${escapeHtml(t('settingsTitle'))}</h1><p>${state.settings.language === 'en' ? 'Control your app preferences and local data.' : 'የመተግበሪያውን ቅንብሮች እና የስልክዎን ውሂብ ያስተዳድሩ።'}</p></div></div>
    <div class="settings-stack">
      ${renderNativeNotificationsCard()}
      <section class="settings-card"><h2>${escapeHtml(t('language'))}</h2><div class="setting-line"><div class="setting-copy"><strong>${lang === 'en' ? 'App language' : 'የመተግበሪያ ቋንቋ'}</strong><span>${lang === 'en' ? 'Choose Amharic or English.' : 'አማርኛ ወይም English ይምረጡ።'}</span></div><select class="inline-select" id="setting-language"><option value="am" ${lang === 'am' ? 'selected' : ''}>አማርኛ</option><option value="en" ${lang === 'en' ? 'selected' : ''}>English</option></select></div>
      <div class="setting-line"><div class="setting-copy"><strong>${escapeHtml(t('defaultCalendar'))}</strong><span>${lang === 'en' ? 'Used to display expiry dates.' : 'የማለቂያ ቀኖችን ለማሳየት የሚጠቀምበት።'}</span></div><select class="inline-select" id="setting-calendar"><option value="ethiopian" ${state.settings.calendar === 'ethiopian' ? 'selected' : ''}>${escapeHtml(t('ethiopian'))}</option><option value="gregorian" ${state.settings.calendar === 'gregorian' ? 'selected' : ''}>${escapeHtml(t('gregorian'))}</option></select></div>
      <div class="setting-line"><div class="setting-copy"><strong>${escapeHtml(t('darkMode'))}</strong><span>${lang === 'en' ? 'Use a darker colour scheme.' : 'ጨለማ ገጽታ ይጠቀሙ።'}</span></div><label class="switch"><input type="checkbox" id="setting-dark" ${state.settings.theme === 'dark' ? 'checked' : ''}><span></span></label></div></section>
      <section class="settings-card"><h2>${escapeHtml(t('defaultReminders'))}</h2><p>${lang === 'en' ? 'These are preselected when you add a new item. You can change the schedule for every item.' : 'አዲስ ንብረት ሲጨምሩ በቅድሚያ የሚመረጡ ናቸው። ለእያንዳንዱ ንብረት ለየት ያለ ጊዜ መምረጥ ይችላሉ።'}</p><div class="reminder-options">${REMINDER_CHOICES.map((days) => `<label class="reminder-choice"><input type="checkbox" data-setting-reminder="${days}" ${reminders.includes(days) ? 'checked' : ''}><span>${days} ${escapeHtml(t('before'))}</span></label>`).join('')}</div></section>
      <section class="settings-card"><h2>${escapeHtml(t('backupTitle'))}</h2><p>${escapeHtml(t('backupBody'))}</p><div class="settings-actions"><button class="secondary-button" type="button" data-action="backup-export">↓ ${escapeHtml(t('exportBackup'))}</button><button class="ghost-button" type="button" data-action="backup-import">↑ ${escapeHtml(t('importBackup'))}</button></div></section>
      <section class="settings-card"><h2>${escapeHtml(t('enableBadge'))}</h2><p>${escapeHtml(t('badgeBody'))}</p><div class="setting-line"><div class="setting-copy"><strong>${lang === 'en' ? 'Browser support' : 'የብራውዘር ድጋፍ'}</strong><span>${escapeHtml(badgeAvailable ? (lang === 'en' ? 'Badge API is available; icon display still depends on installation and device support.' : 'የባጅ መሳሪያው ይገኛል፤ በአዶ ላይ መታየቱ በመጫኛና በስልኩ ድጋፍ ይወሰናል።') : t('calendarNoSupport'))}</span></div></div></section>
      <section class="settings-card"><h2>${escapeHtml(t('install'))}</h2><p>${lang === 'en' ? 'Install Astawash from your browser menu to open it like an app. It can then work offline after the first visit.' : 'አስታዋሽን እንደ መተግበሪያ ለመጠቀም ከብራውዘርዎ ምናሌ ይጫኑት። ከመጀመሪያው ጉብኝት በኋላ ያለ ኢንተርኔት ሊሰራ ይችላል።'}</p><div class="settings-actions">${installButton}<button class="ghost-button" type="button" data-action="install-help">${lang === 'en' ? 'How to install' : 'እንዴት እንደሚጫን'}</button></div></section>
      <div class="privacy-note"><span aria-hidden="true">▣</span><div><strong>${escapeHtml(t('privacyTitle'))}</strong><p>${escapeHtml(t('privacyBody'))} ${lang === 'en' ? 'No analytics or remote fonts are loaded.' : 'ምንም የተጠቃሚ ትንታኔ ወይም የርቀት ፎንት አይጠቀምም።'}</p></div></div>
    </div>`;
}

function makeDateFields(item = null) {
  const mode = item?.calendarType || state.settings.calendar || 'ethiopian';
  let eth = item?.ethiopianDate ? { ...item.ethiopianDate } : null;
  let greg = item?.expiryISO ? isoToParts(item.expiryISO) : null;
  if (!eth && greg) eth = gregorianToEthiopian(greg.year, greg.month, greg.day);
  if (!greg && !eth) {
    const today = localTodayParts();
    greg = today;
    eth = gregorianToEthiopian(today.year, today.month, today.day);
  }
  return { mode, eth, greg };
}

function renderAddForm() {
  const item = state.editingId ? state.items.find((entry) => entry.id === state.editingId) : null;
  const initial = makeDateFields(item);
  const categories = Object.entries(CATEGORY_META).map(([key, meta]) => `<label class="category-choice"><input type="radio" name="category" value="${key}" ${((item?.category || 'documents') === key) ? 'checked' : ''}><span>${meta.icon} ${escapeHtml(categoryLabel(key))}</span></label>`).join('');
  const reminderVals = item?.reminders || state.settings.reminders || DEFAULT_SETTINGS.reminders;
  const ethMonthOptions = ETH_MONTHS.map((month, index) => `<option value="${index + 1}" ${initial.eth.month === index + 1 ? 'selected' : ''}>${escapeHtml(month[state.settings.language === 'en' ? 'en' : 'am'])}</option>`).join('');
  const dayOptions = (max) => Array.from({ length: max }, (_, i) => `<option value="${i + 1}" ${initial.eth.day === i + 1 ? 'selected' : ''}>${i + 1}</option>`).join('');
  const photoPreview = safeImageData(state.formPhoto) ? `<div class="photo-preview"><img src="${escapeHtml(state.formPhoto)}" alt="${state.settings.language === 'en' ? 'Saved item photo' : 'የተቀመጠ ፎቶ'}"><button class="text-button" type="button" data-action="remove-photo">${escapeHtml(t('removePhoto'))}</button></div>` : '';
  document.getElementById('main-view').innerHTML = `
    <div class="page-heading"><div><h1>${escapeHtml(item ? t('editItem') : t('addItem'))}</h1><p>${state.settings.language === 'en' ? 'Stored only in this browser on this device.' : 'በዚህ ስልክ ብራውዘር ላይ ብቻ ይቀመጣል።'}</p></div><button class="ghost-button small" type="button" data-action="back">← ${escapeHtml(t('back'))}</button></div>
    <form id="item-form" class="form-card" novalidate>
      <div class="field"><label for="item-name">${escapeHtml(t('itemName'))}</label><input id="item-name" name="name" type="text" maxlength="100" required autocomplete="off" value="${escapeHtml(item?.name || '')}" placeholder="${state.settings.language === 'en' ? 'e.g. Passport, milk, medicine' : 'ለምሳሌ ፓስፖርት፣ ወተት፣ መድኃኒት'}"></div>
      <div class="field"><span class="field-label">${escapeHtml(t('category'))}</span><div class="category-grid">${categories}</div></div>
      <div class="field"><span class="field-label">${escapeHtml(t('expiryDate'))}</span>
        <div class="calendar-toggle"><button type="button" class="${initial.mode === 'ethiopian' ? 'selected' : ''}" data-calendar-mode="ethiopian">${escapeHtml(t('ethiopian'))}</button><button type="button" class="${initial.mode === 'gregorian' ? 'selected' : ''}" data-calendar-mode="gregorian">${escapeHtml(t('gregorian'))}</button></div>
        <div id="ethiopian-date-fields" class="eth-date-grid" ${initial.mode !== 'ethiopian' ? 'hidden' : ''}>
          <div class="field"><label for="eth-month">${escapeHtml(t('month'))}</label><select id="eth-month">${ethMonthOptions}</select></div>
          <div class="field"><label for="eth-day">${escapeHtml(t('day'))}</label><select id="eth-day">${dayOptions(ethiopianMonthLength(initial.eth.year, initial.eth.month))}</select></div>
          <div class="field"><label for="eth-year">${escapeHtml(t('year'))}</label><input id="eth-year" type="number" inputmode="numeric" min="1" max="9999" value="${initial.eth.year}"></div>
        </div>
        <div id="gregorian-date-field" class="field" ${initial.mode !== 'gregorian' ? 'hidden' : ''}><label for="gregorian-date">${escapeHtml(t('gregorian'))}</label><input id="gregorian-date" type="date" value="${initial.greg ? partsToISO(initial.greg) : ''}"></div>
        <input type="hidden" id="calendar-type" value="${initial.mode}">
        <div class="field-hint" id="date-preview">${escapeHtml(initial.mode === 'ethiopian' ? formatGregorian(partsToISO(ethiopianToGregorian(initial.eth.year, initial.eth.month, initial.eth.day)), 'en') : formatEthiopian(partsToISO(initial.greg), 'en'))}</div>
      </div>
      <div class="field"><span class="field-label">${escapeHtml(t('reminderWhen'))}</span><div class="reminder-options">${REMINDER_CHOICES.map((days) => `<label class="reminder-choice"><input type="checkbox" name="item-reminder" value="${days}" ${reminderVals.includes(days) ? 'checked' : ''}><span>${days} ${escapeHtml(t('before'))}</span></label>`).join('')}</div></div>
      <label class="check-row"><input type="checkbox" name="recurring" ${item?.recurring ? 'checked' : ''}><span>${escapeHtml(t('repeatYearly'))}<br><span class="field-hint">${state.settings.language === 'en' ? 'Astawash advances the date in the selected calendar when the old date has passed.' : 'የድሮው ቀን ካለፈ በተመረጠው ቀን መቁጠሪያ ቀጣይ ዓመት ያደርገዋል።'}</span></span></label>
      <div class="field"><label for="item-note">${escapeHtml(t('note'))} <span class="optional">(${escapeHtml(t('optional'))})</span></label><textarea id="item-note" name="note" maxlength="700" placeholder="${state.settings.language === 'en' ? 'Add a detail or reminder note…' : 'ተጨማሪ መረጃ ወይም ማስታወሻ ያስገቡ…'}">${escapeHtml(item?.note || '')}</textarea></div>
      <div class="field"><label for="item-photo">${escapeHtml(t('photo'))} <span class="optional">(${escapeHtml(t('optional'))})</span></label><div class="photo-input"><input id="item-photo" type="file" accept="image/*">${photoPreview}<p class="field-hint">${state.settings.language === 'en' ? 'The photo is resized and stored on this device.' : 'ፎቶው በመጠን ተቀንሶ በዚህ ስልክ ላይ ይቀመጣል።'}</p></div></div>
      <div class="form-actions"><div>${item ? `<button class="danger-button small" type="button" data-action="delete-item" data-id="${escapeHtml(item.id)}">${escapeHtml(t('delete'))}</button>` : ''}</div><div class="form-action-right"><button class="ghost-button" type="button" data-action="back">${escapeHtml(t('cancel'))}</button><button class="primary-button" type="submit">${escapeHtml(t('save'))}</button></div></div>
    </form>`;
  updateEthDayOptions();
}

function isNativeApp() {
  const bridge = window.AstawashNativeNotifications;
  return Boolean(bridge && typeof bridge.isNative === 'function' && bridge.isNative());
}

function renderDetail() {
  const item = state.items.find((entry) => entry.id === state.detailId);
  if (!item) { navigate('items'); return; }
  const meta = categoryMeta(item.category);
  const date = dateForUser(item.expiryISO);
  const photo = safeImageData(item.photo) ? `<img class="detail-photo" src="${escapeHtml(item.photo)}" alt="${escapeHtml(item.name)}">` : '';
  const notes = item.note ? escapeHtml(item.note).replace(/\n/g, '<br>') : escapeHtml(t('noNotes'));
  const reminderDays = getItemReminderDays(item);
  const reminders = reminderDays.length ? reminderDays.map((n) => `${n} ${escapeHtml(t('before'))}`).join(' · ') : escapeHtml(t('noReminderSet'));
  document.getElementById('main-view').innerHTML = `<div class="page-heading"><button class="ghost-button small" type="button" data-action="back">← ${escapeHtml(t('back'))}</button></div><section class="detail-card">${photo}<div class="detail-top"><div><h1>${escapeHtml(item.name)}</h1><div class="detail-category">${meta.icon} ${escapeHtml(categoryLabel(item.category))}</div></div><span class="item-status ${getStatusClass(item)}">${escapeHtml(getStatusText(item))}</span></div><div class="detail-date-box"><strong>${escapeHtml(date.main)}</strong><span>${escapeHtml(date.secondary)}</span></div><div class="detail-row"><span>${escapeHtml(t('expiryDate'))}</span><span>${escapeHtml(date.main)}</span></div><div class="detail-row"><span>${escapeHtml(t('reminderWhen'))}</span><span>${reminders}</span></div><div class="detail-row"><span>${escapeHtml(t('repeatYearly'))}</span><span>${item.recurring ? '✓' : '—'}</span></div><div class="detail-row"><span>${escapeHtml(t('note'))}</span><span>${notes}</span></div><div class="detail-actions"><button class="primary-button" type="button" data-action="edit-item" data-id="${escapeHtml(item.id)}">✎ ${escapeHtml(t('edit'))}</button>${isNativeApp() ? `<button class="secondary-button" type="button" data-action="open-calendar">▦ ${escapeHtml(t('calendarTitle'))}</button>` : ''}</div></section>`;
}

function calendarSnapshot(items) {
  return items.map((item) => ({
    id: item.id,
    name: item.name,
    expiryISO: item.expiryISO,
    recurring: Boolean(item.recurring),
    note: item.note || '',
    reminders: getItemReminderDays(item)
  }));
}

function calendarFingerprint(snapshot) {
  return JSON.stringify(snapshot.map(({ id, name, expiryISO, recurring, note, reminders }) => ({
    id, name, expiryISO, recurring: Boolean(recurring), note: note || '',
    reminders: [...(reminders || [])].sort((a, b) => b - a)
  })));
}

function beginCalendarFlow() {
  if (!isNativeApp()) { navigate('alerts'); return; }
  const future = sortedItems().filter((item) => getItemDays(item) >= 0);
  state.calendarStep = 1;
  state.calendarDelivery = '';
  state.calendarShareError = false;
  state.calendarSelectedIds = future.map((item) => item.id);
  navigate('calendar');
}

function renderCalendar() {
  const futureItems = sortedItems().filter((item) => getItemDays(item) >= 0);
  const selected = futureItems.filter((item) => state.calendarSelectedIds.includes(item.id));
  const steps = `<div class="wizard-progress"><span class="wizard-step ${state.calendarStep === 1 ? 'active' : state.calendarStep > 1 ? 'done' : ''}">${escapeHtml(t('chooseItems'))}</span><span class="wizard-step ${state.calendarStep === 2 ? 'active' : state.calendarStep > 2 ? 'done' : ''}">${escapeHtml(t('downloadStep'))}</span><span class="wizard-step ${state.calendarStep === 3 ? 'active' : ''}">${escapeHtml(t('finishStep'))}</span></div>`;
  let content = '';
  if (state.calendarStep === 1) {
    const itemRows = futureItems.map((item) => {
      const date = dateForUser(item.expiryISO);
      const reminders = getItemReminderDays(item);
      const scheduleClass = reminders.length ? '' : ' no-reminders';
      return `<label class="wizard-item"><input type="checkbox" data-calendar-item="${escapeHtml(item.id)}" ${state.calendarSelectedIds.includes(item.id) ? 'checked' : ''}><span class="item-icon">${categoryMeta(item.category).icon}</span><span class="wizard-item-copy"><strong>${escapeHtml(item.name)}</strong><span>${escapeHtml(date.main)} · ${escapeHtml(getStatusText(item))}</span><span class="wizard-item-schedule${scheduleClass}">${escapeHtml(t('reminderWhen'))}: ${escapeHtml(reminderScheduleText(item))}</span></span></label>`;
    }).join('');
    content = `<h2>${escapeHtml(t('chooseItems'))}</h2><p>${escapeHtml(t('calendarIntro'))}</p>${futureItems.length ? `<label class="check-row"><input type="checkbox" id="calendar-select-all" ${futureItems.every((item) => state.calendarSelectedIds.includes(item.id)) ? 'checked' : ''}><span>${escapeHtml(t('selectAll'))} (${futureItems.length})</span></label><div class="wizard-item-list">${itemRows}</div><p class="field-hint" style="margin-top:8px">${escapeHtml(t('calendarReminderScope'))}</p><p class="field-hint" style="margin-top:12px">${escapeHtml(t('calendarPrivacy'))}</p><button class="primary-button full" type="button" data-action="calendar-next" ${!selected.length ? 'disabled' : ''}>${escapeHtml(t('continue'))} →</button>` : `<div class="empty-state"><div class="empty-illustration">▦</div><h2>${escapeHtml(t('noFutureItems'))}</h2><p>${escapeHtml(t('noFutureHint'))}</p><button class="primary-button" type="button" data-action="add-item">＋ ${escapeHtml(t('add'))}</button></div>`}`;
  } else if (state.calendarStep === 2) {
    const counts = getCalendarAlarmCounts(selected);
    const scheduleRows = selected.map((item) => `<div class="calendar-schedule-row"><strong>${escapeHtml(item.name)}</strong><span>${escapeHtml(reminderScheduleText(item))}</span></div>`).join('');
    const noAlarmItems = selected.filter((item) => getItemUpcomingAlarmCount(item) === 0);
    const noAlarmNote = noAlarmItems.length ? `<div class="calendar-warning"><strong>${escapeHtml(t('calendarNoAlarms'))}</strong>${noAlarmItems.map((item) => {
      const hasSavedTimes = getItemReminderDays(item).length > 0;
      const reason = hasSavedTimes ? t('calendarReminderDatesPassed') : t('calendarNoReminderConfigured');
      return `<p><strong>${escapeHtml(item.name)}</strong> · ${escapeHtml(dateForUser(item.expiryISO).main)} — ${escapeHtml(reason)}</p>`;
    }).join('')}</div>` : '';
    const nativeShare = nativeShareBridge();
    const shareErrorNotice = state.calendarShareError ? `<div class="calendar-warning">${escapeHtml(t(nativeShare ? 'calendarShareErrorNative' : 'calendarShareErrorManual'))}</div>` : '';
    const actionHint = t(nativeShare ? 'calendarActionHintNative' : 'calendarActionHint');
    const downloadButton = nativeShare ? '' : `<button class="secondary-button" type="button" data-action="calendar-download" ${!selected.length ? 'disabled' : ''}>↓ ${escapeHtml(t('downloadFallback'))}</button>`;
    content = `<h2>${escapeHtml(t('downloadStep'))}</h2><p>${escapeHtml(t('readyFileBody'))}</p><div class="summary-grid"><div class="summary-tile"><strong>${selected.length}</strong><span>${escapeHtml(t('selectedItems'))}</span></div><div class="summary-tile"><strong>${counts.events}</strong><span>${escapeHtml(t('events'))}</span></div><div class="summary-tile"><strong>${counts.alarms}</strong><span>${escapeHtml(t('alarms'))}</span></div><div class="summary-tile"><strong>${counts.configuredItems}</strong><span>${escapeHtml(t('itemsWithAlarms'))}</span></div></div><div class="section-row"><h2>${escapeHtml(t('savedSchedules'))}</h2></div><div class="calendar-schedule-list">${scheduleRows}</div>${noAlarmNote}<p class="field-hint">${escapeHtml(t('calendarPrivacy'))}</p><p class="field-hint">${escapeHtml(actionHint)}</p>${shareErrorNotice}<div class="form-actions"><button class="ghost-button" type="button" data-action="calendar-back">← ${escapeHtml(t('back'))}</button><div class="form-action-right calendar-actions">${downloadButton}<button class="primary-button" type="button" data-action="calendar-open" ${!selected.length ? 'disabled' : ''}>▣ ${escapeHtml(t('sendToCalendar'))}</button></div></div>`;
  } else {
    const opened = state.calendarDelivery === 'opened';
    const shared = state.calendarDelivery === 'shared';
    const resultBody = opened ? t('calendarOpenedDoneBody') : shared ? t('calendarShareDoneBody') : t('calendarDownloadDoneBody');
    const instructions = opened
      ? `<div class="instruction-block"><div class="instruction"><span class="instruction-number">✓</span><p><strong>${escapeHtml(t('android'))}</strong><br>${escapeHtml(t('androidOpenInstruction'))}</p></div></div>`
      : `<div class="instruction-block"><div class="instruction"><span class="instruction-number">A</span><p><strong>${escapeHtml(t('android'))}</strong><br>${escapeHtml(shared ? t('androidShareInstruction') : t('androidInstruction'))}</p></div><div class="instruction"><span class="instruction-number">i</span><p><strong>${escapeHtml(t('iphone'))}</strong><br>${escapeHtml(shared ? t('iphoneShareInstruction') : t('iphoneInstruction'))}</p></div></div>`;
    content = `<div class="success-mark">✓</div><h2 style="text-align:center">${escapeHtml(t('readyFile'))}</h2><p style="text-align:center">${escapeHtml(resultBody)}</p>${instructions}<p class="field-hint" style="margin-top:14px">${escapeHtml(t('finishNote'))}</p><button class="primary-button full" type="button" data-action="home">${escapeHtml(t('homeAgain'))}</button>`;
  }
  document.getElementById('main-view').innerHTML = `<div class="page-heading"><div><h1>${escapeHtml(t('calendarTitle'))}</h1></div><button class="ghost-button small" type="button" data-action="back">← ${escapeHtml(t('back'))}</button></div><section class="wizard-card">${steps}${content}</section>`;
}

function isReminderTriggerUpcoming(expiryISO, offset, now = new Date()) {
  const triggerISO = addDaysISO(expiryISO, -Number(offset));
  const trigger = isoToParts(triggerISO);
  if (!trigger) return false;
  const todayJdn = gregorianToJdn(now.getFullYear(), now.getMonth() + 1, now.getDate());
  const triggerJdn = gregorianToJdn(trigger.year, trigger.month, trigger.day);
  const dayDifference = triggerJdn - todayJdn;
  if (dayDifference > 0) return true;
  if (dayDifference < 0) return false;
  // Calendar expiry events are set for 09:00 local time. If the reminder date
  // is today, include it only while that alarm time is still ahead.
  return now.getHours() < 9;
}

function getItemUpcomingAlarmCount(item) {
  const reminderDays = getItemReminderDays(item);
  return getItemOccurrences(item, 3).reduce((total, date) => total + reminderDays.filter((offset) => isReminderTriggerUpcoming(date, offset)).length, 0);
}

function getCalendarAlarmCounts(items) {
  let events = 0;
  let alarms = 0;
  let configuredItems = 0;
  for (const item of items) {
    const reminderDays = getItemReminderDays(item);
    if (reminderDays.length) configuredItems += 1;
    const occurrences = getItemOccurrences(item, 3);
    for (const date of occurrences) {
      events += 1;
      alarms += reminderDays.filter((offset) => isReminderTriggerUpcoming(date, offset)).length;
    }
  }
  return { events, alarms, configuredItems };
}

function addGregorianYears(iso, years) {
  const p = isoToParts(iso);
  if (!p) return '';
  const year = p.year + years;
  return partsToISO({ year, month: p.month, day: Math.min(p.day, gregorianMonthLength(year, p.month)) });
}

function getItemOccurrences(item, total = 3) {
  const values = [item.expiryISO];
  if (!item.recurring || total <= 1) return values;
  for (let index = 1; index < total; index += 1) {
    if (item.calendarType === 'ethiopian' && item.ethiopianDate) {
      const nextYear = item.ethiopianDate.year + index;
      const month = item.ethiopianDate.month;
      const day = Math.min(item.ethiopianDate.day, ethiopianMonthLength(nextYear, month));
      const greg = ethiopianToGregorian(nextYear, month, day);
      if (greg) values.push(partsToISO(greg));
    } else {
      values.push(addGregorianYears(item.expiryISO, index));
    }
  }
  return values.filter(Boolean);
}

function nativeNotificationId(key, usedIds = new Set()) {
  let hash = 2166136261;
  for (const char of String(key)) {
    hash ^= char.codePointAt(0);
    hash = Math.imul(hash, 16777619);
  }
  let id = (hash >>> 0) & 0x7fffffff;
  if (id === 0) id = 1;
  while (usedIds.has(id)) id = id >= 0x7fffffff ? 1 : id + 1;
  usedIds.add(id);
  return id;
}

function createNativeReminderPlan(items, language = 'en', now = new Date(), limit = 500) {
  const usedIds = new Set();
  const planned = [];
  for (const item of items || []) {
    const reminderDays = getItemReminderDays(item);
    if (!item?.id || !item?.expiryISO || !reminderDays.length) continue;
    for (const expiryISO of getItemOccurrences(item, 3)) {
      for (const offset of reminderDays) {
        const triggerISO = addDaysISO(expiryISO, -offset);
        const parts = isoToParts(triggerISO);
        if (!parts) continue;
        const at = new Date(parts.year, parts.month - 1, parts.day, 9, 0, 0, 0);
        if (!Number.isFinite(at.getTime()) || at <= now) continue;
        const daysLabel = language === 'en' ? `${offset} day${offset === 1 ? '' : 's'}` : `${offset} ቀን`;
        const body = language === 'en'
          ? `Expires in ${daysLabel}. Expiry date: ${expiryISO}.`
          : `ከ${daysLabel} በኋላ ያበቃል። የማለቂያ ቀን፦ ${expiryISO}`;
        const id = nativeNotificationId(`${item.id}|${expiryISO}|${offset}`, usedIds);
        planned.push({
          id,
          title: String(item.name || (language === 'en' ? 'Expiry reminder' : 'የማለቂያ ማስታወሻ')).slice(0, 80),
          body: body.slice(0, 240),
          schedule: { at },
          channelId: 'astawash-reminders',
          extra: { source: 'astawash', itemId: String(item.id), expiryISO, leadDays: offset }
        });
      }
    }
  }
  planned.sort((a, b) => a.schedule.at.getTime() - b.schedule.at.getTime() || a.id - b.id);
  const safeLimit = Math.max(0, Number.isFinite(Number(limit)) ? Math.floor(Number(limit)) : 500);
  return { notifications: planned.slice(0, safeLimit), omitted: Math.max(0, planned.length - safeLimit), total: planned.length };
}

function icsEscape(value) {
  return String(value ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/\r\n?/g, '\n')
    .replace(/\n/g, '\\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function foldICSLine(line) {
  const encoder = new TextEncoder();
  const chars = Array.from(line);
  const chunks = [];
  let current = '';
  let bytes = 0;
  for (const char of chars) {
    const size = encoder.encode(char).length;
    const limit = chunks.length === 0 ? 75 : 74;
    if (bytes + size > limit && current) {
      chunks.push(current);
      current = ' ' + char;
      bytes = 1 + size;
    } else {
      current += char;
      bytes += size;
    }
  }
  if (current) chunks.push(current);
  return chunks.join('\r\n');
}

function formatICSDateTime(iso, hour = 9, minute = 0) {
  const p = isoToParts(iso);
  if (!p) return '';
  return `${String(p.year).padStart(4, '0')}${String(p.month).padStart(2, '0')}${String(p.day).padStart(2, '0')}T${String(hour).padStart(2, '0')}${String(minute).padStart(2, '0')}00`;
}

function generateICS(items, sequence = 0) {
  const now = new Date();
  const stamp = `${now.getUTCFullYear()}${String(now.getUTCMonth() + 1).padStart(2, '0')}${String(now.getUTCDate()).padStart(2, '0')}T${String(now.getUTCHours()).padStart(2, '0')}${String(now.getUTCMinutes()).padStart(2, '0')}${String(now.getUTCSeconds()).padStart(2, '0')}Z`;
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'PRODID:-//Astawash//Expiry Tracker//EN', 'X-WR-CALNAME:Astawash expiry reminders', 'X-WR-CALDESC:Expiry reminders exported locally from Astawash'
  ];
  let eventCount = 0;
  for (const item of items) {
    const dates = getItemOccurrences(item, item.recurring ? 3 : 1);
    dates.forEach((date, occurrenceIndex) => {
      const validReminders = getItemReminderDays(item).filter((offset) => isReminderTriggerUpcoming(date, offset));
      const start = formatICSDateTime(date, 9, 0);
      const end = formatICSDateTime(date, 9, 15);
      const suffix = date.replaceAll('-', '');
      lines.push('BEGIN:VEVENT');
      lines.push(`UID:${icsEscape(`${item.id}-${suffix}-${occurrenceIndex}@astawash.local`)}`);
      lines.push(`DTSTAMP:${stamp}`);
      lines.push(`SEQUENCE:${Math.max(0, Number(sequence) || 0)}`);
      lines.push(`DTSTART:${start}`);
      lines.push(`DTEND:${end}`);
      lines.push(`SUMMARY:${icsEscape((state.settings.language === 'en' ? 'Expiry: ' : 'የማለቂያ ቀን፦ ') + item.name)}`);
      const noteParts = [
        state.settings.language === 'en' ? `Astawash expiry date: ${date}` : `የአስታዋሽ የማለቂያ ቀን፦ ${date}`,
        item.note ? item.note : '',
        item.recurring ? (state.settings.language === 'en' ? 'Yearly reminder generated by Astawash.' : 'በአስታዋሽ የተዘጋጀ ዓመታዊ ማስታወሻ።') : ''
      ].filter(Boolean);
      lines.push(`DESCRIPTION:${icsEscape(noteParts.join('\n'))}`);
      lines.push('STATUS:CONFIRMED');
      lines.push('TRANSP:TRANSPARENT');
      for (const offset of validReminders) {
        lines.push('BEGIN:VALARM');
        lines.push(`TRIGGER:-P${offset}D`);
        lines.push('ACTION:DISPLAY');
        lines.push(`DESCRIPTION:${icsEscape((state.settings.language === 'en' ? `Astawash: ${item.name} expires in ${offset} day${offset === 1 ? '' : 's'}` : `አስታዋሽ፦ ${item.name} በ${offset} ቀን ውስጥ ያበቃል`))}`);
        lines.push('END:VALARM');
      }
      lines.push('END:VEVENT');
      eventCount += 1;
    });
  }
  lines.push('END:VCALENDAR');
  return { content: lines.map(foldICSLine).join('\r\n') + '\r\n', eventCount };
}

function selectedCalendarItems() {
  return sortedItems().filter((item) => state.calendarSelectedIds.includes(item.id) && getItemDays(item) >= 0);
}

function createCalendarExportPayload(selected) {
  const sequence = Number(state.settings.calendarExport?.sequence || 0) + 1;
  const { content } = generateICS(selected, sequence);
  const filename = `astawash-reminders-${todayISO().replaceAll('-', '')}.ics`;
  const file = typeof File === 'function'
    ? new File([content], filename, { type: 'text/calendar', lastModified: Date.now() })
    : null;
  return { selected, sequence, content, filename, file };
}

function nativeShareBridge() {
  const bridge = window.AstawashNativeShare;
  if (!bridge || typeof bridge.isNative !== 'function' || !bridge.isNative() || typeof bridge.shareFile !== 'function') return null;
  return bridge;
}

function canShareCalendarFile(file) {
  // File sharing is not available in every browser. Check support for this
  // exact File (including its text/calendar MIME type) before opening the OS
  // share sheet. Unsupported browsers use the standard .ics download path.
  if (!file || typeof navigator === 'undefined') return false;
  if (typeof navigator.share !== 'function' || typeof navigator.canShare !== 'function') return false;
  try {
    return navigator.canShare({ files: [file] }) === true;
  } catch (error) {
    console.info('Calendar-file sharing is unavailable in this browser:', error);
    return false;
  }
}

function sendCalendarFileToDevice(payload) {
  return navigator.share({
    files: [payload.file],
    title: t('calendarTitle'),
    text: t('calendarShareHint')
  });
}

async function recordCalendarExport(selected, sequence, delivery) {
  const snapshot = calendarSnapshot(selected);
  state.settings.calendarExport = {
    createdAt: new Date().toISOString(), sequence, snapshot,
    fingerprint: calendarFingerprint(snapshot), delivery
  };
  await persistSettings();
}

async function showCalendarExportComplete(delivery) {
  state.calendarDelivery = delivery;
  state.calendarStep = 3;
  render();
}

async function downloadCalendarPayload(payload, toastKey = 'calendarDownloaded') {
  const blob = new Blob([payload.content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = payload.filename;
  anchor.type = 'text/calendar';
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 15000);
  await recordCalendarExport(payload.selected, payload.sequence, 'download');
  await showCalendarExportComplete('download');
  showToast(t(toastKey));
}

async function downloadCalendarFile() {
  const selected = selectedCalendarItems();
  if (!selected.length) { showToast(t('selectAtLeastOne')); return; }
  try {
    const payload = createCalendarExportPayload(selected);
    await downloadCalendarPayload(payload);
  } catch (error) {
    console.error('Astawash calendar download failed:', error);
    showToast(t('calendarShareUnavailable'));
  }
}

async function openCalendarFile() {
  const selected = selectedCalendarItems();
  if (!selected.length) { showToast(t('selectAtLeastOne')); return; }

  let payload;
  try {
    payload = createCalendarExportPayload(selected);
  } catch (error) {
    console.error('Astawash could not prepare the calendar file:', error);
    showToast(t('calendarShareUnavailable'));
    return;
  }

  // In the installed app, hand the .ics file straight to the calendar app.
  // On Android the native bridge opens it with ACTION_VIEW (text/calendar),
  // which opens the default calendar app directly or lists calendar apps that
  // can import it. If none can, the bridge falls back to the share panel.
  const nativeShare = nativeShareBridge();
  if (nativeShare) {
    try {
      const openCalendar = typeof nativeShare.openCalendarFile === 'function'
        ? nativeShare.openCalendarFile
        : nativeShare.shareFile;
      const result = await openCalendar({
        filename: payload.filename,
        content: payload.content,
        title: t('calendarTitle'),
        dialogTitle: t('sendToCalendar')
      });
      const opened = Boolean(result?.opened);
      try {
        await recordCalendarExport(payload.selected, payload.sequence, opened ? 'opened' : 'share');
      } catch (error) {
        console.warn('The calendar was opened, but its export status could not be saved:', error);
      }
      await showCalendarExportComplete(opened ? 'opened' : 'shared');
      showToast(t(opened ? 'calendarOpened' : 'calendarShareSent'));
      return;
    } catch (error) {
      if (error && error.name === 'AbortError') {
        showToast(t('calendarShareCancelled'));
        return;
      }
      console.warn('The native calendar-file share failed:', error);
      state.calendarShareError = true;
      render();
      showToast(t('calendarShareUnavailable'));
      return;
    }
  }

  // On browsers that explicitly support sharing this .ics File, open the
  // native share interface directly from the user's button press. The user
  // chooses Calendar if it is offered by the operating system.
  if (canShareCalendarFile(payload.file)) {
    try {
      await sendCalendarFileToDevice(payload);
      try {
        await recordCalendarExport(payload.selected, payload.sequence, 'share');
      } catch (error) {
        console.warn('The calendar was shared, but its export status could not be saved:', error);
      }
      await showCalendarExportComplete('shared');
      showToast(t('calendarShareSent'));
      return;
    } catch (error) {
      if (error && error.name === 'AbortError') {
        showToast(t('calendarShareCancelled'));
        return;
      }
      // Do not attempt a scripted download after a failed share promise: the
      // browser may have consumed the original user activation. Leave the
      // explicit download button visible so the user can start a new action.
      console.warn('The native calendar-file share failed:', error);
      state.calendarShareError = true;
      render();
      showToast(t('calendarShareUnavailable'));
      return;
    }
  }

  // Firefox and other browsers without .ics file sharing get the universal
  // iCalendar download. The user opens this file from Downloads/Files and
  // chooses Calendar or Import. This is intentionally not described as an
  // automatic app redirect: browsers do not expose a cross-browser API for it.
  try {
    await downloadCalendarPayload(payload, 'calendarDownloadFallbackNotice');
  } catch (error) {
    console.error('Astawash calendar fallback download failed:', error);
    showToast(t('calendarShareUnavailable'));
  }
}


function setRouteView() {
  document.querySelectorAll('.nav-item').forEach((button) => {
    button.classList.toggle('active', button.dataset.nav === state.route);
  });
  const nav = document.getElementById('bottom-nav');
  nav.hidden = state.route === 'add' || state.route === 'detail' || state.route === 'onboarding';
}

async function refreshNativeNotificationStatus() {
  const bridge = window.AstawashNativeNotifications;
  if (!bridge || typeof bridge.isNative !== 'function' || !bridge.isNative()) {
    state.nativeNotificationStatus = { supported: false, platform: 'web', permission: 'unsupported', enabled: false, granted: false, scheduled: 0, omitted: 0, error: '' };
    return state.nativeNotificationStatus;
  }
  try {
    const status = await bridge.checkPermissions();
    state.nativeNotificationStatus = { ...state.nativeNotificationStatus, ...status, checked: true, error: '' };
  } catch (error) {
    state.nativeNotificationStatus = { ...state.nativeNotificationStatus, supported: true, error: error?.message || 'Could not check notification permissions.' };
  }
  return state.nativeNotificationStatus;
}

async function rescheduleNativeReminders() {
  const bridge = window.AstawashNativeNotifications;
  if (!bridge || typeof bridge.isNative !== 'function' || !bridge.isNative()) return { supported: false, scheduled: 0, omitted: 0 };
  try {
    const status = await refreshNativeNotificationStatus();
    if (!status.granted) return { supported: true, granted: false, scheduled: 0, omitted: 0 };
    const limit = status.platform === 'ios' ? 60 : 500;
    const plan = createNativeReminderPlan(state.items, state.settings.language, new Date(), limit);
    const result = await bridge.sync(plan.notifications);
    const scheduled = Number.isFinite(result?.scheduled) ? result.scheduled : plan.notifications.length;
    const omitted = plan.omitted + (Number.isFinite(result?.omitted) ? result.omitted : Math.max(0, plan.notifications.length - scheduled));
    const warning = result?.warning || '';
    state.nativeNotificationStatus = { ...state.nativeNotificationStatus, supported: true, granted: true, scheduled, omitted, total: plan.total, error: warning };
    return { supported: true, granted: true, scheduled, omitted, total: plan.total, result, warning };
  } catch (error) {
    console.error('Astawash native reminder scheduling failed:', error);
    state.nativeNotificationStatus = { ...state.nativeNotificationStatus, error: error?.message || 'Could not schedule device reminders.' };
    return { supported: true, granted: false, scheduled: 0, omitted: 0, error };
  }
}

async function enableNativeRemindersForSavedItem(item) {
  const bridge = window.AstawashNativeNotifications;
  if (!bridge || typeof bridge.isNative !== 'function' || !bridge.isNative()) return null;
  const plan = createNativeReminderPlan([item], state.settings.language, new Date(), 500);
  if (!plan.total) {
    // Still refresh the full plan: an edit may have removed the last future alarm.
    return rescheduleNativeReminders();
  }
  try {
    let permission = await bridge.checkPermissions();
    if (!permission.granted) permission = await bridge.requestPermissions();
    state.nativeNotificationStatus = { ...state.nativeNotificationStatus, ...permission, checked: true };
    if (!permission.granted) {
      return { supported: true, granted: false, needsPermission: true, scheduled: 0, omitted: 0 };
    }
    return await rescheduleNativeReminders();
  } catch (error) {
    console.error('Could not enable Astawash reminders after saving an item:', error);
    state.nativeNotificationStatus = { ...state.nativeNotificationStatus, supported: true, error: error?.message || 'Could not schedule device reminders.' };
    return { supported: true, granted: false, scheduled: 0, omitted: 0, error };
  }
}

async function enableNativeReminders() {
  const bridge = window.AstawashNativeNotifications;
  if (!bridge || typeof bridge.isNative !== 'function' || !bridge.isNative()) {
    showToast(t('nativeNotificationsUnsupported'));
    return;
  }
  try {
    const permission = await bridge.requestPermissions();
    state.nativeNotificationStatus = { ...state.nativeNotificationStatus, ...permission, checked: true };
    if (!permission.granted) {
      showToast(t('nativeNotificationsDenied'));
      if (state.route === 'settings') renderSettings();
      return;
    }
    const result = await rescheduleNativeReminders();
    showToast(t('nativeNotificationsCount', { count: result.scheduled || 0 }));
    if (state.route === 'settings') renderSettings();
  } catch (error) {
    console.error('Astawash notification permission request failed:', error);
    showToast(error?.message || t('nativeNotificationsDenied'));
  }
}

// On first launch, ask for notification permission automatically. When the
// user taps Allow, initialize() schedules every saved reminder right away.
async function requestNotificationPermissionOnLaunch() {
  const bridge = window.AstawashNativeNotifications;
  if (!bridge || typeof bridge.isNative !== 'function' || !bridge.isNative()) return;
  const status = state.nativeNotificationStatus || {};
  if (status.granted) return;
  // Only prompt while the permission is still undecided. If the user already
  // denied it, the Settings button and item-save flow remain the way to retry.
  if (status.permission !== 'prompt') return;
  try {
    const permission = await bridge.requestPermissions();
    state.nativeNotificationStatus = { ...state.nativeNotificationStatus, ...permission, checked: true };
  } catch (error) {
    console.warn('Could not request notification permission on launch:', error);
  }
}

async function registerNativeNotificationActionListener() {
  const bridge = window.AstawashNativeNotifications;
  if (!bridge || typeof bridge.isNative !== 'function' || !bridge.isNative() || typeof bridge.addActionListener !== 'function') return;
  try {
    await bridge.addActionListener((action) => {
      const notification = action?.notification || action || {};
      const extra = notification.extra || notification.data || {};
      const item = state.items.find((entry) => entry.id === extra.itemId);
      if (item) { state.detailId = item.id; navigate('detail'); }
      else navigate('alerts');
    });
  } catch (error) {
    console.warn('Could not register the notification tap handler:', error);
  }
}

function render() {
  setRouteView();
  applyPreferences();
  renderAttentionBanner();
  updateBadges();
  switch (state.route) {
    case 'onboarding': renderOnboarding(); break;
    case 'home': renderHome(); break;
    case 'items': renderItems(); break;
    case 'alerts': renderAlerts(); break;
    case 'settings': renderSettings(); break;
    case 'install-help': renderInstallHelp(); break;
    case 'add': renderAddForm(); break;
    case 'detail': renderDetail(); break;
    case 'calendar': renderCalendar(); break;
    default: state.route = 'home'; renderHome();
  }
}

function navigate(route) {
  state.route = route;
  if (route === 'items') { state.filter = state.filter || 'all'; }
  render();
  const main = document.getElementById('main-view');
  if (main) main.focus({ preventScroll: true });
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function captureItemFormDraft() {
  const form = document.getElementById('item-form');
  if (!form) return null;
  return {
    name: form.elements.name?.value || '',
    category: form.querySelector('[name="category"]:checked')?.value || 'documents',
    mode: document.getElementById('calendar-type')?.value || 'ethiopian',
    ethMonth: document.getElementById('eth-month')?.value || '1',
    ethDay: document.getElementById('eth-day')?.value || '1',
    ethYear: document.getElementById('eth-year')?.value || '2019',
    gregorianDate: document.getElementById('gregorian-date')?.value || '',
    reminders: [...form.querySelectorAll('[name="item-reminder"]:checked')].map((input) => input.value),
    recurring: Boolean(form.elements.recurring?.checked),
    note: document.getElementById('item-note')?.value || '',
    photo: state.formPhoto || '',
    photoChanged: Boolean(state.formPhotoChanged)
  };
}

function restoreItemFormDraft(draft) {
  if (!draft) return;
  const form = document.getElementById('item-form');
  if (!form) return;
  form.elements.name.value = draft.name;
  form.querySelectorAll('[name="category"]').forEach((input) => { input.checked = input.value === draft.category; });
  document.getElementById('calendar-type').value = draft.mode;
  document.getElementById('eth-month').value = draft.ethMonth;
  document.getElementById('eth-year').value = draft.ethYear;
  updateEthDayOptions(draft.ethDay);
  document.getElementById('gregorian-date').value = draft.gregorianDate;
  document.getElementById('ethiopian-date-fields').hidden = draft.mode !== 'ethiopian';
  document.getElementById('gregorian-date-field').hidden = draft.mode !== 'gregorian';
  document.querySelectorAll('[data-calendar-mode]').forEach((button) => {
    button.classList.toggle('selected', button.dataset.calendarMode === draft.mode);
  });
  form.querySelectorAll('[name="item-reminder"]').forEach((input) => { input.checked = draft.reminders.includes(input.value); });
  form.elements.recurring.checked = draft.recurring;
  document.getElementById('item-note').value = draft.note;
  state.formPhoto = draft.photo;
  state.formPhotoChanged = draft.photoChanged;
  updateDatePreview();
}

function openAdd(itemId = null) {
  state.editingId = itemId;
  const item = itemId ? state.items.find((entry) => entry.id === itemId) : null;
  state.formPhoto = item?.photo || '';
  state.formPhotoChanged = false;
  state.route = 'add';
  render();
  setTimeout(() => document.getElementById('item-name')?.focus(), 30);
}

function updateEthDayOptions(preferredDay = null) {
  const monthSelect = document.getElementById('eth-month');
  const yearInput = document.getElementById('eth-year');
  const daySelect = document.getElementById('eth-day');
  if (!monthSelect || !yearInput || !daySelect) return;
  const month = Number(monthSelect.value);
  const year = Number(yearInput.value);
  const max = ethiopianMonthLength(year, month) || 30;
  const current = Math.min(Number(preferredDay ?? daySelect.value) || 1, max);
  daySelect.innerHTML = Array.from({ length: max }, (_, index) => `<option value="${index + 1}" ${current === index + 1 ? 'selected' : ''}>${index + 1}</option>`).join('');
  updateDatePreview();
}

function currentFormISO() {
  const mode = document.getElementById('calendar-type')?.value;
  if (mode === 'gregorian') {
    const value = document.getElementById('gregorian-date')?.value;
    return isoToParts(value) ? value : '';
  }
  const year = Number(document.getElementById('eth-year')?.value);
  const month = Number(document.getElementById('eth-month')?.value);
  const day = Number(document.getElementById('eth-day')?.value);
  const greg = ethiopianToGregorian(year, month, day);
  return greg ? partsToISO(greg) : '';
}

function updateDatePreview() {
  const preview = document.getElementById('date-preview');
  if (!preview) return;
  const iso = currentFormISO();
  if (!iso) {
    preview.textContent = state.settings.language === 'en' ? 'Enter a valid date.' : 'ትክክለኛ ቀን ያስገቡ።';
    return;
  }
  preview.textContent = state.settings.language === 'en'
    ? `${formatEthiopian(iso, 'en')} · ${formatGregorian(iso, 'en')}`
    : `${formatEthiopian(iso, 'am')} · ${formatGregorian(iso, 'en')}`;
}

function changeCalendarMode(mode) {
  const currentISO = currentFormISO();
  const typeInput = document.getElementById('calendar-type');
  const ethWrap = document.getElementById('ethiopian-date-fields');
  const gregWrap = document.getElementById('gregorian-date-field');
  if (!typeInput || !ethWrap || !gregWrap) return;
  typeInput.value = mode;
  ethWrap.hidden = mode !== 'ethiopian';
  gregWrap.hidden = mode !== 'gregorian';
  document.querySelectorAll('[data-calendar-mode]').forEach((button) => button.classList.toggle('selected', button.dataset.calendarMode === mode));
  if (currentISO) {
    const p = isoToParts(currentISO);
    if (mode === 'gregorian') {
      document.getElementById('gregorian-date').value = currentISO;
    } else {
      const e = gregorianToEthiopian(p.year, p.month, p.day);
      document.getElementById('eth-year').value = e.year;
      document.getElementById('eth-month').value = String(e.month);
      updateEthDayOptions();
      document.getElementById('eth-day').value = String(e.day);
    }
  }
  updateDatePreview();
}

async function resizeImage(file) {
  if (!file || !file.type.startsWith('image/')) throw new Error('Choose an image file.');
  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the image.'));
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(file);
  });
  const image = new Image();
  image.src = dataUrl;
  await new Promise((resolve, reject) => { image.onload = resolve; image.onerror = () => reject(new Error('Could not open the image.')); });
  const scale = Math.min(1, 1280 / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const context = canvas.getContext('2d');
  if (!context) return dataUrl;
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', .78);
}

async function submitItemForm(form) {
  const data = new FormData(form);
  const name = String(data.get('name') || '').trim();
  if (!name) { showToast(t('nameRequired')); document.getElementById('item-name')?.focus(); return; }
  const expiryISO = currentFormISO();
  const dateParts = isoToParts(expiryISO);
  if (!dateParts || daysUntil(expiryISO) < 0) { showToast(t('dateRequired')); return; }
  const calendarType = document.getElementById('calendar-type').value;
  const reminders = [...form.querySelectorAll('input[name="item-reminder"]:checked')].map((input) => Number(input.value)).sort((a, b) => b - a);
  const ethParts = calendarType === 'ethiopian' ? { year: Number(document.getElementById('eth-year').value), month: Number(document.getElementById('eth-month').value), day: Number(document.getElementById('eth-day').value) } : gregorianToEthiopian(dateParts.year, dateParts.month, dateParts.day);
  const existing = state.editingId ? state.items.find((item) => item.id === state.editingId) : null;
  const item = {
    id: existing?.id || (crypto.randomUUID ? crypto.randomUUID() : `item-${Date.now()}-${Math.random().toString(16).slice(2)}`),
    name,
    category: String(data.get('category') || 'other'),
    expiryISO,
    calendarType,
    ethiopianDate: ethParts,
    reminders,
    recurring: data.get('recurring') === 'on',
    note: String(data.get('note') || '').trim(),
    photo: safeImageData(state.formPhotoChanged ? state.formPhoto : (existing?.photo || '')),
    createdAt: existing?.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  try {
    await persistItem(item);
    const index = state.items.findIndex((entry) => entry.id === item.id);
    if (index >= 0) state.items[index] = item;
    else state.items.push(item);
    const nativeResult = reminders.length ? await enableNativeRemindersForSavedItem(item) : await rescheduleNativeReminders();
    state.detailId = null;
    state.filter = 'all';
    state.query = '';
    navigate('items');
    if (nativeResult?.granted && nativeResult.scheduled > 0) {
      showToast(t('nativeNotificationsCount', { count: nativeResult.scheduled }));
    } else if (nativeResult?.needsPermission) {
      showToast(t('nativeNotificationsSavedPermissionNeeded'));
    } else if (nativeResult?.error) {
      showToast(t('nativeNotificationsSavedPermissionNeeded'));
    } else {
      showToast(t('saved'));
    }
  } catch (error) {
    showToast(error.message || 'Could not save the item.');
  }
}

async function deleteItemById(id) {
  if (!id) return;
  if (!window.confirm(t('confirmDelete'))) return;
  await persistDelete(id);
  state.items = state.items.filter((item) => item.id !== id);
  void rescheduleNativeReminders();
  state.editingId = null;
  state.detailId = null;
  navigate('items');
  showToast(t('deleted'));
}

function makeBackup() {
  return {
    format: 'astawash-backup',
    version: 1,
    exportedAt: new Date().toISOString(),
    items: state.items,
    settings: { ...state.settings, calendarExport: null }
  };
}

async function downloadBackup() {
  const backup = makeBackup();
  const filename = `astawash-backup-${todayISO()}.json`;
  const content = JSON.stringify(backup, null, 2);
  const nativeShare = nativeShareBridge();
  if (nativeShare) {
    try {
      await nativeShare.shareFile({ filename, content, title: t('backupTitle'), dialogTitle: t('exportBackup') });
      showToast(t('backupDone'));
    } catch (error) {
      if (error && error.name === 'AbortError') return;
      console.warn('Astawash native backup share failed:', error);
      showToast(t('calendarShareUnavailable'));
    }
    return;
  }
  const blob = new Blob([content], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 12000);
  showToast(t('backupDone'));
}

async function restoreBackup(file) {
  if (!file) return;
  let parsed;
  try { parsed = JSON.parse(await file.text()); }
  catch (_) { showToast('Invalid backup file.'); return; }
  if (!parsed || !['astawash-backup', 'tebaki-backup'].includes(parsed.format) || parsed.version !== 1 || !Array.isArray(parsed.items)) {
    showToast('This is not a supported Astawash backup.'); return;
  }
  if (!window.confirm(t('confirmImport'))) return;
  const cleanItems = parsed.items.filter((item) => item && typeof item.id === 'string' && typeof item.name === 'string' && item.name.trim() && isoToParts(item.expiryISO)).map((item) => ({
    id: item.id.slice(0, 120),
    name: item.name.trim().slice(0, 100),
    category: Object.prototype.hasOwnProperty.call(CATEGORY_META, item.category) ? item.category : 'other',
    expiryISO: item.expiryISO,
    calendarType: item.calendarType === 'ethiopian' ? 'ethiopian' : 'gregorian',
    ethiopianDate: item.ethiopianDate && isValidEthiopian(Number(item.ethiopianDate.year), Number(item.ethiopianDate.month), Number(item.ethiopianDate.day)) ? { year: Number(item.ethiopianDate.year), month: Number(item.ethiopianDate.month), day: Number(item.ethiopianDate.day) } : gregorianToEthiopian(...Object.values(isoToParts(item.expiryISO))),
    reminders: Array.isArray(item.reminders) ? [...new Set(item.reminders.map(Number).filter((n) => REMINDER_CHOICES.includes(n)))].sort((a, b) => b - a) : [...(Array.isArray(parsed.settings?.reminders) ? parsed.settings.reminders.map(Number).filter((n) => REMINDER_CHOICES.includes(n)) : DEFAULT_SETTINGS.reminders)],
    recurring: Boolean(item.recurring),
    note: typeof item.note === 'string' ? item.note.slice(0, 700) : '',
    photo: safeImageData(item.photo),
    createdAt: typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString(),
    updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : new Date().toISOString()
  }));
  try {
    try {
      await idbRequest('items', 'readwrite', (store) => {
        store.clear();
        cleanItems.forEach((item) => store.put(item));
      });
    } catch (storageError) {
      try { localStorage.setItem('astawash-items', JSON.stringify(cleanItems)); }
      catch (_) { throw new Error('Could not restore the backup to this device.'); }
    }
    state.items = cleanItems;
    const importedSettings = parsed.settings || {};
    state.settings = {
      ...DEFAULT_SETTINGS,
      language: importedSettings.language === 'en' ? 'en' : 'am',
      theme: importedSettings.theme === 'dark' ? 'dark' : 'light',
      calendar: importedSettings.calendar === 'gregorian' ? 'gregorian' : 'ethiopian',
      reminders: Array.isArray(importedSettings.reminders) ? importedSettings.reminders.map(Number).filter((n) => REMINDER_CHOICES.includes(n)) : [...DEFAULT_SETTINGS.reminders],
      calendarExport: null,
      onboardingSeen: Boolean(importedSettings.onboardingSeen)
    };
    await persistSettings();
    applyPreferences();
    void rescheduleNativeReminders();
    navigate('home');
    showToast(t('backupRestored'));
  } catch (error) {
    showToast(error.message || 'Could not restore the backup.');
  }
}


async function installApp() {
  if (!state.pendingInstallPrompt) return;
  state.pendingInstallPrompt.prompt();
  await state.pendingInstallPrompt.userChoice;
  state.pendingInstallPrompt = null;
  render();
}


function handleAction(action, element) {
  switch (action) {
    case 'add-item': openAdd(); break;
    case 'onboarding-skip': completeOnboarding(); break;
    case 'onboarding-next':
      if (state.onboardingStep < 3) { state.onboardingStep += 1; render(); }
      else completeOnboarding();
      break;
    case 'onboarding-back': state.onboardingStep = Math.max(1, state.onboardingStep - 1); render(); break;
    case 'back':
      if (state.route === 'add') navigate(state.editingId ? 'detail' : 'items');
      else if (state.route === 'calendar') navigate('alerts');
      else if (state.route === 'install-help') navigate('settings');
      else navigate('home');
      break;
    case 'open-calendar': beginCalendarFlow(); break;
    case 'edit-item': {
      const id = element.dataset.id || state.detailId;
      openAdd(id); break;
    }
    case 'delete-item': deleteItemById(element.dataset.id); break;
    case 'remove-photo':
      state.formPhoto = '';
      state.formPhotoChanged = true;
      renderAddForm();
      break;
    case 'calendar-next':
      if (!state.calendarSelectedIds.length) { showToast(t('selectAtLeastOne')); return; }
      state.calendarStep = 2; render(); break;
    case 'calendar-back': state.calendarShareError = false; state.calendarStep = 1; render(); break;
    case 'calendar-open': openCalendarFile(); break;
    case 'calendar-download': downloadCalendarFile(); break;
    case 'home': navigate('home'); break;
    case 'backup-export': downloadBackup(); break;
    case 'backup-import': document.getElementById('backup-file-input').click(); break;
    case 'install': installApp(); break;
    case 'native-notifications-enable': enableNativeReminders(); break;
    case 'install-help': navigate('install-help'); break;
    default: break;
  }
}

function bindEvents() {
  document.addEventListener('click', (event) => {
    const navButton = event.target.closest('[data-nav]');
    if (navButton) { navigate(navButton.dataset.nav); return; }
    const filterButton = event.target.closest('[data-filter]');
    if (filterButton) {
      const filter = filterButton.dataset.filter;
      if (['all', 'overdue', 'week', 'month', 'safe'].includes(filter)) {
        state.filter = filter;
        if (state.route !== 'items') navigate('items'); else renderItems();
      }
      return;
    }
    const itemButton = event.target.closest('[data-open-item]');
    if (itemButton) { state.detailId = itemButton.dataset.openItem; navigate('detail'); return; }
    const modeButton = event.target.closest('[data-calendar-mode]');
    if (modeButton) { changeCalendarMode(modeButton.dataset.calendarMode); return; }
    const actionButton = event.target.closest('[data-action]');
    if (actionButton) { handleAction(actionButton.dataset.action, actionButton); return; }
  });

  document.getElementById('language-toggle').addEventListener('click', async () => {
    const draft = state.route === 'add' ? captureItemFormDraft() : null;
    state.settings.language = state.settings.language === 'en' ? 'am' : 'en';
    await persistSettings();
    void rescheduleNativeReminders();
    render();
    restoreItemFormDraft(draft);
  });
  document.getElementById('theme-toggle').addEventListener('click', async () => {
    state.settings.theme = state.settings.theme === 'dark' ? 'light' : 'dark';
    await persistSettings();
    applyPreferences();
  });
  document.getElementById('attention-open').addEventListener('click', () => navigate('alerts'));
  document.getElementById('attention-dismiss').addEventListener('click', () => { state.bannerDismissed = true; renderAttentionBanner(); });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) { renderAttentionBanner(); updateBadges(); void rescheduleNativeReminders(); }
  });
  window.addEventListener('pageshow', () => { renderAttentionBanner(); updateBadges(); void rescheduleNativeReminders(); });

  document.addEventListener('input', (event) => {
    if (event.target.id === 'item-search') {
      state.query = event.target.value;
      const start = event.target.selectionStart;
      renderItems();
      const search = document.getElementById('item-search');
      search.focus();
      search.setSelectionRange(start, start);
    }
    if (['eth-year', 'gregorian-date'].includes(event.target.id)) updateDatePreview();
  });
  document.addEventListener('change', async (event) => {
    if (event.target.id === 'eth-month' || event.target.id === 'eth-year') updateEthDayOptions();
    if (event.target.id === 'eth-day' || event.target.id === 'gregorian-date') updateDatePreview();
    if (event.target.id === 'item-photo') {
      const file = event.target.files?.[0];
      if (file) {
        const draft = captureItemFormDraft();
        try {
          state.formPhoto = await resizeImage(file);
          state.formPhotoChanged = true;
          renderAddForm();
          restoreItemFormDraft({ ...draft, photo: state.formPhoto, photoChanged: true });
        } catch (error) { showToast(error.message); }
      }
    }
    if (event.target.dataset.calendarItem) {
      const id = event.target.dataset.calendarItem;
      if (event.target.checked && !state.calendarSelectedIds.includes(id)) state.calendarSelectedIds.push(id);
      if (!event.target.checked) state.calendarSelectedIds = state.calendarSelectedIds.filter((value) => value !== id);
      renderCalendar();
    }
    if (event.target.id === 'calendar-select-all') {
      const ids = sortedItems().filter((item) => getItemDays(item) >= 0).map((item) => item.id);
      state.calendarSelectedIds = event.target.checked ? ids : [];
      renderCalendar();
    }
    if (event.target.id === 'setting-language') {
      state.settings.language = event.target.value; await persistSettings(); void rescheduleNativeReminders(); render();
    }
    if (event.target.id === 'setting-calendar') {
      state.settings.calendar = event.target.value; await persistSettings(); render();
    }
    if (event.target.id === 'setting-dark') {
      state.settings.theme = event.target.checked ? 'dark' : 'light'; await persistSettings(); render();
    }
    if (event.target.dataset.settingReminder) {
      const value = Number(event.target.dataset.settingReminder);
      const current = state.settings.reminders || [];
      state.settings.reminders = event.target.checked ? [...new Set([...current, value])] : current.filter((entry) => entry !== value);
      state.settings.reminders.sort((a, b) => b - a);
      await persistSettings();
    }
  });
  document.addEventListener('submit', (event) => {
    if (event.target.id === 'item-form') {
      event.preventDefault();
      submitItemForm(event.target);
    }
  });
  document.getElementById('backup-file-input').addEventListener('change', (event) => {
    const file = event.target.files?.[0];
    restoreBackup(file);
    event.target.value = '';
  });
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    state.pendingInstallPrompt = event;
    if (state.route === 'settings') renderSettings();
  });
  window.addEventListener('appinstalled', () => showToast(state.settings.language === 'en' ? 'Astawash was installed.' : 'አስታዋሽ ተጭኗል።'));
}

async function registerServiceWorker() {
  const nativeBridge = window.AstawashNativeNotifications;
  if (nativeBridge && typeof nativeBridge.isNative === 'function' && nativeBridge.isNative()) return;
  if (!('serviceWorker' in navigator)) return;
  try {
    state.swRegistration = await navigator.serviceWorker.register('./sw.js', { scope: './' });
  } catch (error) {
    console.warn('Service worker registration failed:', error);
  }
}

function rollRecurringItemsForward() {
  const today = todayISO();
  const updated = [];
  for (const item of state.items) {
    if (!item.recurring || item.expiryISO >= today) continue;
    let nextISO = item.expiryISO;
    let nextEth = item.ethiopianDate ? { ...item.ethiopianDate } : null;
    let guard = 0;
    while (nextISO < today && guard < 10) {
      guard += 1;
      if (item.calendarType === 'ethiopian' && nextEth) {
        nextEth.year += 1;
        nextEth.day = Math.min(nextEth.day, ethiopianMonthLength(nextEth.year, nextEth.month));
        const greg = ethiopianToGregorian(nextEth.year, nextEth.month, nextEth.day);
        if (!greg) break;
        nextISO = partsToISO(greg);
      } else {
        nextISO = addGregorianYears(nextISO, 1);
      }
    }
    if (nextISO > item.expiryISO) {
      const nextParts = isoToParts(nextISO);
      const changed = { ...item, expiryISO: nextISO, ethiopianDate: nextEth || (nextParts ? gregorianToEthiopian(nextParts.year, nextParts.month, nextParts.day) : null), updatedAt: new Date().toISOString() };
      updated.push(changed);
    }
  }
  return updated;
}

async function initialize() {
  bindEvents();
  await loadLocalData();
  if (!state.settings.onboardingSeen) { state.route = 'onboarding'; state.onboardingStep = 1; }
  const rollover = rollRecurringItemsForward();
  for (const item of rollover) {
    const index = state.items.findIndex((entry) => entry.id === item.id);
    if (index >= 0) state.items[index] = item;
    await persistItem(item);
  }
  if (rollover.length) state.settings.calendarExport = state.settings.calendarExport;
  await registerServiceWorker();
  await refreshNativeNotificationStatus();
  await registerNativeNotificationActionListener();
  await requestNotificationPermissionOnLaunch();
  if (state.nativeNotificationStatus.granted) await rescheduleNativeReminders();
  render();
}

initialize().catch((error) => {
  console.error('Astawash initialization error:', error);
  document.getElementById('main-view').innerHTML = `<div class="empty-state"><h2>Could not start Astawash</h2><p>${escapeHtml(error.message || 'The local app could not be initialized.')}</p><button class="primary-button" type="button" onclick="location.reload()">Reload</button></div>`;
});
