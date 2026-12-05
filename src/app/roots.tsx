import React, { useCallback } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useAppSettings } from '../context/settings';
import { RootFamilyScreen } from '../screens/RootFamilyScreen';
import { markQuestBonus, markQuestExtra } from '../db';

export default function RootsRoute() {
  const router = useRouter();
  const db = useSQLiteContext();
  const { settings } = useAppSettings();
  const { quest } = useLocalSearchParams<{ quest?: string }>();
  const isBonus = quest === '1';
  // Üç günlük döngünün kök ailesi görevi: yalnızca destedeki kelimeler
  const isExtra = quest === 'extra';
  const complete = useCallback(() => {
    void (isExtra ? markQuestExtra(db) : markQuestBonus(db));
  }, [db, isExtra]);

  const close = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, [router]);

  return (
    <RootFamilyScreen
      settings={settings}
      onClose={close}
      deckOnly={isExtra}
      onRoundComplete={isBonus || isExtra ? complete : undefined}
    />
  );
}
