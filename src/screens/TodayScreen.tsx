import React, { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useI18n } from '../i18n';
import { fonts, makeStyles, radius, spacing, useColors } from '../theme';
import { Button } from '../components/ui';
import { ProgressRing } from '../components/ProgressRing';
import { ProgressSummary } from '../components/ProgressSummary';
import { getDailyQuest, getStats, getSurahs, type DailyQuest, type Settings, type Stats, type SurahRow } from '../db';
import { dayStepHref, dayStepsFor, nextDayStep, type DayStep } from '../day-flow';
import { surahTitle } from '../labels';

type Props = {
  settings: Settings;
  /** Bir adımı ya da ekranı açar (`dayStepHref` adresleri, '/practice'). */
  onNavigate: (href: string) => void;
  onOpenReading: (surah?: number) => void;
};

/** Kart başına ortalama süre (saniye); "~5 dk" tahmini için. */
const SECONDS_PER_CARD = 20;
/** Âyet turunun tahmini süresi (dakika). */
const ROUND_MINUTES = 3;

function greetingKey(): 'greeting_morning' | 'greeting_day' | 'greeting_evening' {
  const hour = new Date().getHours();
  if (hour < 11) return 'greeting_morning';
  if (hour < 18) return 'greeting_day';
  return 'greeting_evening';
}

