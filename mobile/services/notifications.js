import { palettes } from '../theme/tokens';
import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

const PUSH_TOKEN_KEY = 'greentrade_push_token';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

export async function registerForPushNotifications() {
  // Physical device required for push tokens
  const { status: existing } = await Notifications.getPermissionsAsync();
  let finalStatus = existing;

  if (existing !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') return null;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('plot-status', {
      name: 'Plot Status Updates',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: palettes.light.primary,
    });
  }

  try {
    const tokenData = await Notifications.getExpoPushTokenAsync();
    const token = tokenData.data;
    await AsyncStorage.setItem(PUSH_TOKEN_KEY, token);
    return token;
  } catch {
    return null; // simulators or missing projectId — non-fatal
  }
}

// Send the push token to the backend so admin review can trigger notifications
export async function syncPushToken(apiBaseUrl, authToken, pushToken) {
  if (!pushToken || !authToken) return;
  try {
    await fetch(`${apiBaseUrl}/api/users/push-token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
      body: JSON.stringify({ push_token: pushToken }),
    });
  } catch {
    // Non-fatal
  }
}

// Local notification — fires immediately on-device.
// Used as fallback and also when the farmer's own action triggers a status.
export async function notifyPlotStatusChange(plotRef, newStatus) {
  const messages = {
    verified: { title: '✅ Plot Verified!', body: `${plotRef} has been verified. You can now issue carbon credits.` },
    rejected: { title: '❌ Plot Rejected', body: `${plotRef} was rejected. Open My Plots for details.` },
    flagged:  { title: '⚠️ Plot Flagged for Review', body: `${plotRef} has been flagged and is awaiting admin review.` },
    pending:  { title: '📋 Submission Received', body: `${plotRef} is under review. We'll notify you when it's processed.` },
  };
  const msg = messages[newStatus];
  if (!msg) return;
  await Notifications.scheduleNotificationAsync({
    content: {
      title: msg.title,
      body: msg.body,
      data: { plotRef, status: newStatus },
    },
    trigger: null, // immediate
  });
}
