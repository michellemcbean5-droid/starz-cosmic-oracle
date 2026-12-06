import React, { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import mobileAds from 'react-native-google-mobile-ads';
import { RootNavigator } from './navigation';
import { useAuth } from './hooks/useAuth';
import { useDailyReset } from './hooks/useDailyReset';
import { ErrorBoundary } from './components';

export default function App() {
  useAuth();
  useDailyReset();

  useEffect(() => {
    try {
      mobileAds()
        .initialize()
        .catch((error) => console.warn('AdMob initialization failed', error));
    } catch (error) {
      console.warn('AdMob initialization failed', error);
    }
  }, []);

  return (
    <ErrorBoundary>
      <StatusBar style="light" />
      <RootNavigator />
    </ErrorBoundary>
  );
}