/** Bugün: ilerleme halkası, tek düğme ve günün üç adımı. */
export function TodayScreen({ settings, onNavigate, onOpenReading }: Props) {
  const styles = useStyles();
  const colors = useColors();
  const db = useSQLiteContext();
  const { t, lang } = useI18n();
  const [quest, setQuest] = useState<DailyQuest | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [surah, setSurah] = useState<SurahRow | null>(null);

  const load = useCallback(async () => {
    const [nextQuest, nextStats, surahs] = await Promise.all([
      getDailyQuest(db, settings),
      getStats(db, settings.dailyNew, settings.stage, new Date(), settings.lang),
      getSurahs(db),
    ]);
    setQuest(nextQuest);
    setStats(nextStats);
    setSurah(surahs.find((s) => s.number === settings.lastSurah) ?? surahs[0] ?? null);
  }, [db, settings]);

  // Bir adımdan dönünce (ya da geri tuşuyla) halka güncel durumu gösterir.
  useFocusEffect(
    useCallback(() => {
      load().catch((error) => {
        console.error('Bugün ekranı yüklenemedi:', error);
      });
    }, [load]),
  );

  const streak = stats?.streak ?? 0;
  const steps = quest ? dayStepsFor(quest) : [];
  const doneSteps = steps.filter((s) => s.done).length;
  const next = quest ? nextDayStep(quest) : 'review';
  const finished = quest != null && next === 'done';

  const stepLabel = (step: DayStep) =>
    step === 'review' ? t('day_step_review') : step === 'new' ? t('day_step_new') : t('day_step_bonus');

  let status = '';
  let nextLine = '';
  if (quest) {
    if (finished) status = t('day_status_done');
    else if (doneSteps === 0) status = t('day_status_start', { n: steps.length });
    else status = t('day_status_progress', { n: steps.length - doneSteps });

    if (next === 'review') {
      const reviewLeft = Math.max(0, quest.reviewTarget - quest.reviewDone);
      const newLeft = Math.max(0, quest.newTarget - quest.newDone);
      const what =
        reviewLeft > 0 && newLeft > 0
          ? t('day_next_both', { r: reviewLeft, n: newLeft })
          : reviewLeft > 0
            ? t('day_next_review', { n: reviewLeft })
            : t('day_next_new', { n: newLeft });
      const minutes = Math.max(1, Math.round(((reviewLeft + newLeft) * SECONDS_PER_CARD) / 60));
      nextLine = `${what} · ${t('day_minutes', { m: minutes })}`;
    } else if (next === 'bonus') {
      nextLine = `${t(`day_bonus_${quest.bonus}`)} · ${t('day_minutes', { m: ROUND_MINUTES })}`;
    } else {
      nextLine = t('day_done_hint');
    }
  }

  const primaryLabel = finished ? t('day_more') : doneSteps === 0 ? t('day_start') : t('day_continue');
  const onPrimary = () => {
    if (!quest) return;
    onNavigate(finished ? '/practice' : dayStepHref(next, quest.bonus));
  };

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <ScrollView style={styles.screen} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.brand}>Ayetanla</Text>
          {settings.showStreak && streak > 0 ? (
            <View style={styles.streak}>
              <Text style={styles.streakText}>🔥 {t('day_streak', { n: streak })}</Text>
            </View>
          ) : null}
        </View>
        <Text style={styles.status}>
          {t(greetingKey())}! {status}
        </Text>

        <View style={styles.ringWrap}>
          <ProgressRing done={doneSteps} total={Math.max(steps.length, 1)} label={t('day_ring_label')} />
        </View>

        <Button label={primaryLabel} icon={finished ? 'flash' : 'play'} onPress={onPrimary} disabled={!quest} />
        {nextLine ? <Text style={styles.nextLine}>{nextLine}</Text> : null}

        <View style={styles.steps}>
          {steps.map((s) => (
            <View key={s.step} style={[styles.step, s.done && styles.stepDone]}>
              <Ionicons
                name={s.done ? 'checkmark-circle' : 'ellipse-outline'}
                size={18}
                color={s.done ? colors.primary : colors.textMuted}
              />
              <Text style={[styles.stepText, s.done && styles.stepTextDone]} numberOfLines={1}>
                {stepLabel(s.step)}
              </Text>
            </View>
          ))}
        </View>

        {surah ? (
          <Pressable
            onPress={() => onOpenReading(settings.lastSurah)}
            style={({ pressed }) => [styles.read, pressed && styles.pressed]}
            accessibilityRole="button"
          >
            <Ionicons name="book-outline" size={18} color={colors.primary} />
            <Text style={styles.readLabel}>{t('day_continue_reading')}</Text>
            <Text style={styles.readWhere} numberOfLines={1}>
              {surahTitle(surah, lang)} {settings.lastSurah}:{settings.lastAyah}
            </Text>
            <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
          </Pressable>
        ) : null}

        {stats ? <ProgressSummary stats={stats} /> : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) =>
  StyleSheet.create({
    safe: {
      flex: 1,
      backgroundColor: colors.bg,
    },
    screen: {
      flex: 1,
      backgroundColor: colors.bg,
    },
    content: {
      paddingHorizontal: spacing.xl,
      paddingTop: spacing.lg,
      paddingBottom: spacing.xxl,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    brand: {
      fontSize: 28,
      fontFamily: fonts.display,
      color: colors.primary,
    },
    streak: {
      backgroundColor: colors.warningSoft,
      borderRadius: radius.pill,
      paddingHorizontal: spacing.md,
      paddingVertical: 6,
    },
    streakText: {
      fontSize: 14,
      fontFamily: fonts.bold,
      color: colors.warning,
    },
    status: {
      marginTop: spacing.sm,
      fontSize: 16,
      lineHeight: 22,
      fontFamily: fonts.regular,
      color: colors.textMuted,
    },
    ringWrap: {
      alignItems: 'center',
      marginTop: spacing.xxl,
      marginBottom: spacing.xxl,
    },
    nextLine: {
      marginTop: spacing.sm,
      textAlign: 'center',
      fontSize: 14,
      fontFamily: fonts.medium,
      color: colors.textMuted,
    },
    steps: {
      flexDirection: 'row',
      gap: spacing.sm,
      marginTop: spacing.xl,
    },
    step: {
      flex: 1,
      alignItems: 'center',
      gap: 6,
      paddingVertical: spacing.md,
      paddingHorizontal: spacing.xs,
      borderRadius: radius.md,
      backgroundColor: colors.surface,
    },
    stepDone: {
      backgroundColor: colors.primarySoft,
    },
    stepText: {
      fontSize: 13,
      fontFamily: fonts.semibold,
      color: colors.textMuted,
    },
    stepTextDone: {
      color: colors.primary,
    },
    read: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      marginTop: spacing.lg,
      padding: spacing.lg,
      borderRadius: radius.md,
      backgroundColor: colors.surface,
    },
    readLabel: {
      fontSize: 15,
      fontFamily: fonts.semibold,
      color: colors.text,
    },
    readWhere: {
      flex: 1,
      textAlign: 'right',
      fontSize: 14,
      fontFamily: fonts.regular,
      color: colors.textMuted,
    },
    pressed: {
      opacity: 0.7,
    },
  }),
);
