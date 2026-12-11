import React from 'react';
import { useRouter, type Href } from 'expo-router';
import { useAppSettings } from '../../context/settings';
import { useArabicScript } from '../../arabic-script';
import { TodayScreen } from '../../screens/TodayScreen';
import { IntroScreen } from '../../screens/IntroScreen';

export default function TodayRoute() {
  const { settings, updateSettings } = useAppSettings();
  const { version: scriptVersion } = useArabicScript();
  const router = useRouter();

  if (!settings.introSeen) {
    return <IntroScreen onDone={() => void updateSettings({ introSeen: true })} />;
  }

  // Her açılış yeni bir tur olsun diye adrese tek kullanımlık bir anahtar eklenir.
  const navigate = (href: string) => {
    if (href === '/practice') {
      router.navigate('/practice' as Href);
      return;
    }
    const sep = href.includes('?') ? '&' : '?';
    router.push(`${href}${sep}nonce=${Date.now()}` as Href);
  };

  return (
    <TodayScreen
      key={scriptVersion}
      settings={settings}
      onNavigate={navigate}
      onOpenReading={(surah) =>
        router.push(
          surah
            ? { pathname: '/read', params: { focus: String(surah), nonce: String(Date.now()) } }
            : '/read',
        )
      }
    />
  );
}
