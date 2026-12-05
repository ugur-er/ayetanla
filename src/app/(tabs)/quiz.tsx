import React, { useCallback } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useAppSettings } from '../../context/settings';
import { QuizScreen } from '../../screens/QuizScreen';
import { markQuestExtra } from '../../db';

export default function QuizRoute() {
  const db = useSQLiteContext();
  const { settings } = useAppSettings();
  const { quest, nonce } = useLocalSearchParams<{ quest?: string; nonce?: string }>();
  const questMode = quest === '1';
  const complete = useCallback(() => {
    void markQuestExtra(db);
  }, [db]);

  // Quiz bir sekme: görevden her gelişte ekran yeniden kurulur.
  return (
    <QuizScreen
      key={nonce ?? 'tab'}
      settings={settings}
      questMode={questMode}
      onRoundComplete={questMode ? complete : undefined}
    />
  );
}
