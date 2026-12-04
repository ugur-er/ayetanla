import React, { useCallback } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { FunctionWordsScreen } from '../screens/FunctionWordsScreen';
import { markQuestBonus } from '../db';

export default function FunctionsRoute() {
  const router = useRouter();
  const db = useSQLiteContext();
  const { quest } = useLocalSearchParams<{ quest?: string }>();
  const isBonus = quest === '1';
  const complete = useCallback(() => {
    void markQuestBonus(db);
  }, [db]);

  return (
    <FunctionWordsScreen
      onClose={() => router.back()}
      onRoundComplete={isBonus ? complete : undefined}
    />
  );
}
