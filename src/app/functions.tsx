import React, { useCallback, useRef } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { FunctionWordsScreen } from '../screens/FunctionWordsScreen';
import { markQuestBonus } from '../db';
import { useContinueDay } from '../hooks/use-continue-day';

export default function FunctionsRoute() {
  const router = useRouter();
  const db = useSQLiteContext();
  const { quest, flow } = useLocalSearchParams<{ quest?: string; flow?: string }>();
  const isBonus = quest === '1';
  const continueDay = useContinueDay();
  // Turun bitişi kaydedilmeden sıradaki adım hesaplanırsa aynı tur yeniden açılırdı.
  const pending = useRef<Promise<void> | null>(null);
  const complete = useCallback(() => {
    pending.current = markQuestBonus(db);
  }, [db]);

  const close = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, [router]);

  const openLearned = useCallback(() => {
    router.push({ pathname: '/deck', params: { tab: 'functions' } });
  }, [router]);

  return (
    <FunctionWordsScreen
      onClose={close}
      onOpenLearned={openLearned}
      onRoundComplete={isBonus ? complete : undefined}
      onContinue={flow === '1' ? () => void continueDay(pending.current) : undefined}
    />
  );
}
