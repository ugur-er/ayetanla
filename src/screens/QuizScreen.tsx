import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useI18n } from '../i18n';
import { fonts, makeStyles, radius, spacing, useColors } from '../theme';
import { ArabicText, Button, Card, EmptyState, Loading, ProgressBar } from '../components/ui';
import { arabicFontStyle, useArabicScript } from '../arabic-script';
import { addMissed, buildQuiz, getTierProgress, type QuizQuestion, type Settings } from '../db';

type Props = {
  settings: Settings;
  /** Günün görevinden açıldı: yalnızca destedeki kelimeler sorulur. */
  questMode?: boolean;
  /** Görev quizinin ilk turu bitince çağrılır. */
  onRoundComplete?: () => void;
  /** Geri düğmesi (Pratik'e ya da önceki ekrana döner). */
  onClose?: () => void;
};

type Phase = 'intro' | 'playing' | 'summary';

interface TierProgress {
  tier: number;
  learned: number;
  total: number;
}

const CHALLENGE_TIERS = [100, 500];

function pctOf(progress: TierProgress | null): number {
  if (!progress || progress.total === 0) return 0;
  return Math.round((progress.learned / progress.total) * 100);
}

export function QuizScreen({ settings, questMode = false, onRoundComplete, onClose }: Props) {
  const styles = useStyles();
  const { script } = useArabicScript();
  const colors = useColors();
  const db = useSQLiteContext();
  const router = useRouter();
  const { t, lang } = useI18n();
  const [phase, setPhase] = useState<Phase>('intro');
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [noWords, setNoWords] = useState(false);
  const [tiers, setTiers] = useState<TierProgress[] | null>(null);
  const [challengeTier, setChallengeTier] = useState<number | null>(null);
  const [resultProgress, setResultProgress] = useState<TierProgress | null>(null);
  const [round, setRound] = useState<1 | 2>(1);
  const [reviewList, setReviewList] = useState<QuizQuestion[]>([]);
  const [canRetry, setCanRetry] = useState(false);
  const [savedCount, setSavedCount] = useState<number | null>(null);
  const [summaryScore, setSummaryScore] = useState(0);
  const [summaryTotal, setSummaryTotal] = useState(0);
  const missesRef = useRef<QuizQuestion[]>([]);
  const completeRef = useRef(onRoundComplete);
  useEffect(() => {
    completeRef.current = onRoundComplete;
  }, [onRoundComplete]);

  const loadTiers = React.useCallback(async () => {
    const rows = await Promise.all(CHALLENGE_TIERS.map((tier) => getTierProgress(db, tier)));
    setTiers(rows);
  }, [db]);

  useFocusEffect(
    React.useCallback(() => {
      loadTiers();
    }, [loadTiers]),
  );

  const start = async (tier: number | null) => {
    setLoading(true);
    setNoWords(false);
    const loaded = await buildQuiz(db, lang, settings.stage, 10, tier, {
      deckOnly: questMode && tier == null,
    });
    setQuestions(loaded);
    setIndex(0);
    setSelected(null);
    setChallengeTier(tier);
    setResultProgress(null);
    setRound(1);
    missesRef.current = [];
    setReviewList([]);
    setCanRetry(false);
    setSavedCount(null);
    setSummaryScore(0);
    setSummaryTotal(loaded.length);
    setPhase(loaded.length > 0 ? 'playing' : 'intro');
    setNoWords(loaded.length === 0);
    setLoading(false);
  };

  const finishRound = React.useCallback(
    async (missed: QuizQuestion[], total: number) => {
      setSummaryScore(total - missed.length);
      setSummaryTotal(total);
      if (round === 1) {
        if (missed.length > 0) {
          setReviewList(missed);
          setCanRetry(true);
          setSavedCount(null);
        } else {
          setCanRetry(false);
          setSavedCount(0);
        }
      } else {
        if (missed.length > 0) {
          try {
            await addMissed(
              db,
              missed.map((q) => q.lemma.id),
            );
          } catch {
            // liste yazılamazsa quiz sonucu yine gösterilir
          }
        }
        setCanRetry(false);
        setSavedCount(missed.length);
      }
      setPhase('summary');
    },
    [db, round],
  );

  useEffect(() => {
    if (selected == null || phase !== 'playing') return;
    const question = questions[index];
    if (!question) return;
    const timer = setTimeout(() => {
      const current = missesRef.current;
      const missedNow =
        selected !== question.answer && !current.some((q) => q.lemma.id === question.lemma.id)
          ? [...current, question]
          : current;
      missesRef.current = missedNow;
      if (index + 1 >= questions.length) {
        void finishRound(missedNow, questions.length);
      } else {
        setIndex((i) => i + 1);
        setSelected(null);
      }
    }, 1100);
    return () => clearTimeout(timer);
  }, [selected, index, questions, phase, finishRound]);

  // Görev quizi: ilk turun özetine ulaşınca görev tamamlanır.
  useEffect(() => {
    if (phase === 'summary' && round === 1 && challengeTier == null) completeRef.current?.();
  }, [phase, round, challengeTier]);

  useEffect(() => {
    if (phase !== 'summary' || challengeTier == null) return;
    let alive = true;
    getTierProgress(db, challengeTier).then((progress) => {
      if (alive) setResultProgress(progress);
    });
    return () => {
      alive = false;
    };
  }, [phase, challengeTier, db]);

  const retryMissed = () => {
    if (reviewList.length === 0) return;
    setQuestions(reviewList);
    setIndex(0);
    setSelected(null);
    setRound(2);
    missesRef.current = [];
    setCanRetry(false);
    setSavedCount(null);
    setSummaryScore(0);
    setSummaryTotal(reviewList.length);
    setPhase('playing');
  };

  const finishWithoutRetry = async () => {
    if (reviewList.length > 0) {
      try {
        await addMissed(
          db,
          reviewList.map((q) => q.lemma.id),
        );
      } catch {
        // liste yazılamazsa quiz sonucu yine gösterilir
      }
    }
    setCanRetry(false);
    setSavedCount(reviewList.length);
  };

  if (loading) return <Loading label={t('loading_preparing')} />;

  if (phase === 'intro') {
    const tierLabel = (tier: number) => (tier === 100 ? t('quiz_tier_100') : t('quiz_tier_500'));
    return (
      <SafeAreaView edges={['top']} style={styles.safe}>
        <ScrollView style={styles.screen} contentContainerStyle={styles.introContent}>
          {onClose ? (
            <Pressable onPress={onClose} hitSlop={10} style={styles.backButton} accessibilityLabel={t('back')}>
              <Ionicons name="chevron-back" size={20} color={colors.text} />
            </Pressable>
          ) : null}
          <View style={styles.introHead}>
            <View style={styles.introIcon}>
              <Ionicons name="flash-outline" size={30} color={colors.primary} />
            </View>
            <Text style={styles.introTitle}>{t('quiz_title')}</Text>
            <Text style={styles.introBody}>{questMode ? t('quiz_quest_intro') : t('quiz_intro')}</Text>
          </View>

          {questMode ? (
            <Button
              label={t('quest_extra_start_quiz')}
              icon="play"
              onPress={() => void start(null)}
              style={styles.questStart}
            />
          ) : null}

          <Pressable
            onPress={() => start(null)}
            style={({ pressed }) => [styles.modeCard, pressed && styles.pressed]}
          >
            <View style={styles.modeIcon}>
              <Ionicons name="albums-outline" size={20} color={colors.primary} />
            </View>
            <View style={styles.modeMain}>
              <Text style={styles.modeTitle}>{t('quiz_cards_mode')}</Text>
              <Text style={styles.modeNote}>{t('quiz_cards_note')}</Text>
            </View>
            <Ionicons name="play-circle" size={26} color={colors.primary} />
          </Pressable>

          <Text style={styles.sectionLabel}>{t('quiz_challenge')}</Text>
          <Text style={styles.sectionNote}>{t('quiz_challenge_note')}</Text>

          {tiers == null ? (
            <ActivityIndicator color={colors.primary} style={styles.tierLoading} />
          ) : (
            tiers.map((progress) => {
              const pct = pctOf(progress);
              return (
                <Pressable
                  key={progress.tier}
                  onPress={() => start(progress.tier)}
                  style={({ pressed }) => [styles.tierCard, pressed && styles.pressed]}
                >
                  <View style={styles.tierHeader}>
                    <Text style={styles.tierTitle}>{tierLabel(progress.tier)}</Text>
                    <Text style={styles.tierPct}>{pct}%</Text>
                  </View>
                  <ProgressBar value={progress.total > 0 ? progress.learned / progress.total : 0} />
                  <View style={styles.tierFooter}>
                    <Text style={styles.tierMeta}>
                      {t('quiz_tier_progress', {
                        learned: progress.learned,
                        total: progress.total,
                        pct,
                      })}
                    </Text>
                    <Ionicons name="play-circle" size={22} color={colors.primary} />
                  </View>
                </Pressable>
              );
            })
          )}

          {noWords ? <Text style={styles.introNote}>{t('quiz_no_words')}</Text> : null}
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (phase === 'summary') {
    const challengePct = pctOf(resultProgress);
    const good = summaryTotal > 0 && summaryScore / summaryTotal >= 0.7;
    return (
      <SafeAreaView edges={['top']} style={styles.safe}>
        <ScrollView style={styles.screen} contentContainerStyle={styles.introWrap}>
          <View style={[styles.introIcon, good ? styles.goodIcon : styles.warnIcon]}>
            <Ionicons name={good ? 'trophy-outline' : 'refresh-outline'} size={30} color={good ? colors.primary : colors.warning} />
          </View>
          {round === 2 ? <Text style={styles.roundBadge}>{t('quiz_round2')}</Text> : null}
          <Text style={styles.introTitle}>{t('quiz_score', { n: summaryScore, total: summaryTotal })}</Text>
          {challengeTier != null ? (
            <>
              <Text style={styles.introBody}>
                {t('quiz_challenge_result', {
                  tier: challengeTier,
                  pct: challengePct,
                  learned: resultProgress?.learned ?? 0,
                  total: resultProgress?.total ?? challengeTier,
                })}
              </Text>
              <View style={styles.resultProgress}>
                <ProgressBar
                  value={resultProgress && resultProgress.total > 0 ? resultProgress.learned / resultProgress.total : 0}
                />
              </View>
            </>
          ) : null}

          {canRetry ? (
            <>
              <Text style={styles.retryNote}>{t('quiz_retry_note', { n: reviewList.length })}</Text>
              <Button
                label={t('quiz_retry_missed', { n: reviewList.length })}
                onPress={retryMissed}
                icon="refresh"
                style={styles.startButton}
              />
              <Button
                label={t('quiz_finish')}
                onPress={finishWithoutRetry}
                variant="ghost"
                style={styles.secondaryButton}
              />
            </>
          ) : (
            <>
              {savedCount != null && savedCount > 0 ? (
                <Text style={styles.savedNote}>{t('quiz_missed_saved', { n: savedCount })}</Text>
              ) : null}
              {round === 2 && savedCount === 0 ? (
                <Text style={styles.savedNote}>{t('quiz_retry_all_correct')}</Text>
              ) : null}
              {savedCount != null && savedCount > 0 ? (
                <Button
                  label={t('quiz_go_missed')}
                  onPress={() => router.push({ pathname: '/deck', params: { tab: 'missed' } })}
                  icon="alert-circle-outline"
                  style={styles.startButton}
                />
              ) : null}
              <Button
                label={t('quiz_again')}
                onPress={() => start(challengeTier)}
                icon="refresh"
                style={savedCount != null && savedCount > 0 ? styles.secondaryButton : styles.startButton}
              />
              <Button
                label={t('quiz_mode_change')}
                onPress={() => {
                  setNoWords(false);
                  setPhase('intro');
                  loadTiers();
                }}
                variant="ghost"
                style={styles.secondaryButton}
              />
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    );
  }

  const question = questions[index];
  if (!question) {
    return (
      <SafeAreaView edges={['top']} style={styles.safe}>
        <View style={styles.screen}>
          <EmptyState title={t('quiz_no_words')} icon="help-circle-outline" />
        </View>
      </SafeAreaView>
    );
  }

  const isCorrect = selected === question.answer;

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
        <View style={styles.topRow}>
          <Pressable
            onPress={() => {
              setPhase('intro');
              setSelected(null);
              loadTiers();
            }}
            hitSlop={10}
            accessibilityLabel={t('back')}
            style={styles.backButton}
          >
            <Ionicons name="chevron-back" size={20} color={colors.text} />
          </Pressable>
          <Text style={styles.title}>{challengeTier != null ? t('quiz_challenge') : t('quiz_title')}</Text>
          <Text style={styles.counter}>
            {index + 1} / {questions.length}
          </Text>
        </View>
        <ProgressBar value={index / questions.length} />

        <Card style={styles.questionCard}>
          <Text style={styles.questionLabel}>{t('quiz_question')}</Text>
          <ArabicText style={styles.questionArabic}>{question.lemma.arabic}</ArabicText>
          <Text style={styles.questionTranslit}>{question.lemma.translit ?? ''}</Text>
        </Card>

        <View style={styles.options}>
          {question.options.map((option) => {
            const isAnswer = option === question.answer;
            const isPicked = option === selected;
            const showCorrect = selected != null && isAnswer;
            const showWrong = selected != null && isPicked && !isAnswer;
            return (
              <Pressable
                key={option}
                disabled={selected != null}
                onPress={() => setSelected(option)}
                style={({ pressed }) => [
                  styles.option,
                  pressed && selected == null && styles.optionPressed,
                  showCorrect && styles.optionCorrect,
                  showWrong && styles.optionWrong,
                ]}
              >
                <Text
                  style={[
                    styles.optionText,
                    showCorrect && styles.optionTextCorrect,
                    showWrong && styles.optionTextWrong,
                    arabicFontStyle(script, option),
                  ]}
                >
                  {option}
                </Text>
                {showCorrect ? <Ionicons name="checkmark-circle" size={20} color={colors.success} /> : null}
                {showWrong ? <Ionicons name="close-circle" size={20} color={colors.danger} /> : null}
              </Pressable>
            );
          })}
        </View>

        {selected != null ? (
          <Text style={[styles.feedback, isCorrect ? styles.feedbackCorrect : styles.feedbackWrong]}>
            {isCorrect ? t('quiz_correct') : t('quiz_correct_answer', { a: question.answer })}
          </Text>
        ) : null}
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
      padding: spacing.lg,
      paddingBottom: 120,
    },
    questStart: {
      marginBottom: spacing.lg,
    },
    introContent: {
      padding: spacing.lg,
      paddingTop: spacing.xl,
      paddingBottom: 120,
    },
    introWrap: {
      flexGrow: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: spacing.xl,
      paddingBottom: 120,
    },
    introHead: {
      alignItems: 'center',
      marginBottom: spacing.lg,
    },
    introIcon: {
      width: 72,
      height: 72,
      borderRadius: 36,
      backgroundColor: colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.lg,
    },
    goodIcon: {
      backgroundColor: colors.primarySoft,
    },
    warnIcon: {
      backgroundColor: colors.accentSoft,
    },
    introTitle: {
      fontSize: 24,
      fontFamily: fonts.display,
      color: colors.text,
      textAlign: 'center',
    },
    introBody: {
      marginTop: spacing.sm,
      fontSize: 14,
      fontFamily: fonts.regular,
      lineHeight: 21,
      color: colors.textMuted,
      textAlign: 'center',
      maxWidth: 320,
    },
    introNote: {
      marginTop: spacing.lg,
      fontSize: 12,
      fontFamily: fonts.regular,
      color: colors.accent,
      textAlign: 'center',
    },
    roundBadge: {
      marginBottom: spacing.xs,
      fontSize: 11,
      fontFamily: fonts.bold,
      letterSpacing: 1.2,
      textTransform: 'uppercase',
      color: colors.accent,
    },
    retryNote: {
      marginTop: spacing.md,
      fontSize: 13,
      fontFamily: fonts.regular,
      lineHeight: 20,
      color: colors.textMuted,
      textAlign: 'center',
      maxWidth: 320,
    },
    savedNote: {
      marginTop: spacing.md,
      fontSize: 13,
      lineHeight: 20,
      fontFamily: fonts.semibold,
      color: colors.primary,
      textAlign: 'center',
      maxWidth: 320,
    },
    modeCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.border,
      padding: spacing.md,
    },
    modeIcon: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    modeMain: {
      flex: 1,
    },
    modeTitle: {
      fontSize: 15,
      fontFamily: fonts.bold,
      color: colors.text,
    },
    modeNote: {
      marginTop: 2,
      fontSize: 12,
      fontFamily: fonts.regular,
      lineHeight: 17,
      color: colors.textMuted,
    },
    pressed: {
      opacity: 0.75,
    },
    sectionLabel: {
      marginTop: spacing.xl,
      fontSize: 12,
      fontFamily: fonts.bold,
      letterSpacing: 1.2,
      textTransform: 'uppercase',
      color: colors.textMuted,
    },
    sectionNote: {
      marginTop: 4,
      marginBottom: spacing.sm,
      fontSize: 12,
      fontFamily: fonts.regular,
      lineHeight: 17,
      color: colors.textMuted,
    },
    tierLoading: {
      marginTop: spacing.lg,
    },
    tierCard: {
      marginTop: spacing.sm,
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.border,
      padding: spacing.md,
      gap: spacing.sm,
    },
    tierHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    tierTitle: {
      fontSize: 15,
      fontFamily: fonts.bold,
      color: colors.text,
    },
    tierPct: {
      fontSize: 18,
      fontFamily: fonts.bold,
      color: colors.primary,
    },
    tierFooter: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    tierMeta: {
      flex: 1,
      fontSize: 12,
      fontFamily: fonts.regular,
      color: colors.textMuted,
    },
    resultProgress: {
      alignSelf: 'stretch',
      maxWidth: 320,
      marginTop: spacing.md,
    },
    startButton: {
      marginTop: spacing.xl,
      alignSelf: 'stretch',
      maxWidth: 320,
    },
    secondaryButton: {
      marginTop: spacing.sm,
      alignSelf: 'stretch',
      maxWidth: 320,
    },
    topRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      marginBottom: spacing.sm,
      marginTop: spacing.sm,
    },
    backButton: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    title: {
      flex: 1,
      fontSize: 24,
      fontFamily: fonts.display,
      color: colors.primary,
    },
    counter: {
      fontSize: 13,
      fontFamily: fonts.bold,
      color: colors.textMuted,
    },
    questionCard: {
      marginTop: spacing.lg,
      alignItems: 'center',
      paddingVertical: spacing.xl,
    },
    questionLabel: {
      fontSize: 12,
      fontFamily: fonts.semibold,
      color: colors.textMuted,
    },
    questionArabic: {
      marginTop: spacing.md,
      fontSize: 42,
      lineHeight: 74,
      textAlign: 'center',
    },
    questionTranslit: {
      fontFamily: fonts.italic,
      color: colors.textMuted,
    },
    options: {
      marginTop: spacing.lg,
      gap: spacing.sm,
    },
    option: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.surface,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      paddingVertical: spacing.md,
      paddingHorizontal: spacing.lg,
      minHeight: 54,
    },
    optionPressed: {
      opacity: 0.8,
    },
    optionCorrect: {
      backgroundColor: colors.primarySoft,
      borderColor: colors.successBorder,
    },
    optionWrong: {
      backgroundColor: colors.dangerSoft,
      borderColor: colors.dangerBorder,
    },
    optionText: {
      flex: 1,
      fontSize: 15,
      fontFamily: fonts.semibold,
      color: colors.text,
    },
    optionTextCorrect: {
      color: colors.primary,
    },
    optionTextWrong: {
      color: colors.danger,
    },
    feedback: {
      marginTop: spacing.md,
      fontSize: 13,
      fontFamily: fonts.bold,
      textAlign: 'center',
    },
    feedbackCorrect: {
      color: colors.success,
    },
    feedbackWrong: {
      color: colors.danger,
    },
  }),
);
