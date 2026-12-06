import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { useAppSettings } from '../../context/settings';
import { useArabicScript } from '../../arabic-script';
import { ReadingScreen } from '../../screens/ReadingScreen';

export default function ReadRoute() {
  const { settings, updateSettings } = useAppSettings();
  const { version: scriptVersion } = useArabicScript();
  const { focus, nonce } = useLocalSearchParams<{ focus?: string; nonce?: string }>();
  const focusSurah = focus ? Number(focus) : null;

  return (
    <ReadingScreen
      key={scriptVersion}
      settings={settings}
      updateSettings={updateSettings}
      focusSurah={Number.isFinite(focusSurah) ? focusSurah : null}
      focusNonce={nonce ? Number(nonce) : 0}
    />
  );
}
