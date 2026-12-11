import React from 'react';
import { useRouter, type Href } from 'expo-router';
import { useAppSettings } from '../../context/settings';
import { PracticeScreen } from '../../screens/PracticeScreen';

export default function PracticeRoute() {
  const router = useRouter();
  const { settings } = useAppSettings();
  return (
    <PracticeScreen
      settings={settings}
      onOpen={(href) => {
        // Her açılış yeni bir tur olsun.
        router.push(`${href}?nonce=${Date.now()}` as Href);
      }}
    />
  );
}
