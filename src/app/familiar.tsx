import React, { useCallback } from 'react';
import { useRouter } from 'expo-router';
import { useAppSettings } from '../context/settings';
import { FamiliarScreen } from '../screens/FamiliarScreen';

export default function FamiliarRoute() {
  const router = useRouter();
  const { settings } = useAppSettings();
  const close = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, [router]);
  return <FamiliarScreen settings={settings} onClose={close} />;
}
