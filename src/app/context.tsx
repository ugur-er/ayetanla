import React, { useCallback } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppSettings } from '../context/settings';
import { useArabicScript } from '../arabic-script';
import { ContextScreen } from '../screens/ContextScreen';
import { markQuestBonus } from '../db';
import { useColors } from '../theme';

/** Bağlam turu: Bugün ekranındaki görevden ya da kısayoldan açılır. */
export default function ContextRoute() {
  const router = useRouter();
  const db = useSQLiteContext();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { settings } = useAppSettings();
  const { version: scriptVersion } = useArabicScript();
  const { quest, nonce } = useLocalSearchParams<{ quest?: string; nonce?: string }>();
  const isBonus = quest === '1';
  const complete = useCallback(() => {
    void markQuestBonus(db);
  }, [db]);
  const close = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, [router]);

  return (
    <View style={{ flex: 1, paddingTop: insets.top, paddingBottom: insets.bottom, backgroundColor: colors.bg }}>
      <ContextScreen
        key={`${nonce ?? 'route'}-${scriptVersion}`}
        settings={settings}
        onClose={close}
        onRoundComplete={isBonus ? complete : undefined}
      />
    </View>
  );
}
