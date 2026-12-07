import * as Notifications from 'expo-notifications';
import { apiFetch } from './api';

export async function registerNativePushToken(): Promise<boolean> {
  const { status: existing } = await Notifications.getPermissionsAsync();
  let finalStatus = existing;
  if (existing !== 'granted') {
    const req = await Notifications.requestPermissionsAsync();
    finalStatus = req.status;
  }
  if (finalStatus !== 'granted') return false;

  const token = await Notifications.getExpoPushTokenAsync();
  await apiFetch('/api/v1/athlete/push-token', {
    method: 'POST',
    body: JSON.stringify({ expoPushToken: token.data }),
  });
  return true;
}
