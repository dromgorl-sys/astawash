/* Browser/PWA fallback. Native mobile builds replace this file with the Capacitor bridge bundle. */
(function attachAstawashWebNotificationFallback(global) {
  global.AstawashNativeNotifications = {
    isNative: () => false,
    getPlatform: () => 'web',
    checkPermissions: async () => ({ supported: false, platform: 'web', permission: 'unsupported', enabled: false, granted: false }),
    requestPermissions: async () => ({ supported: false, platform: 'web', permission: 'unsupported', enabled: false, granted: false }),
    sync: async () => ({ scheduled: 0, omitted: 0 }),
    addActionListener: async () => null
  };
  global.AstawashNativeShare = {
    isNative: () => false,
    shareFile: async () => { throw new Error('Native sharing is not available.'); },
    openCalendarFile: async () => { throw new Error('Native calendar opening is not available.'); }
  };
})(window);
