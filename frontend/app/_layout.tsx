import { Stack } from 'expo-router';
import { AuthProvider } from '../src/context/AuthContext';
import { StatusBar } from 'expo-status-bar';
import { I18nManager } from 'react-native';

I18nManager.allowRTL(true);
I18nManager.forceRTL(true);

export default function RootLayout() {
  return (
    <AuthProvider>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="add-service" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="chat/[id]" />
        <Stack.Screen name="subscription" />
        <Stack.Screen name="payment-success" />
        <Stack.Screen name="referral" />
        <Stack.Screen name="emergency" />
        <Stack.Screen name="gratitude" />
        <Stack.Screen name="points" />
        <Stack.Screen name="help-requests" />
      </Stack>
    </AuthProvider>
  );
}
