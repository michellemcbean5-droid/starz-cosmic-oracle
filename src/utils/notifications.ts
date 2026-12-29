import * as Notifications from 'expo-notifications';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

export async function requestNotificationPermissions(): Promise<boolean> {
  const { status } = await Notifications.requestPermissionsAsync();
  return status === 'granted';
}

export async function scheduleDailyHoroscope(hour: number = 8, minute: number = 0): Promise<string> {
  if (!Number.isInteger(hour) || hour < 0 || hour > 23) {
    throw new Error(`Invalid notification hour: ${hour} (expected 0-23)`);
  }
  if (!Number.isInteger(minute) || minute < 0 || minute > 59) {
    throw new Error(`Invalid notification minute: ${minute} (expected 0-59)`);
  }
  await Notifications.cancelAllScheduledNotificationsAsync();
  return await Notifications.scheduleNotificationAsync({
    content: {
      title: '✨ Your Daily Cosmic Guidance',
      body: "Your stars have aligned. Check today's horoscope and cosmic insights.",
      sound: 'default',
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.CALENDAR,
      hour,
      minute,
      repeats: true,
    },
  });
}

export async function scheduleMoonEvent(title: string, body: string, date: Date): Promise<string> {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
    throw new Error('Invalid date for moon event notification');
  }
  if (date.getTime() <= Date.now()) {
    throw new Error('Moon event notification date must be in the future');
  }
  return await Notifications.scheduleNotificationAsync({
    content: { title, body, sound: 'default' },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date,
    },
  });
}

export async function cancelAllNotifications(): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
}
