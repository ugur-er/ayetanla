import React, { useCallback } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useAppSettings } from '../../context/settings';
import { ContextScreen } from '../../screens/ContextScreen';
import { markQuestBonus } from '../../db';

export default function ContextRoute() {
  const db = useSQLiteContext();
  const { settings } = useAppSettings();
  const { quest } = useLocalSearchParams<{ quest?: string }>();
  const isBonus = quest === '1';
  const complete = useCallback(() => {
    void markQuestBonus(db);
  }, [db]);

  return <ContextScreen settings={settings} onRoundComplete={isBonus ? complete : undefined} />;
}
