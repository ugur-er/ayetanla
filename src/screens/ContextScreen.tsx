import React, { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { Ionicons } from '@expo/vector-icons';
import { useI18n } from '../i18n';
import { fonts, makeStyles, radius, spacing, useColors } from '../theme';
import { ArabicText, Button, Card, Loading, ProgressBar } from '../components/ui';
import {
  buildContextQuestions,
  buildReverseContextQuestions,
  clozeSplit,
  type ContextQuestion,
  type LemmaRow,
  type ReverseContextQuestion,
  type Settings,
} from '../db';

type Props = {
  settings: Settings;
  /** Giriş ekranındaki geri düğmesi (Bugün ekranına döner). */
  onClose?: () => void;
  /** Pekiştirme turu olarak açıldıysa özet ekranında çağrılır. */
  onRoundComplete?: () => void;
};

type ContextMode = 'ar' | 'tr';

/** Cevap satırında Arapça kelimenin yeri. */
const WORD_SLOT = '\u0000';

function feedbackParts(text: string): string[] {
  return text
    .split(WORD_SLOT)
    .flatMap((part, i) => (i === 0 ? [part] : [WORD_SLOT, part]))
    .map((part) => (part === WORD_SLOT ? part : part.trim()))
    .filter(Boolean);
}
type Phase = 'intro' | 'playing' | 'summary';

interface SessionItem {
  mode: ContextMode;
  lemma: LemmaRow;
  verseKey: string;
  surah: number;
  ayah: number;
  text: string;
  position: number;
  surface: string;
  answer: string;
  options: string[];
  meal: string | null;
  /** Arapça modda mealde kalın gösterilecek karşılık */
  mealHighlight: { start: number; end: number } | null;
  /** Arapça modda mealde kalın karşılık yoksa gösterilen ipucu */
  hint: string | null;
  mealBefore: string | null;
  mealAfter: string | null;
}

function meaningOf(item: SessionItem, lang: 'tr' | 'en'): string {
  const primary = lang === 'tr' ? item.lemma.meaning_tr : item.lemma.meaning_en;
  const secondary = lang === 'tr' ? item.lemma.meaning_en : item.lemma.meaning_tr;
  return (primary || secondary || '').trim();
}

function toArabicItem(question: ContextQuestion, lang: 'tr' | 'en'): SessionItem {
  return {
    mode: 'ar',
    lemma: question.lemma,
    verseKey: question.verseKey,
    surah: question.surah,
    ayah: question.ayah,
    text: question.text,
    position: question.position,
    surface: question.answer,
    answer: question.answer,
    options: question.options,
    meal:
      question.meal ??
      (lang === 'tr' ? question.mealTr || question.mealEn : question.mealEn || question.mealTr),
    mealHighlight: question.mealHighlight,
    hint: question.hint,
    mealBefore: null,
    mealAfter: null,
  };
}

function toReverseItem(question: ReverseContextQuestion): SessionItem {
  return {
    mode: 'tr',
    lemma: question.lemma,
    verseKey: question.verseKey,
    surah: question.surah,
    ayah: question.ayah,
    text: question.text,
    position: question.position,
    surface: question.surface,
    answer: question.answer,
    options: question.options,
    meal: question.meal,
    mealHighlight: null,
    hint: null,
    mealBefore: question.mealBefore,
    mealAfter: question.mealAfter,
  };
}

export function ContextScreen({ settings, onClose, onRoundComplete }: Props) {
  const styles = useStyles();
  const colors = useColors();
  const db = useSQLiteContext();
  const { t, lang } = useI18n();
  const [phase, setPhase] = useState<Phase>('intro');
  const [mode, setMode] = useState<ContextMode>('ar');
  const [items, setItems] = useState<SessionItem[]>([]);
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [loading, setLoading] = useState(false);
  const [noWords, setNoWords] = useState(false);

  const completeRef = useRef(onRoundComplete);
  useEffect(() => {
    completeRef.current = onRoundComplete;
  }, [onRoundComplete]);
  useEffect(() => {
    if (phase === 'summary') completeRef.current?.();
  }, [phase]);

  const start = async (nextMode: ContextMode) => {
    setLoading(true);
    setNoWords(false);
    setMode(nextMode);
    try {
      const loaded =
        nextMode === 'ar'
          ? (await buildContextQuestions(db, lang, settings.stage, 10)).map((question) =>
              toArabicItem(question, lang),
            )
          : (await buildReverseContextQuestions(db, lang, settings.stage, 10)).map(toReverseItem);
      setItems(loaded);
      setIndex(0);
      setSelected(null);
      setScore(0);
      setNoWords(loaded.length === 0);
      setPhase(loaded.length > 0 ? 'playing' : 'intro');
    } catch (error) {
      console.error('Tur hazırlanamadı:', error);
      setNoWords(true);
      setPhase('intro');
    } finally {
      setLoading(false);
    }
  };

  const choose = (option: string) => {
    if (selected != null) return;
    setSelected(option);
    if (option === items[index]?.answer) setScore((value) => value + 1);
  };

  const next = () => {
    if (index + 1 >= items.length) {
      setPhase('summary');
      return;
    }
    setIndex((value) => value + 1);
    setSelected(null);
  };

  if (loading) return <Loading label={t('loading_preparing')} />;

  if (phase === 'intro') {
    return (
      <ScrollView style={styles.screen} contentContainerStyle={styles.introContent}>
        {onClose ? (
          <Pressable onPress={onClose} hitSlop={10} accessibilityLabel={t('back')} style={styles.backButton}>
            <Ionicons name="chevron-back" size={20} color={colors.text} />
          </Pressable>
        ) : null}
        <View style={styles.introHead}>
          <View style={styles.introIcon}>
            <Ionicons name="reader-outline" size={30} color={colors.primary} />
          </View>
          <Text style={styles.introTitle}>{t('context_title')}</Text>
          <Text style={styles.introBody}>{t('context_intro')}</Text>
        </View>

        <Text style={styles.modeLabel}>{t('context_mode_label')}</Text>

        <Pressable
          onPress={() => start('ar')}
          style={({ pressed }) => [styles.modeCard, pressed && styles.pressed]}
        >
          <View style={styles.modeIcon}>
            <Ionicons name="language-outline" size={20} color={colors.primary} />
          </View>
          <View style={styles.modeMain}>
            <Text style={styles.modeTitle}>{t('context_mode_ar')}</Text>
            <Text style={styles.modeNote}>{t('context_mode_ar_note')}</Text>
          </View>
          <Ionicons name="play-circle" size={26} color={colors.primary} />
        </Pressable>

        <Pressable
          onPress={() => start('tr')}
          style={({ pressed }) => [styles.modeCard, pressed && styles.pressed]}
        >
          <View style={styles.modeIcon}>
            <Ionicons name="text-outline" size={20} color={colors.primary} />
          </View>
          <View style={styles.modeMain}>
            <Text style={styles.modeTitle}>{t('context_mode_tr')}</Text>
            <Text style={styles.modeNote}>{t('context_mode_tr_note')}</Text>
          </View>
          <Ionicons name="play-circle" size={26} color={colors.primary} />
        </Pressable>

        <Card style={styles.methodCard}>
          <View style={styles.methodRow}>
            <View style={styles.methodStep}>
              <Text style={styles.methodNumber}>1</Text>
            </View>
            <Text style={styles.methodText}>{t('context_how_1')}</Text>
          </View>
          <View style={styles.methodRow}>
            <View style={styles.methodStep}>
              <Text style={styles.methodNumber}>2</Text>
            </View>
            <Text style={styles.methodText}>{t('context_how_2')}</Text>
          </View>
          <View style={styles.methodRow}>
            <View style={styles.methodStep}>
              <Text style={styles.methodNumber}>3</Text>
            </View>
            <Text style={styles.methodText}>{t('context_how_3')}</Text>
          </View>
        </Card>

        <Text style={styles.introNote}>{t('context_intro_note')}</Text>
        {noWords ? <Text style={styles.introNote}>{t('context_no_words')}</Text> : null}
      </ScrollView>
    );
  }

  if (phase === 'summary') {
    const good = items.length > 0 && score / items.length >= 0.7;
    return (
      <ScrollView style={styles.screen} contentContainerStyle={styles.summaryWrap}>
        <View style={[styles.introIcon, good ? styles.goodIcon : styles.warnIcon]}>
          <Ionicons
            name={good ? 'trophy-outline' : 'refresh-outline'}
            size={30}
            color={good ? colors.primary : colors.warning}
          />
        </View>
        <Text style={styles.summaryMode}>
          {t(mode === 'ar' ? 'context_mode_ar' : 'context_mode_tr')}
        </Text>
        <Text style={styles.introTitle}>{t('context_score', { n: score, total: items.length })}</Text>
        <Text style={styles.introBody}>{good ? t('context_summary_good') : t('context_summary_try')}</Text>
        <Button label={t('context_again')} onPress={() => start(mode)} icon="refresh" style={styles.startButton} />
        <Button
          label={t('context_back')}
          onPress={() => {
            setPhase('intro');
            setNoWords(false);
          }}
          variant="ghost"
          style={styles.secondaryButton}
        />
      </ScrollView>
    );
  }

  const item = items[index];
  if (!item) {
    return (
      <ScrollView style={styles.screen} contentContainerStyle={styles.introContent}>
        <Text style={styles.introBody}>{t('context_no_words')}</Text>
      </ScrollView>
    );
  }

  const parts = clozeSplit(item.text, item.position);
  const meaning = meaningOf(item, lang);
  const isReverse = item.mode === 'tr';
  const isCorrect = selected === item.answer;
  const answered = selected != null;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.topRow}>
        <Pressable
          onPress={() => {
            setPhase('intro');
            setSelected(null);
          }}
          hitSlop={10}
          accessibilityLabel={t('back')}
          style={styles.backButton}
        >
          <Ionicons name="chevron-back" size={20} color={colors.text} />
        </Pressable>
        <Text style={styles.title}>{t('context_title')}</Text>
        <Text style={styles.counter}>
          {index + 1} / {items.length}
        </Text>
      </View>
      <ProgressBar value={index / items.length} />

      <Card style={styles.verseCard}>
        <View style={styles.verseHead}>
          <View style={styles.verseBadge}>
            <Ionicons name="book-outline" size={13} color={colors.primary} />
            <Text style={styles.verseBadgeText}>
              {t('context_verse', { surah: item.surah, ayah: item.ayah })}
            </Text>
          </View>
          <Text style={styles.verseKey}>{item.verseKey}</Text>
        </View>

        {isReverse ? (
          <>
            <ArabicText style={styles.verseText}>
              {parts ? (
                <>
                  {parts.before}{' '}
                  <Text style={styles.verseAnswer}>{parts.word}</Text>
                  {parts.after ? ` ${parts.after}` : ''}
                </>
              ) : (
                item.text
              )}
            </ArabicText>
            {item.lemma.translit ? (
              <Text style={styles.targetTranslit}>{item.lemma.translit}</Text>
            ) : null}
            <Text style={styles.mealLabel}>{t('context_meal')}</Text>
            <Text style={styles.reverseHint}>{t('context_reverse_hint')}</Text>
            <Text style={styles.mealText}>
              {item.mealBefore}
              {answered ? (
                <Text style={styles.mealAnswer}>{item.answer}</Text>
              ) : (
                <Text style={styles.mealBlank}>{t('context_blank')}</Text>
              )}
              {item.mealAfter}
            </Text>
          </>
        ) : (
          <>
            <ArabicText style={styles.verseText}>
              {parts ? (
                answered ? (
                  <>
                    {parts.before}{' '}
                    <Text style={styles.verseAnswer}>{parts.word}</Text>
                    {parts.after ? ` ${parts.after}` : ''}
                  </>
                ) : (
                  <>
                    {parts.before}{' '}
                    <Text style={styles.verseBlank}>{t('context_blank')}</Text>
                    {parts.after ? ` ${parts.after}` : ''}
                  </>
                )
              ) : (
                item.text
              )}
            </ArabicText>

            {item.meal ? (
              <Text style={styles.meal}>
                {item.mealHighlight ? (
                  <>
                    {item.meal.slice(0, item.mealHighlight.start)}
                    <Text style={styles.mealHighlight}>
                      {item.meal.slice(item.mealHighlight.start, item.mealHighlight.end)}
                    </Text>
                    {item.meal.slice(item.mealHighlight.end)}
                  </>
                ) : (
                  item.meal
                )}
              </Text>
            ) : (
              <Text style={styles.mealMuted}>{t('translation_missing')}</Text>
            )}
            {item.hint ? (
              <View style={styles.hintRow}>
                <Ionicons name="bulb-outline" size={14} color={colors.primary} />
                <Text style={styles.hintText}>
                  {t('context_hint')}: <Text style={styles.hintWord}>{item.hint}</Text>
                </Text>
              </View>
            ) : null}
          </>
        )}
      </Card>

      <Text style={styles.questionLabel}>{t('context_question')}</Text>

      <View style={styles.options}>
        {item.options.map((option) => {
          const isAnswer = option === item.answer;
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
              {isReverse ? (
                <Text
                  style={[
                    styles.optionTextTr,
                    showCorrect && styles.optionTextCorrect,
                    showWrong && styles.optionTextWrong,
                  ]}
                >
                  {option}
                </Text>
              ) : (
                <ArabicText
                  style={[
                    styles.optionText,
                    showCorrect && styles.optionTextCorrect,
                    showWrong && styles.optionTextWrong,
                  ]}
                >
                  {option}
                </ArabicText>
              )}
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
              {isCorrect ? t('context_correct') : t('context_wrong')}
            </Text>
          </View>
          {/* Arapça kelime kendi yazı tipiyle (metin yazı tipi eş aralıklı; Arapça harfleri ayırıyordu). */}
          <View style={styles.feedbackAnswerRow}>
            {feedbackParts(isReverse ? t('context_reverse_answer', { arabic: WORD_SLOT, meaning }) : t('context_answer', { word: WORD_SLOT, meaning })).map(
              (part, i) =>
                part === WORD_SLOT ? (
                  <ArabicText key={i} style={styles.feedbackArabic}>
                    {isReverse ? item.surface : item.lemma.arabic}
                  </ArabicText>
                ) : (
                  <Text key={i} style={styles.feedbackAnswer}>
                    {part}
                  </Text>
                ),
            )}
          </View>
          {item.lemma.translit ? (
            <Text style={styles.feedbackTranslit}>{item.lemma.translit}</Text>
          ) : null}
          <Button
            label={index + 1 >= items.length ? t('context_show_result') : t('context_next')}
            onPress={next}
            icon={index + 1 >= items.length ? 'trophy-outline' : 'arrow-forward'}
            style={styles.nextButton}
          />
        </View>
      ) : null}
    </ScrollView>
  );
}

