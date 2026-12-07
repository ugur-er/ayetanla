import React from 'react';
import { useRouter } from 'expo-router';
import { useAppSettings } from '../../context/settings';
import { useArabicScript } from '../../arabic-script';
import { TodayScreen } from '../../screens/TodayScreen';
import { OnboardingScreen } from '../../screens/OnboardingScreen';
import type { BonusKind, QuestExtra } from '../../db';
import { IntroScreen } from '../../screens/IntroScreen';

export default function TodayRoute() {
  const { settings, updateSettings } = useAppSettings();
  const { version: scriptVersion } = useArabicScript();
  const router = useRouter();

  if (!settings.onboarded) {
    return <OnboardingScreen settings={settings} updateSettings={updateSettings} />;
  }
  if (!settings.introSeen) {
    return <IntroScreen onDone={() => void updateSettings({ introSeen: true })} />;
  }

  const startExtra = (kind: QuestExtra) => {
    if (kind === 'quiz')
      router.push({ pathname: '/quiz', params: { quest: '1', nonce: String(Date.now()) } });
    else router.push({ pathname: '/roots', params: { quest: 'extra' } });
  };

  const startBonus = (kind: BonusKind) => {
    if (kind === 'context')
      router.push({ pathname: '/context', params: { quest: '1', nonce: String(Date.now()) } });
    else if (kind === 'roots') router.push({ pathname: '/roots', params: { quest: '1' } });
    else router.push({ pathname: '/functions', params: { quest: '1' } });
  };

  return (
    <TodayScreen
      key={scriptVersion}
      settings={settings}
      onStartReview={() => router.push('/review')}
      onStartBonus={startBonus}
      onStartExtra={startExtra}
      onOpenReading={(surah) =>
        router.push(
          surah
            ? { pathname: '/read', params: { focus: String(surah), nonce: String(Date.now()) } }
            : '/read',
        )
      }
      onOpenCards={() => router.navigate('/cards')}
      onOpenFamiliar={() => router.push('/familiar')}
      onOpenContext={() =>
        router.push({ pathname: '/context', params: { quest: '0', nonce: String(Date.now()) } })
      }
      onOpenRoots={() => router.push({ pathname: '/roots', params: { quest: '0' } })}
      onOpenFunctions={() => router.push({ pathname: '/functions', params: { quest: '0' } })}
    />
  );
}
