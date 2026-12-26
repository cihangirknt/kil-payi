import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';

export const DAILY_SPECIAL_NOTIF_ID = 1800;
export const DAILY_SPECIAL_NOTIF_TITLE = 'Kıl Payı • 18:00 Özel Siparişi!';
export const DAILY_SPECIAL_NOTIF_BODY =
  'Bu özel sipariş seni bekliyor! 18:00–19:00 arasında 2× Altın kazanmak için atölyeye gel.';

export type NotificationScheduleResult =
  | 'native_scheduled'
  | 'web_granted'
  | 'web_inapp_only'
  | 'denied';

export const NotificationService = {
  hasNativeLocalNotifications(): boolean {
    return Capacitor.isNativePlatform();
  },

  async scheduleDaily1800Notification(): Promise<NotificationScheduleResult> {
    if (Capacitor.isNativePlatform()) {
      try {
        const perm = await LocalNotifications.requestPermissions();
        if (perm.display === 'denied') {
          return 'denied';
        }
        await LocalNotifications.cancel({
          notifications: [{ id: DAILY_SPECIAL_NOTIF_ID }],
        });
        await LocalNotifications.schedule({
          notifications: [
            {
              id: DAILY_SPECIAL_NOTIF_ID,
              title: DAILY_SPECIAL_NOTIF_TITLE,
              body: DAILY_SPECIAL_NOTIF_BODY,
              schedule: {
                on: { hour: 18, minute: 0 },
                repeats: true,
                allowWhileIdle: true,
              },
            },
          ],
        });
        return 'native_scheduled';
      } catch {
        return 'web_inapp_only';
      }
    }

    if (typeof window !== 'undefined' && 'Notification' in window) {
      try {
        if (window.Notification.permission === 'granted') {
          return 'web_granted';
        }
        if (window.Notification.permission === 'denied') {
          return 'denied';
        }
        const res = await window.Notification.requestPermission();
        return res === 'granted' ? 'web_granted' : 'web_inapp_only';
      } catch {
        return 'web_inapp_only';
      }
    }

    return 'web_inapp_only';
  },

  async cancelDaily1800Notification(): Promise<void> {
    if (Capacitor.isNativePlatform()) {
      try {
        await LocalNotifications.cancel({
          notifications: [{ id: DAILY_SPECIAL_NOTIF_ID }],
        });
      } catch {
        // Safe ignore
      }
    }
  },

  triggerImmediateNotification(
    onInAppToast: (title: string, body: string) => void
  ): void {
    if (
      !Capacitor.isNativePlatform() &&
      typeof window !== 'undefined' &&
      'Notification' in window &&
      window.Notification.permission === 'granted'
    ) {
      try {
        new window.Notification(DAILY_SPECIAL_NOTIF_TITLE, {
          body: DAILY_SPECIAL_NOTIF_BODY,
        });
      } catch {
        // In-app toast always fires as guaranteed fallback
      }
    }
    onInAppToast(DAILY_SPECIAL_NOTIF_TITLE, DAILY_SPECIAL_NOTIF_BODY);
  },
};
