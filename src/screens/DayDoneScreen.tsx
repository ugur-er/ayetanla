import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useI18n } from '../i18n';
import { fonts, makeStyles, radius, spacing } from '../theme';
import { Button } from '../components/ui';
import { getDailyQuest, getStats, type QuestExtra, type Settings } from '../db';

type Props = {
  settings: Settings;
  onHome: () => void;
  /** Üç günlük döngünün isteğe bağlı ek turu (Kök ailesi / Quiz). */
  onExtra: (kind: QuestExtra) => void;
};

/** Günün adımları bitince kısa kutlama. */
export function DayDoneScreen({ settings, onHome, onExtra }: Props) {
  const styles = useStyles();
  const db = useSQLiteContext();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const [studied, setStudied] = useState<number | null>(null);
  const [streak, setStreak] = useState(0);
  const [extra, setExtra] = useState<QuestExtra | null>(null);

  useEffect(() => {
    let alive = true;
    Promise.all([getDailyQuest(db, settings), getStats(db, settings.dailyNew, settings.stage, new Date(), settings.lang)])
      .then(([quest, stats]) => {
        if (!alive) return;
        setStudied(quest.reviewDone + quest.newDone);
        setStreak(stats.streak);
        setExtra(quest.extra && quest.extraAvailable && !quest.extraDone ? quest.extra : null);
      })
      .catch((error) => console.error('Gün özeti yüklenemedi:', error));
    return () => {
      alive = false;
    };
  }, [db, settings]);

  return (
    <View style={[styles.screen, { paddingTop: insets.top + spacing.xl, paddingBottom: insets.bottom + spacing.lg }]}>
      <View style={styles.center}>
        <Text style={styles.party}>🎉</Text>
        <Text style={styles.title}>{t('day_done_title')}</Text>
        {studied != null && studied > 0 ? (
          <Text style={styles.body}>{t('day_done_studied', { n: studied })}</Text>
        ) : null}
        {settings.showStreak && streak > 0 ? (
          <View style={styles.streak}>
            <Text style={styles.streakText}>🔥 {t('day_streak', { n: streak })}</Text>
          </View>
        ) : null}
      </View>
      <Button label={t('day_done_home')} onPress={onHome} />
      {extra ? (
        <Button
          label={t('day_done_extra', { x: t(extra === 'quiz' ? 'day_extra_quiz' : 'day_extra_roots') })}
          onPress={() => onExtra(extra)}
          variant="ghost"
          style={styles.extra}
        />
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((colors) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.bg,
      paddingHorizontal: spacing.xl,
    },
    center: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    party: {
      fontSize: 72,
    },
    title: {
      marginTop: spacing.lg,
      fontSize: 32,
      fontFamily: fonts.heavy,
      color: colors.text,
    },
    body: {
      marginTop: spacing.sm,
      fontSize: 17,
      fontFamily: fonts.regular,
      color: colors.textMuted,
      textAlign: 'center',
    },
    streak: {
      marginTop: spacing.xl,
      backgroundColor: colors.warningSoft,
      borderRadius: radius.pill,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.sm,
    },
    streakText: {
      fontSize: 16,
      fontFamily: fonts.bold,
      color: colors.warning,
    },
    extra: {
      marginTop: spacing.sm,
    },
  }),
);