const useStyles = makeStyles((colors) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.bg,
    },
    content: {
      padding: spacing.lg,
      paddingBottom: 120,
    },
    introContent: {
      padding: spacing.lg,
      paddingTop: spacing.xl,
      paddingBottom: 120,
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
    modeLabel: {
      marginBottom: spacing.sm,
      fontSize: 12,
      fontFamily: fonts.bold,
      letterSpacing: 1.2,
      textTransform: 'uppercase',
      color: colors.textMuted,
    },
    modeCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      backgroundColor: colors.surface,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      padding: spacing.md,
      marginBottom: spacing.sm,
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
      opacity: 0.85,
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
      paddingBottom: 120,
    },
    summaryMode: {
      marginBottom: spacing.xs,
      fontSize: 11,
      fontFamily: fonts.bold,
      letterSpacing: 1,
      textTransform: 'uppercase',
      color: colors.textMuted,
    },
    topRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      marginBottom: spacing.sm,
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
      fontSize: 22,
      fontFamily: fonts.display,
      color: colors.text,
    },
    counter: {
      fontSize: 13,
      fontFamily: fonts.bold,
      color: colors.textMuted,
    },
    verseCard: {
      marginTop: spacing.lg,
      backgroundColor: colors.surfaceAlt,
      borderColor: colors.accentSoft,
    },
    verseHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    verseBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: colors.primarySoft,
      borderRadius: radius.pill,
      paddingHorizontal: 9,
      paddingVertical: 4,
    },
    verseBadgeText: {
      fontSize: 11,
      fontFamily: fonts.bold,
      color: colors.primary,
    },
    verseKey: {
      fontSize: 11,
      fontFamily: fonts.semibold,
      color: colors.textMuted,
    },
    targetRow: {
      marginTop: spacing.md,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.sm,
    },
    targetWord: {
      fontSize: 30,
      fontFamily: fonts.regular,
      lineHeight: 52,
      color: colors.primary,
    },
    targetTranslit: {
      fontSize: 12,
      fontFamily: fonts.regular,
      color: colors.textMuted,
    },
    verseText: {
      marginTop: spacing.sm,
      fontSize: 27,
      fontFamily: fonts.regular,
      lineHeight: 50,
      textAlign: 'right',
      color: colors.text,
    },
    verseBlank: {
      color: colors.accent,
      fontFamily: fonts.bold,
    },
    // Arapça vurguda yazı tipi değişmez (Abay hattı korunur); yalnızca kalınlık.
    verseAnswer: {
      color: colors.primary,
      fontWeight: '700',
    },
    hintRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      marginTop: spacing.sm,
    },
    hintText: {
      flex: 1,
      fontSize: 13,
      fontFamily: fonts.regular,
      color: colors.textMuted,
    },
    hintWord: {
      fontFamily: fonts.bold,
      color: colors.text,
    },
    mealHighlight: {
      fontFamily: fonts.bold,
      color: colors.text,
    },
    meal: {
      marginTop: spacing.sm,
      fontSize: 13,
      fontFamily: fonts.regular,
      lineHeight: 20,
      color: colors.textMuted,
    },
    mealMuted: {
      marginTop: spacing.sm,
      fontFamily: fonts.italic,
      color: colors.textMuted,
    },
    mealLabel: {
      marginTop: spacing.md,
      fontSize: 11,
      fontFamily: fonts.bold,
      letterSpacing: 1,
      textTransform: 'uppercase',
      color: colors.textMuted,
    },
    mealText: {
      marginTop: spacing.xs,
      fontSize: 15,
      fontFamily: fonts.regular,
      lineHeight: 23,
      color: colors.text,
    },
    reverseHint: {
      marginTop: 2,
      fontSize: 11,
      fontFamily: fonts.regular,
      lineHeight: 16,
      color: colors.textMuted,
    },
    mealBlank: {
      color: colors.accent,
      fontFamily: fonts.bold,
    },
    mealAnswer: {
      color: colors.primary,
      fontFamily: fonts.bold,
    },
    questionLabel: {
      marginTop: spacing.lg,
      marginBottom: spacing.sm,
      fontSize: 12,
      fontFamily: fonts.bold,
      letterSpacing: 1.2,
      textTransform: 'uppercase',
      color: colors.textMuted,
      textAlign: 'center',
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
      fontSize: 24,
      fontFamily: fonts.regular,
      lineHeight: 44,
      textAlign: 'right',
      color: colors.text,
    },
    optionTextTr: {
      flex: 1,
      fontSize: 15,
      fontFamily: fonts.regular,
      lineHeight: 22,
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
    feedbackAnswerRow: {
      marginTop: spacing.sm,
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      columnGap: 6,
    },
    feedbackArabic: {
      fontSize: 22,
      lineHeight: 36,
      color: colors.text,
    },
    feedbackAnswer: {
      fontSize: 15,
      fontFamily: fonts.regular,
      lineHeight: 22,
      color: colors.text,
    },
    feedbackTranslit: {
      marginTop: 2,
      fontSize: 12,
      fontFamily: fonts.regular,
      color: colors.textMuted,
    },
    nextButton: {
      marginTop: spacing.md,
    },
  }),
);
