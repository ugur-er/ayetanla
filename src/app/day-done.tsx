import React from 'react';
import { useRouter } from 'expo-router';
import { useAppSettings } from '../context/settings';
import { DayDoneScreen } from '../screens/DayDoneScreen';

/** Günün adımları bitince açılan kutlama ekranı. */
export default function DayDoneRoute() {
  const router = useRouter();
  const { settings } = useAppSettings();
  return (
    <DayDoneScreen
      settings={settings}
      onHome={() => {
        // Gün tamam ekranı her zaman sekmelerin üstündedir; yeniden '/'
        // açmak ikinci bir sekme katmanı yığardı (Android geri tuşu bozulur).
        if (router.canGoBack()) router.back();
        else router.replace('/');
      }}
      onExtra={(kind) =>
        router.replace(
          kind === 'quiz'
            ? { pathname: '/quiz', params: { quest: '1', nonce: String(Date.now()) } }
            : { pathname: '/roots', params: { quest: 'extra' } },
        )
      }
    />
  );
}
