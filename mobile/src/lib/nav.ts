import { router } from 'expo-router';

/** Go back, or home if the screen was opened directly (deep link or web refresh). */
export function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}
