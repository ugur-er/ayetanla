import React, { useCallback, useRef } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useAppSettings } from '../context/settings';
import { RootFamilyScreen } from '../screens/RootFamilyScreen';
import { markQuestBonus, markQuestExtra } from '../db';
import { useContinueDay } from '../hooks/use-continue-day';

export default function RootsRoute() {
  const router = useRouter();
  const db = useSQLiteContext();
  const { settings } = useAppSettings();
  const { quest, flow } = useLocalSearchParams<{ quest?: string; flow?: string }>();
  const continueDay = useContinueDay();
  const pending = useRef<Promise<void> | null>(null);
  const isBonus = quest === '1';
  // Üç günlük döngünün kök ailesi görevi: yalnızca destedeki kelimeler
  const isExtra = quest === 'extra';
  const complete = useCallback(() => {
    pending.current = isExtra ? markQuestExtra(db) : markQuestBonus(db);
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
      onContinue={flow === '1' ? () => void continueDay(pending.current) : undefined}
    />
  );
}
