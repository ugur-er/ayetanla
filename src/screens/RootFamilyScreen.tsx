import React, { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useI18n } from '../i18n';
import { fonts, makeStyles, radius, spacing, useColors } from '../theme';
import { ArabicText, Button, Card, Loading, ProgressBar, isolateRtl } from '../components/ui';
import { HighlightedMeal } from '../components/HighlightedMeal';
import {
  buildRootQuestions,
  clozeSplit,
  type RootFamilyMember,
  type RootQuestion,
  type Settings,
} from '../db';

type Props = {
  settings: Settings;
  onClose: () => void;
  /** Pekiştirme turu olarak açıldıysa özet ekranında çağrılır. */
  onRoundComplete?: () => void;
  /** Görevden açıldı: kökler yalnızca destedeki kelimelerden seçilir. */
  deckOnly?: boolean;
};

type Phase = 'intro' | 'playing' | 'summary';

interface Segment {
  text: string;
  strong: boolean;
}

const ARABIC_MARK = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/;

function normalizeLetter(ch: string): string {
  if (ch === 'أ' || ch === 'إ' || ch === 'آ' || ch === 'ٱ' || ch === 'ء') return 'ا';
  if (ch === 'ى' || ch === 'ئ') return 'ي';
  if (ch === 'ؤ') return 'و';
  if (ch === 'ة') return 'ه';
  return ch;
}

const WEAK_LETTERS = new Set(['ا', 'و', 'ي']);

function letterMatches(letter: string, target: string): boolean {
  if (WEAK_LETTERS.has(target)) return WEAK_LETTERS.has(letter);
  return letter === target;
}

/** Kelimeyi, kök harfleri vurgulanacak parçalara böler. */
function rootSegments(word: string, root: string | null): Segment[] {
  if (!root) return [{ text: word, strong: false }];
  const targets = root
    .split('-')
    .map((part) => normalizeLetter(part.trim()))
    .filter(Boolean);
  if (targets.length === 0) return [{ text: word, strong: false }];

  const letters: { char: string; start: number; end: number }[] = [];
  const matchLetters: { char: string; base: number }[] = [];
  let i = 0;
  while (i < word.length) {
    const ch = word[i];
    if (ARABIC_MARK.test(ch)) {
      i += 1;
      continue;
    }
    let end = i + 1;
    let marks = '';
    while (end < word.length && ARABIC_MARK.test(word[end])) {
      marks += word[end];
      end += 1;
    }
    letters.push({ char: normalizeLetter(ch), start: i, end });
    const base = letters.length - 1;
    matchLetters.push({ char: normalizeLetter(ch), base });
    // Şedde, harfi ikizleştirir: رَبِّ içindeki ب gibi.
    if (marks.includes('\u0651')) {
      matchLetters.push({ char: normalizeLetter(ch), base });
    }
    i = end;
  }

  const matched = new Array<boolean>(letters.length).fill(false);
  let cursor = 0;
  for (const target of targets) {
    let found = -1;
    for (let j = cursor; j < matchLetters.length; j += 1) {
      if (letterMatches(matchLetters[j].char, target)) {
        found = j;
        break;
      }
    }
    if (found < 0) return [{ text: word, strong: false }];
    matched[matchLetters[found].base] = true;
    cursor = found + 1;
  }

  // Şedde/ikizleşen harfleri de kök vurgusuna dâhil et (ör. ٱللَّه).
  for (let position = 0; position < letters.length; position += 1) {
    if (!matched[position]) continue;
    let before = position - 1;
    while (before >= 0 && letters[before].char === letters[position].char) {
      matched[before] = true;
      before -= 1;
    }
    let after = position + 1;
    while (after < letters.length && letters[after].char === letters[position].char) {
      matched[after] = true;
      after += 1;
    }
  }

  const segments: Segment[] = [];
  letters.forEach((letter, position) => {
    const text = word.slice(letter.start, letter.end);
    const strong = matched[position];
    const last = segments[segments.length - 1];
    if (last && last.strong === strong) {
      last.text += text;
    } else {
      segments.push({ text, strong });
    }
  });
  return segments;
}

function familyMeaning(member: RootFamilyMember, lang: 'tr' | 'en'): string {
  const primary = lang === 'tr' ? member.meaning_tr : member.meaning_en;
  const secondary = lang === 'tr' ? member.meaning_en : member.meaning_tr;
  return (primary || secondary || '').trim();
}

