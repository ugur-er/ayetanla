import React, { useCallback } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useAppSettings } from '../../context/settings';
import { useArabicScript } from '../../arabic-script';
import { ContextScreen } from '../../screens/ContextScreen';
import { markQuestBonus } from '../../db';

export default function ContextRoute() {
  const db = useSQLiteContext();
  const { settings } = useAppSettings();
  const { version: scriptVersion } = useArabicScript();
  const { quest, nonce } = useLocalSearchParams<{ quest?: string; nonce?: string }>();
  const isBonus = quest === '1';
  const complete = useCallback(() => {
    void markQuestBonus(db);
  }, [db]);

  // Bağlam bir sekme olduğu için ekran bellekte kalır. Görevden her gelişte
  // yeniden kurulsun ki önceki turun özeti/yarım turu pekiştirmeyi yutmasın.
  return (
    <ContextScreen
      key={`${nonce ?? 'tab'}-${scriptVersion}`}
      settings={settings}
      onRoundComplete={isBonus ? complete : undefined}
    />
  );
}
