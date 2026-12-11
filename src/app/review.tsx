import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useI18n } from '../i18n';
import { fonts, makeStyles, radius, spacing, useColors } from '../theme';
import { buildSession, getDailyQuest, type StudyItem } from '../db';
import { useAppSettings } from '../context/settings';
import { Loading } from '../components/ui';
import { ReviewScreen } from '../screens/ReviewScreen';
import { useContinueDay } from '../hooks/use-continue-day';

export default function ReviewRoute() {
  const styles = useStyles();
  const colors = useColors();
  const db = useSQLiteContext();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useI18n();
  const { settings } = useAppSettings();
  const { flow } = useLocalSearchParams<{ flow?: string }>();
  const continueDay = useContinueDay();
  const onContinue = flow === '1' ? () => void continueDay() : undefined;
  const [items, setItems] = useState<StudyItem[] | null>(null);
  const [minRemaining, setMinRemaining] = useState(0);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    (async () => {
      // "Gün tamam" eşiğine kaç kelime kaldığını oturumdan önce hesapla.
      const quest = await getDailyQuest(db, settings);
      const session = await buildSession(db, settings);
      return { quest, session };
    })()
      .then(({ quest, session }) => {
        if (!alive) return;
        setMinRemaining(
          quest.minTarget > 0 ? Math.max(0, quest.minTarget - quest.reviewDone - quest.newDone) : 0,
        );
        setItems(session);
      })
      .catch((error) => {
        // Hata yutulursa ekran sonsuza dek "Hazırlanıyor" kalıyordu.
        console.error('Tekrar oturumu hazırlanamadı:', error);
        if (alive) setFailed(true);
      });
    return () => {
      alive = false;
    };
    // Ayarlar oturum açılırken bir kez okunur; oturum ortasında yeniden kurulmaz.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, attempt]);

  const close = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, [router]);

  if (failed) {
    return (
      <View style={[styles.emptyWrap, { paddingTop: insets.top + spacing.xxl }]}>
        <Text style={styles.emptyTitle}>{t('error_title')}</Text>
        <Text
          onPress={() => {
            setFailed(false);
            setAttempt((value) => value + 1);
          }}
          style={styles.backLink}
        >
          {t('retry')}
        </Text>
        <Text onPress={close} style={[styles.backLink, styles.secondaryLink]}>
          {t('back_home')}
        </Text>
      </View>
    );
  }

  if (!items) return <Loading label={t('loading_preparing')} />;

  if (items.length === 0) {
    return (
      <View style={[styles.emptyWrap, { paddingTop: insets.top + spacing.xxl }]}>
        <View style={styles.emptyIcon}>
          <Ionicons name="checkmark" size={26} color={colors.primary} />
        </View>
        <Text style={styles.emptyTitle}>{t('no_cards_title')}</Text>
        <Text style={styles.emptyBody}>{t('no_cards_body')}</Text>
        <Text onPress={onContinue ?? close} style={styles.backLink}>
          {onContinue ? t('day_continue') : t('back_home')}
        </Text>
      </View>
    );
  }

  return (
    <ReviewScreen
      items={items}
      settings={settings}
      minRemaining={minRemaining}
      onClose={close}
      onContinue={onContinue}
    />
  );
}

const useStyles = makeStyles((colors) =>
  StyleSheet.create({
    emptyWrap: {
      flex: 1,
      backgroundColor: colors.bg,
      alignItems: 'center',
      justifyContent: 'center',
      padding: spacing.xl,
    },
    emptyIcon: {
      width: 56,
      height: 56,
      borderRadius: 28,
      backgroundColor: colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.md,
    },
    emptyTitle: {
      fontSize: 20,
      fontFamily: fonts.display,
      color: colors.text,
    },
    emptyBody: {
      marginTop: spacing.sm,
      fontSize: 14,
      fontFamily: fonts.regular,
      lineHeight: 20,
      color: colors.textMuted,
      textAlign: 'center',
    },
    backLink: {
      marginTop: spacing.xl,
      fontSize: 14,
      fontFamily: fonts.bold,
      color: colors.primary,
      paddingVertical: 10,
      paddingHorizontal: spacing.xl,
      borderRadius: radius.md,
      backgroundColor: colors.primarySoft,
      overflow: 'hidden',
    },
    secondaryLink: {
      marginTop: spacing.sm,
      backgroundColor: 'transparent',
    },
  }),
);