function lemmaMeaning(question: RootQuestion, lang: 'tr' | 'en'): string {
  const primary = lang === 'tr' ? question.lemma.meaning_tr : question.lemma.meaning_en;
  const secondary = lang === 'tr' ? question.lemma.meaning_en : question.lemma.meaning_tr;
  return (primary || secondary || '').trim();
}

export function RootFamilyScreen({ settings, onClose, onRoundComplete, deckOnly = false }: Props) {
  const styles = useStyles();
  const colors = useColors();
  const db = useSQLiteContext();
  const { t, lang } = useI18n();
  const insets = useSafeAreaInsets();
  const [phase, setPhase] = useState<Phase>('intro');
  const [questions, setQuestions] = useState<RootQuestion[]>([]);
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

  const start = async () => {
    setLoading(true);
    setNoWords(false);
    try {
      const loaded = await buildRootQuestions(db, lang, settings.stage, 10, { deckOnly });
      setQuestions(loaded);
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
    if (option === questions[index]?.answer) setScore((value) => value + 1);
  };

  const next = () => {
    if (index + 1 >= questions.length) {
      setPhase('summary');
      return;
    }
    setIndex((value) => value + 1);
    setSelected(null);
  };

  if (loading) return <Loading label={t('loading_preparing')} />;

  if (phase === 'intro') {
    return (
      <View style={[styles.screen, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <View style={styles.header}>
          <Pressable onPress={onClose} hitSlop={10} style={styles.iconButton}>
            <Ionicons name="chevron-back" size={20} color={colors.text} />
          </Pressable>
          <Text style={styles.headerTitle}>{t('roots_title')}</Text>
        </View>
        <ScrollView contentContainerStyle={styles.introContent} showsVerticalScrollIndicator={false}>
          <View style={styles.introHead}>
            <View style={styles.introIcon}>
              <Ionicons name="git-network-outline" size={30} color={colors.primary} />
            </View>
            <Text style={styles.introBody}>{t('roots_intro')}</Text>
          </View>

          <Card style={styles.methodCard}>
            <View style={styles.methodRow}>
              <View style={styles.methodStep}>
                <Text style={styles.methodNumber}>1</Text>
              </View>
              <Text style={styles.methodText}>{t('roots_how_1')}</Text>
            </View>
            <View style={styles.methodRow}>
              <View style={styles.methodStep}>
                <Text style={styles.methodNumber}>2</Text>
              </View>
              <Text style={styles.methodText}>{t('roots_how_2')}</Text>
            </View>
            <View style={styles.methodRow}>
              <View style={styles.methodStep}>
                <Text style={styles.methodNumber}>3</Text>
              </View>
              <Text style={styles.methodText}>{t('roots_how_3')}</Text>
            </View>
          </Card>

          <Text style={styles.introNote}>{t('roots_intro_note')}</Text>
          {noWords ? <Text style={styles.introNote}>{t('roots_no_words')}</Text> : null}
          <Button label={t('roots_start')} onPress={start} icon="play" style={styles.startButton} />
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
          <Text style={styles.headerTitle}>{t('roots_title')}</Text>
        </View>
        <ScrollView contentContainerStyle={styles.summaryWrap} showsVerticalScrollIndicator={false}>
          <View style={[styles.introIcon, good ? styles.goodIcon : styles.warnIcon]}>
            <Ionicons
              name={good ? 'trophy-outline' : 'refresh-outline'}
              size={30}
              color={good ? colors.primary : colors.warning}
            />
          </View>
          <Text style={styles.introTitle}>{t('roots_score', { n: score, total: questions.length })}</Text>
          <Text style={styles.introBody}>{good ? t('roots_summary_good') : t('roots_summary_try')}</Text>
          <Button label={t('roots_again')} onPress={start} icon="refresh" style={styles.startButton} />
          <Button label={t('roots_back')} onPress={onClose} variant="ghost" style={styles.secondaryButton} />
        </ScrollView>
      </View>
    );
  }

  const question = questions[index];
  if (!question) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <ScrollView contentContainerStyle={styles.introContent}>
          <Text style={styles.introBody}>{t('roots_no_words')}</Text>
        </ScrollView>
      </View>
    );
  }

  const answered = selected != null;
  const isCorrect = selected === question.answer;
  const meaning = lemmaMeaning(question, lang);
  const segments = rootSegments(question.lemma.arabic, question.root);
  const verseSplit =
    question.verse?.position != null ? clozeSplit(question.verse.text, question.verse.position) : null;

  return (
    <View style={[styles.screen, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <View style={styles.header}>
        <Pressable onPress={onClose} hitSlop={10} style={styles.iconButton}>
          <Ionicons name="chevron-back" size={20} color={colors.text} />
        </Pressable>
        <Text style={styles.headerTitle}>{t('roots_title')}</Text>
        <Text style={styles.counter}>
          {index + 1} / {questions.length}
        </Text>
      </View>
      <ProgressBar value={index / questions.length} style={styles.progress} />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Card style={styles.promptCard}>
          <Text style={styles.promptLabel}>{t('roots_root_label')}</Text>
          <ArabicText style={styles.rootText}>{question.root}</ArabicText>
          <Text style={styles.promptHint}>{t('roots_family_count', { n: question.familyCount })}</Text>

          {question.kind === 'core' ? (
            <View style={styles.anchors}>
              <Text style={styles.anchorLabel}>{t('roots_examples')}</Text>
              {question.family.slice(0, 4).map((member, position) => (
                <ArabicText key={`${member.arabic}-${position}`} style={styles.anchorArabic}>
                  {member.arabic}
                </ArabicText>
              ))}
            </View>
          ) : (
            <View style={styles.targetWrap}>
              <Text style={styles.promptMeaning}>{lemmaMeaning(question, lang)}</Text>
              {question.lemma.translit ? (
                <Text style={styles.wordTranslit}>{question.lemma.translit}</Text>
              ) : null}
            </View>
          )}
        </Card>

        <Text style={styles.questionLabel}>
          {t(question.kind === 'core' ? 'roots_prompt_core' : 'roots_prompt_word')}
        </Text>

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
                {question.kind === 'core' ? (
                  <Text
                    style={[
                      styles.optionMeaning,
                      showCorrect && styles.optionTextCorrect,
                      showWrong && styles.optionTextWrong,
                    ]}
                  >
                    {option}
                  </Text>
                ) : (
                  <ArabicText
                    style={[
                      styles.optionWord,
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
                {isCorrect ? t('roots_correct') : t('roots_wrong')}
              </Text>
            </View>

            <View style={styles.answerRow}>
              <ArabicText style={styles.answerWord}>
                {segments.map((segment, position) => (
                  <Text key={position} style={segment.strong ? styles.rootLetter : undefined}>
                    {segment.text}
                  </Text>
                ))}
              </ArabicText>
              <Text style={styles.answerMeaning}>{meaning || '—'}</Text>
            </View>

            <Text style={styles.feedbackRoot}>
              {t('roots_answer_root', { root: isolateRtl(question.root) })}
            </Text>
            {question.kind === 'word' ? (
              <Text style={styles.feedbackRoot}>
                {t('roots_core_label', { core: question.core })}
              </Text>
            ) : null}

            {question.verse ? (
              <View style={styles.verseBlock}>
                <Text style={styles.familyLabel}>{t('roots_verse_label')}</Text>
                <ArabicText style={styles.verseText}>
                  {verseSplit ? (
                    <>
                      {verseSplit.before ? `${verseSplit.before} ` : ''}
                      <Text style={styles.verseWord}>{verseSplit.word}</Text>
                      {verseSplit.after ? ` ${verseSplit.after}` : ''}
                    </>
                  ) : (
                    question.verse.text
                  )}
                </ArabicText>
                <HighlightedMeal
                  style={styles.verseMeal}
                  meal={question.verse.meal}
                  span={question.verse.mealHighlight}
                />
              </View>
            ) : null}

            {question.family.length > 0 ? (
              <View style={styles.family}>
                <Text style={styles.familyLabel}>{t('roots_family')}</Text>
                {question.family.map((member, position) => {
                  const isTarget = member.arabic === question.lemma.arabic;
                  return (
                    <View
                      key={`${member.arabic}-${position}`}
                      style={[styles.familyRow, isTarget && styles.familyRowTarget]}
                    >
                      <Text style={[styles.familyMeaning, isTarget && styles.familyMeaningTarget]}>
                        {familyMeaning(member, lang)}
                      </Text>
                      <ArabicText style={[styles.familyArabic, isTarget && styles.familyArabicTarget]}>
                        {member.arabic}
                      </ArabicText>
                    </View>
                  );
                })}
              </View>
            ) : null}

            <Button
              label={index + 1 >= questions.length ? t('roots_show_result') : t('roots_next')}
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
    promptCard: {
      marginTop: spacing.lg,
      alignItems: 'center',
      backgroundColor: colors.surfaceAlt,
      borderColor: colors.accentSoft,
      paddingVertical: spacing.xl,
    },
    promptLabel: {
      fontSize: 11,
      fontFamily: fonts.bold,
      letterSpacing: 1,
      textTransform: 'uppercase',
      color: colors.textMuted,
    },
    rootText: {
      marginTop: spacing.sm,
      fontSize: 40,
      fontFamily: fonts.regular,
      lineHeight: 64,
      color: colors.primary,
      textAlign: 'center',
    },
    promptHint: {
      marginTop: spacing.xs,
      fontSize: 12,
      fontFamily: fonts.regular,
      color: colors.textMuted,
    },
    wordTranslit: {
      fontFamily: fonts.italic,
      color: colors.textMuted,
    },
    questionLabel: {
      marginTop: spacing.lg,
      marginBottom: spacing.sm,
      fontSize: 14,
      fontFamily: fonts.bold,
      color: colors.text,
      textAlign: 'center',
    },
    options: {
      gap: spacing.sm,
    },
    option: {
      minHeight: 58,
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
    anchors: {
      alignSelf: 'stretch',
      marginTop: spacing.md,
      paddingTop: spacing.md,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      gap: 6,
    },
    anchorLabel: {
      fontSize: 11,
      fontFamily: fonts.bold,
      letterSpacing: 1,
      textTransform: 'uppercase',
      color: colors.textMuted,
      marginBottom: 2,
      textAlign: 'center',
    },
    anchorArabic: {
      fontSize: 20,
      lineHeight: 34,
      color: colors.text,
    },
    targetWrap: {
      alignSelf: 'stretch',
      marginTop: spacing.md,
      paddingTop: spacing.md,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      alignItems: 'center',
    },
    optionMeaning: {
      flex: 1,
      fontSize: 16,
      lineHeight: 23,
      fontFamily: fonts.semibold,
      color: colors.text,
    },
    optionWord: {
      flex: 1,
      fontSize: 24,
      fontFamily: fonts.regular,
      lineHeight: 44,
      textAlign: 'right',
      color: colors.text,
    },
    promptMeaning: {
      marginTop: spacing.sm,
      fontSize: 24,
      lineHeight: 32,
      fontFamily: fonts.display,
      color: colors.text,
      textAlign: 'center',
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
    answerRow: {
      marginTop: spacing.md,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.md,
    },
    answerWord: {
      fontSize: 26,
      fontFamily: fonts.regular,
      lineHeight: 46,
      color: colors.text,
      flexShrink: 1,
    },
    rootLetter: {
      color: colors.accent,
      fontWeight: '700',
    },
    answerMeaning: {
      flex: 1,
      fontSize: 15,
      fontFamily: fonts.regular,
      lineHeight: 22,
      color: colors.text,
      textAlign: 'right',
    },
    feedbackRoot: {
      marginTop: 6,
      fontSize: 12,
      fontFamily: fonts.semibold,
      color: colors.textMuted,
    },
    verseBlock: {
      marginTop: spacing.md,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      paddingTop: spacing.md,
      gap: 6,
    },
    verseText: {
      fontSize: 22,
      fontFamily: fonts.regular,
      lineHeight: 40,
      color: colors.text,
      textAlign: 'right',
    },
    // Arapça vurguda yazı tipi değişmez (Abay hattı korunur); yalnızca kalınlık.
    verseWord: {
      color: colors.primary,
      fontWeight: '700',
    },
    verseMeal: {
      fontSize: 13,
      fontFamily: fonts.regular,
      lineHeight: 20,
      color: colors.textMuted,
    },
    family: {
      marginTop: spacing.md,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      paddingTop: spacing.md,
      gap: 6,
    },
    familyLabel: {
      fontSize: 11,
      fontFamily: fonts.bold,
      letterSpacing: 1,
      textTransform: 'uppercase',
      color: colors.textMuted,
      marginBottom: 2,
    },
    familyRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.md,
    },
    familyMeaning: {
      flex: 1,
      fontSize: 13,
      fontFamily: fonts.regular,
      color: colors.textMuted,
    },
    familyArabic: {
      fontSize: 20,
      lineHeight: 34,
      color: colors.text,
    },
    familyRowTarget: {
      backgroundColor: colors.accentSoft,
      borderRadius: radius.sm,
      paddingHorizontal: spacing.sm,
      paddingVertical: 4,
    },
    familyMeaningTarget: {
      color: colors.text,
      fontFamily: fonts.bold,
    },
    familyArabicTarget: {
      color: colors.accent,
      fontWeight: '800',
    },
    nextButton: {
      marginTop: spacing.lg,
    },
  }),
);
