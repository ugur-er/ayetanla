import React, { useCallback } from 'react';
import { useRouter } from 'expo-router';
import { IntroScreen } from '../screens/IntroScreen';

/** Ayarlar'dan tanıtımı yeniden izleme. */
export default function IntroRoute() {
  const router = useRouter();
  const close = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, [router]);
  return <IntroScreen onDone={close} />;
}
