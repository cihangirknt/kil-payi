import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.kilpayi.game',
  appName: 'Kıl Payı',
  webDir: 'dist',
  backgroundColor: '#2A1D15',
  server: {
    androidScheme: 'https',
  },
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
  ios: {
    contentInset: 'never',
    backgroundColor: '#2A1D15',
  },
  plugins: {
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#2A1D15',
      overlaysWebView: true,
    },
    LocalNotifications: {
      smallIcon: 'ic_launcher',
      iconColor: '#C9953B',
    },
  },
};

export default config;
