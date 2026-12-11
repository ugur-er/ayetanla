import React, { useCallback } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useAppSettings } from '../context/settings';
import { useArabicScript } from '../arabic-script';
import { QuizScreen } from '../screens/QuizScreen';
import { markQuestExtra } from '../db';

export default function QuizRoute() {
  const db = useSQLiteContext();
  const { settings } = useAppSettings();
  const { version: scriptVersion } = useArabicScript();
  const { quest, nonce } = useLocalSearchParams<{ quest?: string; nonce?: string }>();
  const questMode = quest === '1';
  const router = useRouter();
  const close = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/practice');
  }, [router]);
  const complete = useCallback(() => {
    void markQuestExtra(db);
  }, [db]);

  // Quiz Pratik'ten ya da günün görevinden açılan bir yığın ekranıdır.
  return (
    <QuizScreen
      key={`${nonce ?? 'route'}-${scriptVersion}`}
      settings={settings}
      questMode={questMode}
      onRoundComplete={questMode ? complete : undefined}
      onClose={close}
    />
  );
}
