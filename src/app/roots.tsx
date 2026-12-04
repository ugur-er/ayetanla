import React, { useCallback } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useAppSettings } from '../context/settings';
import { RootFamilyScreen } from '../screens/RootFamilyScreen';
import { markQuestBonus } from '../db';

export default function RootsRoute() {
  const router = useRouter();
  const db = useSQLiteContext();
  const { settings } = useAppSettings();
  const { quest } = useLocalSearchParams<{ quest?: string }>();
  const isBonus = quest === '1';
  const complete = useCallback(() => {
    void markQuestBonus(db);
  }, [db]);

  return (
    <RootFamilyScreen
      settings={settings}
      onClose={() => router.back()}
      onRoundComplete={isBonus ? complete : undefined}
    />
  );
}
