import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useI18n } from '../i18n';
import { FunctionFamilies } from '../components/FunctionFamily';
import { HighlightedMeal } from '../components/HighlightedMeal';
import { fonts, makeStyles, radius, spacing, useColors } from '../theme';
import { ArabicText, Button, Card, Loading, Pill, ProgressBar } from '../components/ui';
import {
  buildFunctionQuestions,
  clozeSplit,
  getFunctionProgress,
  markFunctionLearned,
  recordFunctionAnswer,
  type FunctionProgress,
  type FunctionQuestion,
} from '../db';

type Props = {
  onClose: () => void;
  /** Öğrenilen edat/zamir listesini açar. */
  onOpenLearned?: () => void;
  /** Pekiştirme turu olarak açıldıysa özet ekranında çağrılır. */
  onRoundComplete?: () => void;
};

type Phase = 'intro' | 'playing' | 'summary';

const TOTAL_QUESTIONS = 10;

export function FunctionWordsScreen({ onClose, onOpenLearned, onRoundComplete }: Props) {
  const styles = useStyles();
  const colors = useColors();
  const db = useSQLiteContext();
  const { t, lang } = useI18n();
  const insets = useSafeAreaInsets();
  const [phase, setPhase] = useState<Phase>('intro');
  const [questions, setQuestions] = useState<FunctionQuestion[]>([]);
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [loading, setLoading] = useState(false);
  const [noWords, setNoWords] = useState(false);
  const [progress, setProgress] = useState<FunctionProgress | null>(null);

  const completeRef = useRef(onRoundComplete);
  useEffect(() => {
    completeRef.current = onRoundComplete;
  }, [onRoundComplete]);
  useEffect(() => {
    if (phase === 'summary') completeRef.current?.();
  }, [phase]);

  const refreshProgress = useCallback(async () => {
    setProgress(await getFunctionProgress(db));
  }, [db]);

  // Ekrana her dönüşte (ör. listeden "Geri al" sonrası) ilerlemeyi yenile.
  useFocusEffect(
    useCallback(() => {
      let active = true;
      getFunctionProgress(db).then((value) => {
        if (active) setProgress(value);
      });
      return () => {
        active = false;
      };
    }, [db]),
  );

  const start = async () => {
    setLoading(true);
    setNoWords(false);
    try {
      const loaded = await buildFunctionQuestions(db, lang, TOTAL_QUESTIONS);
      setQuestions(loaded);
      setIndex(0);
      setSelected(null);
      setScore(0);
      setNoWords(loaded.length === 0);
      setPhase(loaded.length > 0 ? 'playing' : 'intro');
      await refreshProgress();
    } catch (error) {
      console.error('Tur hazırlanamadı:', error);
      setNoWords(true);
      setPhase('intro');
    } finally {
      setLoading(false);
    }
  };

  const choose = async (option: string) => {
    const question = questions[index];
    if (!question || selected != null) return;
    setSelected(option);
    const correct = option === question.answer;
    if (correct) setScore((value) => value + 1);
    await recordFunctionAnswer(db, question.lemma.id, correct);
  };

  const next = async () => {
    if (index + 1 >= questions.length) {
      await refreshProgress();
      setPhase('summary');
      return;
    }
    setIndex((value) => value + 1);
    setSelected(null);
  };

  const markMastered = async () => {
    const question = questions[index];
    if (!question) return;
    await markFunctionLearned(db, question.lemma.id);
    setQuestions((rows) =>
      rows.map((row, position) => (position === index ? { ...row, mastered: true } : row)),
    );
    await refreshProgress();
  };

  if (loading) return <Loading label={t('loading_preparing')} />;

  if (phase === 'intro') {
    return (
      <View style={[styles.screen, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <View style={styles.header}>
          <Pressable onPress={onClose} hitSlop={10} style={styles.iconButton}>
            <Ionicons name="chevron-back" size={20} color={colors.text} />
          </Pressable>
          <Text style={styles.headerTitle}>{t('functions_title')}</Text>
        </View>
        <ScrollView contentContainerStyle={styles.introContent} showsVerticalScrollIndicator={false}>
          <View style={styles.introHead}>
            <View style={styles.introIcon}>
              <Ionicons name="git-branch-outline" size={30} color={colors.primary} />
            </View>
            <Text style={styles.introBody}>{t('functions_intro')}</Text>
          </View>

          {progress ? (
            <Pressable
              onPress={onOpenLearned}
              disabled={!onOpenLearned}
              accessibilityRole="button"
              style={({ pressed }) => [pressed && { opacity: 0.8 }]}
            >
              <Card style={styles.progressCard}>
                <View style={styles.progressHead}>
                  <Text style={styles.progressLabel}>{t('functions_progress')}</Text>
                  <Text style={styles.progressValue}>
                    {progress.mastered} / {progress.total}
                  </Text>
                </View>
                <ProgressBar
                  value={progress.total > 0 ? progress.mastered / progress.total : 0}
                  style={styles.introBar}
                />
                <Text style={styles.progressHint}>
                  {t('functions_coverage', { p: progress.coverage.toFixed(1) })}
                </Text>
                {onOpenLearned ? (
                  <View style={styles.progressLink}>
                    <Text style={styles.progressLinkText}>{t('functions_learned_open')}</Text>
                    <Ionicons name="chevron-forward" size={14} color={colors.primary} />
                  </View>
                ) : null}
              </Card>
            </Pressable>
          ) : null}

          <Card style={styles.methodCard}>
            <View style={styles.methodRow}>
              <View style={styles.methodStep}>
                <Text style={styles.methodNumber}>1</Text>
              </View>
              <Text style={styles.methodText}>{t('functions_how_1')}</Text>
            </View>
            <View style={styles.methodRow}>
              <View style={styles.methodStep}>
                <Text style={styles.methodNumber}>2</Text>
              </View>
              <Text style={styles.methodText}>{t('functions_how_2')}</Text>
            </View>
            <View style={styles.methodRow}>
              <View style={styles.methodStep}>
                <Text style={styles.methodNumber}>3</Text>
              </View>
              <Text style={styles.methodText}>{t('functions_how_3')}</Text>
            </View>
          </Card>

          <Text style={styles.introNote}>{t('functions_intro_note')}</Text>
          {noWords ? <Text style={styles.introNote}>{t('functions_no_words')}</Text> : null}
          <Button label={t('functions_start')} onPress={start} icon="play" style={styles.startButton} />
        </ScrollView>
      </View>
    );
  }

  if (phase === 'summary') {
    const good = questions.length > 0 && score / questions.length >= 0.7;
    return (
      <View style={[styles.screen, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <View style={styles.header}>
          <Pressable onPress={onClose} hitSlop={10} style={styles.iconButton}>
            <Ionicons name="chevron-back" size={20} color={colors.text} />
          </Pressable>
          <Text style={styles.headerTitle}>{t('functions_title')}</Text>
        </View>
        <ScrollView contentContainerStyle={styles.summaryWrap} showsVerticalScrollIndicator={false}>
          <View style={[styles.introIcon, good ? styles.goodIcon : styles.warnIcon]}>
            <Ionicons
              name={good ? 'trophy-outline' : 'refresh-outline'}
              size={30}
              color={good ? colors.primary : colors.warning}
            />
          </View>
          <Text style={styles.introTitle}>{t('functions_score', { n: score, total: questions.length })}</Text>
          <Text style={styles.introBody}>{good ? t('functions_summary_good') : t('functions_summary_try')}</Text>
          {progress ? (
            <Text style={styles.summaryProgress}>
              {t('functions_progress')}: {progress.mastered} / {progress.total}
            </Text>
          ) : null}
          <Button label={t('functions_again')} onPress={start} icon="refresh" style={styles.startButton} />
          <Button label={t('functions_back')} onPress={onClose} variant="ghost" style={styles.secondaryButton} />
        </ScrollView>
      </View>
    );
  }

  const question = questions[index];
  if (!question) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <ScrollView contentContainerStyle={styles.introContent}>
          <Text style={styles.introBody}>{t('functions_no_words')}</Text>
        </ScrollView>
      </View>
    );
  }

  const answered = selected != null;
  const isCorrect = selected === question.answer;
  const split = clozeSplit(question.text, question.position);

  return (
    <View style={[styles.screen, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <View style={styles.header}>
        <Pressable onPress={onClose} hitSlop={10} style={styles.iconButton}>
          <Ionicons name="chevron-back" size={20} color={colors.text} />
        </Pressable>
        <Text style={styles.headerTitle}>{t('functions_title')}</Text>
        <Text style={styles.counter}>
          {index + 1} / {questions.length}
        </Text>
      </View>
      <ProgressBar value={index / questions.length} style={styles.progress} />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Card style={styles.verseCard}>
          <Text style={styles.verseRef}>
            {t('context_verse', { surah: question.surah, ayah: question.ayah })}
          </Text>
          <ArabicText style={styles.verseText}>
            {split ? (
              <>
                {split.before ? `${split.before} ` : ''}
                <Text style={styles.verseHighlight}>{split.word}</Text>
                {split.after ? ` ${split.after}` : ''}
              </>
            ) : (
              question.text
            )}
          </ArabicText>
          {question.meal ? (
            // Karşılık, cevaptan önce kalın gösterilirse cevabı ele verir.
            <HighlightedMeal
              style={styles.meal}
              meal={question.meal}
              span={answered ? question.mealHighlight : null}
            />
          ) : null}
        </Card>

        <View style={styles.targetRow}>
          <ArabicText style={styles.targetArabic}>{question.lemma.arabic}</ArabicText>
          <View style={{ flex: 1 }}>
            {question.lemma.translit ? (
              <Text style={styles.targetTranslit}>{question.lemma.translit}</Text>
            ) : null}
            {question.lemma.pos_tr ? <Text style={styles.targetPos}>{question.lemma.pos_tr}</Text> : null}
          </View>
          {question.mastered ? <Pill label={t('functions_learned')} tone="green" /> : null}
        </View>

        <Text style={styles.questionLabel}>{t('functions_prompt')}</Text>

        <View style={styles.options}>
          {question.options.map((option) => {
            const isAnswer = option === question.answer;
            const isPicked = option === selected;
            const showCorrect = answered && isAnswer;
            const showWrong = answered && isPicked && !isAnswer;
            return (
              <Pressable
                key={option}
                disabled={answered}
                onPress={() => choose(option)}
                style={({ pressed }) => [
                  styles.option,
                  pressed && !answered && styles.optionPressed,
                  showCorrect && styles.optionCorrect,
                  showWrong && styles.optionWrong,
                ]}
              >
                <Text
                  style={[
                    styles.optionText,
                    showCorrect && styles.optionTextCorrect,
                    showWrong && styles.optionTextWrong,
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

        {answered ? (
          <View style={styles.feedbackCard}>
            <View style={styles.feedbackHead}>
              <Ionicons
                name={isCorrect ? 'checkmark-circle' : 'close-circle'}
                size={20}
                color={isCorrect ? colors.success : colors.danger}
              />
              <Text style={[styles.feedbackTitle, isCorrect ? styles.feedbackCorrect : styles.feedbackWrong]}>
                {isCorrect ? t('functions_correct') : t('functions_wrong')}
              </Text>
            </View>
            <Text style={styles.feedbackExplanation}>{t('functions_feedback')}</Text>

            {question.senses.length > 0 ? (
              <View style={styles.senseBox}>
                <Text style={styles.senseLabel}>{t('functions_senses')}</Text>
                {question.senses.map((sense, position) => (
                  <View key={`${sense.meaning}-${position}`} style={styles.senseRow}>
                    <Text style={styles.senseMeaning}>{sense.meaning}</Text>
                    <Text style={styles.senseRef}>{sense.verseKey}</Text>
                  </View>
                ))}
              </View>
            ) : null}

            <FunctionFamilies lemmaId={question.lemma.id} />

            {question.mastered ? null : (
              <Button
                label={t('functions_mark_learned')}
                onPress={markMastered}
                icon="checkmark-done-outline"
                variant="ghost"
                style={styles.masteredButton}
              />
            )}
            <Button
              label={index + 1 >= questions.length ? t('functions_show_result') : t('functions_next')}
              onPress={next}
              icon={index + 1 >= questions.length ? 'trophy-outline' : 'arrow-forward'}
              style={styles.nextButton}
            />
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const useStyles = makeStyles((colors) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.bg,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.sm,
    },
    iconButton: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    headerTitle: {
      flex: 1,
      fontSize: 20,
      fontFamily: fonts.display,
      color: colors.text,
    },
    counter: {
      fontSize: 13,
      fontFamily: fonts.bold,
      color: colors.textMuted,
    },
    progress: {
      marginTop: spacing.sm,
      marginHorizontal: spacing.lg,
    },
    content: {
      padding: spacing.lg,
      paddingBottom: 60,
    },
    introContent: {
      padding: spacing.lg,
      paddingTop: spacing.xl,
      paddingBottom: 60,
    },
    introHead: {
      alignItems: 'center',
      marginBottom: spacing.lg,
    },
    introIcon: {
      width: 64,
      height: 64,
      borderRadius: 32,
      backgroundColor: colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.md,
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
    },
    introNote: {
      marginTop: spacing.md,
      fontSize: 12,
      fontFamily: fonts.regular,
      lineHeight: 18,
      color: colors.textMuted,
      textAlign: 'center',
    },
    progressLink: {
      marginTop: spacing.sm,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'flex-end',
      gap: 2,
    },
    progressLinkText: {
      fontSize: 12,
      fontFamily: fonts.semibold,
      color: colors.primary,
    },
    progressCard: {
      gap: spacing.sm,
      marginBottom: spacing.sm,
    },
    progressHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    progressLabel: {
      fontSize: 13,
      fontFamily: fonts.bold,
      color: colors.text,
    },
    progressValue: {
      fontSize: 15,
      fontFamily: fonts.bold,
      color: colors.primary,
    },
    introBar: {
      marginTop: 2,
    },
    progressHint: {
      fontSize: 11,
      fontFamily: fonts.regular,
      lineHeight: 16,
      color: colors.textMuted,
    },
    methodCard: {
      gap: spacing.md,
      marginTop: spacing.sm,
      marginBottom: spacing.sm,
    },
    methodRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: spacing.md,
    },
    methodStep: {
      width: 24,
      height: 24,
      borderRadius: 12,
      backgroundColor: colors.accentSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    methodNumber: {
      fontSize: 12,
      fontFamily: fonts.bold,
      color: colors.line,
    },
    methodText: {
      flex: 1,
      fontSize: 13,
      fontFamily: fonts.regular,
      lineHeight: 19,
      color: colors.text,
    },
    startButton: {
      marginTop: spacing.sm,
    },
    secondaryButton: {
      marginTop: spacing.sm,
    },
    summaryWrap: {
      flexGrow: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: spacing.xl,
      paddingBottom: 60,
    },
    summaryProgress: {
      marginTop: spacing.sm,
      fontSize: 13,
      fontFamily: fonts.bold,
      color: colors.textMuted,
    },
    verseCard: {
      marginTop: spacing.lg,
      backgroundColor: colors.surfaceAlt,
      borderColor: colors.accentSoft,
      gap: spacing.sm,
    },
    verseRef: {
      fontSize: 11,
      fontFamily: fonts.bold,
      letterSpacing: 1,
      textTransform: 'uppercase',
      color: colors.textMuted,
    },
    verseText: {
      fontSize: 24,
      fontFamily: fonts.regular,
      lineHeight: 44,
      color: colors.text,
      textAlign: 'right',
    },
    verseHighlight: {
      color: colors.primary,
      fontWeight: '800',
      backgroundColor: colors.primarySoft,
    },
    meal: {
      fontSize: 14,
      fontFamily: fonts.regular,
      lineHeight: 21,
      color: colors.textMuted,
    },
    targetRow: {
      marginTop: spacing.lg,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
    },
    targetArabic: {
      fontSize: 34,
      lineHeight: 54,
      color: colors.primary,
    },
    targetTranslit: {
      fontFamily: fonts.italic,
      color: colors.textMuted,
    },
    targetPos: {
      fontSize: 12,
      fontFamily: fonts.regular,
      color: colors.textMuted,
    },
    questionLabel: {
      marginTop: spacing.md,
      marginBottom: spacing.sm,
      fontSize: 14,
      fontFamily: fonts.bold,
      color: colors.text,
    },
    options: {
      gap: spacing.sm,
    },
    option: {
      minHeight: 56,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.sm,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    optionPressed: {
      backgroundColor: colors.surfaceAlt,
    },
    optionCorrect: {
      borderColor: colors.success,
      backgroundColor: colors.successSoft,
    },
    optionWrong: {
      borderColor: colors.danger,
      backgroundColor: colors.dangerSoft,
    },
    optionText: {
      flex: 1,
      fontSize: 16,
      fontFamily: fonts.semibold,
      color: colors.text,
    },
    optionTextCorrect: {
      color: colors.success,
    },
    optionTextWrong: {
      color: colors.danger,
    },
    feedbackCard: {
      marginTop: spacing.lg,
      backgroundColor: colors.surface,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      padding: spacing.lg,
    },
    feedbackHead: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    feedbackTitle: {
      fontSize: 15,
      fontFamily: fonts.bold,
    },
    feedbackCorrect: {
      color: colors.success,
    },
    feedbackWrong: {
      color: colors.danger,
    },
    feedbackExplanation: {
      marginTop: spacing.sm,
      fontSize: 13,
      fontFamily: fonts.regular,
      lineHeight: 19,
      color: colors.textMuted,
    },
    senseBox: {
      marginTop: spacing.md,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      paddingTop: spacing.md,
      gap: 6,
    },
    senseLabel: {
      fontSize: 11,
      fontFamily: fonts.bold,
      letterSpacing: 1,
      textTransform: 'uppercase',
      color: colors.textMuted,
    },
    senseRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.md,
    },
    senseMeaning: {
      flex: 1,
      fontSize: 13,
      fontFamily: fonts.semibold,
      color: colors.text,
    },
    senseRef: {
      fontSize: 12,
      fontFamily: fonts.regular,
      color: colors.textMuted,
    },
    masteredButton: {
      marginTop: spacing.md,
    },
    nextButton: {
      marginTop: spacing.sm,
    },
  }),
);
