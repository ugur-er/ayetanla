import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useI18n } from '../i18n';
import { fonts, makeStyles, radius, spacing, useColors, type Palette } from '../theme';
import { ArabicText, Pill, ProgressBar, isolateRtl } from '../components/ui';
import { useArabicFont } from '../arabic-script';
import { HighlightedMeal } from '../components/HighlightedMeal';
import { mealWithHighlight } from '../meal-highlight';
import {
  applyGrade,
  clozePosition,
  clozeSplit,
  drawNewItems,
  getExampleVerse,
  markLearned,
  type ExampleVerse,
  type Settings,
  type StudyItem,
} from '../db';
import { previewIntervals, Rating, type Grade } from '../srs';
import { categoryLabel } from '../labels';

type Props = {
  items: StudyItem[];
  settings: Settings;
  /** Bu oturumda "Gün tamam" için kaç kart puanlanmalı (0: gösterme). */
  minRemaining?: number;
  onClose: () => void;
};

const ratingColors = (colors: Palette): Record<number, { bg: string; fg: string }> => ({
  [Rating.Again]: { bg: colors.dangerSoft, fg: colors.dangerStrong },
  [Rating.Hard]: { bg: colors.warningSoft, fg: colors.warning },
  [Rating.Good]: { bg: colors.primary, fg: colors.onPrimary },
  [Rating.Easy]: { bg: colors.infoSoft, fg: colors.info },
});

function splitVerse(text: string, surface: string): [string, string, string] | null {
  const word = surface.trim();
  if (!word) return null;
  const idx = text.indexOf(word);
  if (idx < 0) return null;
  return [text.slice(0, idx), word, text.slice(idx + word.length)];
}

/**
 * Örnek âyette kelimenin kendisi: önce kelimenin âyetteki sırasıyla (aynı
 * kelime âyette iki kez geçse de doğru olanı), olmazsa metinde arayarak.
 */
function exampleParts(example: ExampleVerse): [string, string, string] | null {
  const position = clozePosition(example);
  const split = position == null ? null : clozeSplit(example.text_uthmani, position);
  if (split && split.word === example.surface.trim()) {
    return [split.before ? `${split.before} ` : '', split.word, split.after ? ` ${split.after}` : ''];
  }
  return splitVerse(example.text_uthmani, example.surface);
}

/**
 * Kart puanlanınca günün görev sayacını artırır mı? Yeni kelimeler ve bugün
 * henüz tekrarlanmamış kartlar sayılır; bugün çalışılıp kısa aralıkla geri
 * gelen kartlar ek pratiktir.
 */
function countsForQuest(item: StudyItem): boolean {
  if (item.isNew || !item.card.last_review) return true;
  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return item.card.last_review < startOfDay.toISOString();
}

export function ReviewScreen({ items, settings, minRemaining = 0, onClose }: Props) {
  const styles = useStyles();
  const arabicFont = useArabicFont();
  const colors = useColors();
  const db = useSQLiteContext();
  const { t, lang } = useI18n();
  const insets = useSafeAreaInsets();
  const [sessionItems, setSessionItems] = useState<StudyItem[]>(items);
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [done, setDone] = useState(false);
  const [example, setExample] = useState<ExampleVerse | null>(null);
  const [busy, setBusy] = useState(false);
  const [reviewedCount, setReviewedCount] = useState(0);
  const [learnedCount, setLearnedCount] = useState(0);
  const [gradedIds, setGradedIds] = useState<Set<string>>(() => new Set());
  const [milestone, setMilestone] = useState(false);
  const [questGraded, setQuestGraded] = useState(0);

  const item = sessionItems[index];
  const isGraded = item ? gradedIds.has(item.lemma.id) : false;
  const previews = useMemo(
    () => (item ? previewIntervals(item.card, new Date(), lang) : {}),
    [item, lang],
  );

  useEffect(() => {
    if (!item) return;
    let cancelled = false;
    getExampleVerse(db, item.lemma.id).then((row) => {
      if (!cancelled) setExample(row);
    });
    return () => {
      cancelled = true;
    };
  }, [db, item]);

  const meaning = item ? (lang === 'tr' ? item.lemma.meaning_tr : item.lemma.meaning_en) : null;
  const fallbackMeaning = item ? (lang === 'tr' ? item.lemma.meaning_en : item.lemma.meaning_tr) : null;
  const verseParts = example ? exampleParts(example) : null;
  const exampleMeal = example ? mealWithHighlight(example, lang) : null;

  const goTo = (next: number, nextGraded?: boolean) => {
    const target = sessionItems[next];
    if (!target) return;
    setIndex(next);
    setRevealed(nextGraded ?? gradedIds.has(target.lemma.id));
    setExample(null);
  };

  const goPrevious = () => {
    if (index > 0) goTo(index - 1);
  };

  const goNext = () => {
    if (index + 1 >= sessionItems.length) {
      setDone(true);
      return;
    }
    goTo(index + 1);
  };

  const grade = async (rating: Grade) => {
    if (busy || !item) return;
    setBusy(true);
    try {
      await applyGrade(db, item.card, rating, new Date());
      const counts = !gradedIds.has(item.lemma.id) && countsForQuest(item);
      setGradedIds((prev) => new Set(prev).add(item.lemma.id));
      setReviewedCount((count) => count + 1);
      if (counts) {
        const next = questGraded + 1;
        setQuestGraded(next);
        // Günün asgarisine ulaşıldı: oturum sürüyorsa kısa ve sakin bir not.
        if (minRemaining > 0 && next === minRemaining && index + 1 < sessionItems.length) {
          setMilestone(true);
          setTimeout(() => setMilestone(false), 4000);
        }
      }
      if (index + 1 >= sessionItems.length) {
        setDone(true);
      } else {
        const nextItem = sessionItems[index + 1];
        goTo(index + 1, gradedIds.has(nextItem.lemma.id));
      }
    } finally {
      setBusy(false);
    }
  };

  /** Kartı SRS'ten çıkarıp “Öğrendim” listesine taşır; günlük tekrarda bir daha çıkmaz. */
  const learnWord = async () => {
    if (busy || !item) return;
    setBusy(true);
    try {
      await markLearned(db, item.lemma.id);
      let next = sessionItems.filter((row) => row.lemma.id !== item.lemma.id);
      // Henüz çalışılmamış yeni bir kelime "Öğrendim" denirse günün yeni
      // kelime hedefi eksik kalmasın: yerine sıradaki kelimeyi ekle.
      if (item.isNew && !gradedIds.has(item.lemma.id)) {
        try {
          const extra = await drawNewItems(
            db,
            settings,
            1,
            new Date(),
            next.map((row) => row.lemma.id),
          );
          next = [...next, ...extra];
        } catch (error) {
          console.warn('Yedek kelime eklenemedi:', error);
        }
      }
      setSessionItems(next);
      setLearnedCount((count) => count + 1);
      setRevealed(false);
      setExample(null);
      if (next.length === 0 || index >= next.length) {
        setDone(true);
      }
    } finally {
      setBusy(false);
    }
  };

  // Son kart "Öğrendim" ile çıkarıldığında da özet ekranı gösterilir;
  // aksi halde sayfa boş kalıyordu.
  if (done || !item) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top + spacing.xl, paddingBottom: insets.bottom + spacing.lg }]}>
        <View style={styles.doneWrap}>
          <View style={styles.doneIcon}>
            <Ionicons name="checkmark" size={34} color={colors.onPrimary} />
          </View>
          <Text style={styles.doneTitle}>{t('session_done')}</Text>
          <Text style={styles.doneBody}>{t('graded', { n: reviewedCount })}</Text>
          {learnedCount > 0 ? (
            <Text style={styles.doneLearned}>{t('session_learned', { n: learnedCount })}</Text>
          ) : null}
          <Pressable onPress={onClose} style={styles.doneButton}>
            <Text style={styles.doneButtonText}>{t('back_home')}</Text>
          </Pressable>
          {sessionItems.length > 0 ? (
            <Pressable
              onPress={() => {
                setDone(false);
                setRevealed(true);
                setExample(null);
                setIndex(sessionItems.length - 1);
              }}
              style={styles.browseButton}
            >
              <Ionicons name="albums-outline" size={16} color={colors.textMuted} />
              <Text style={styles.browseButtonText}>{t('review_browse')}</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top + spacing.sm, paddingBottom: insets.bottom }]}>
      <View style={styles.topBar}>
        <Pressable
          onPress={goPrevious}
          disabled={index === 0}
          hitSlop={10}
          accessibilityLabel={t('review_previous')}
          style={[styles.navButton, index === 0 && styles.navButtonDisabled]}
        >
          <Ionicons name="chevron-back" size={20} color={colors.textMuted} />
        </Pressable>
        <Pressable onPress={onClose} hitSlop={10} style={styles.closeButton}>
          <Ionicons name="close" size={20} color={colors.textMuted} />
        </Pressable>
        <View style={styles.progressWrap}>
          <View style={styles.progressLabels}>
            <Text style={styles.progressTitle}>{t('review_title')}</Text>
            <Text style={styles.progressCount}>
              {index + 1} / {sessionItems.length}
            </Text>
          </View>
          <ProgressBar value={(index + (revealed ? 0.5 : 0)) / sessionItems.length} />
        </View>
      </View>

      {milestone ? (
        <View style={styles.milestone}>
          <Ionicons name="checkmark-circle" size={16} color={colors.primary} />
          <Text style={styles.milestoneText}>{t('review_min_reached')}</Text>
        </View>
      ) : null}

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Pressable onPress={() => setRevealed(true)} style={styles.card}>
          <View style={styles.cardTop}>
            <Pill label={item.isNew ? t('new_word') : t('review_word')} tone={item.isNew ? 'gold' : 'green'} />
            <Pill label={categoryLabel(item.lemma.category, t)} />
          </View>

          <ArabicText style={styles.cardArabic}>{item.lemma.arabic}</ArabicText>
          <Text style={styles.cardTranslit}>{item.lemma.translit ?? ''}</Text>

          {!revealed ? (
            <View style={styles.revealHint}>
              <Ionicons name="eye-outline" size={18} color={colors.textMuted} />
              <Text style={styles.revealHintText}>{t('tap_to_reveal')}</Text>
            </View>
          ) : (
            <View style={styles.answer}>
              <Text style={styles.meaning}>{meaning || fallbackMeaning || '—'}</Text>
              {lang === 'tr' && item.lemma.familiar_kind && item.lemma.familiar_tr ? (
                <View style={[styles.hint, item.lemma.familiar_kind === 'yanlis' && styles.hintWarn]}>
                  <Ionicons
                    name={item.lemma.familiar_kind === 'yanlis' ? 'alert-circle-outline' : 'link-outline'}
                    size={14}
                    color={item.lemma.familiar_kind === 'yanlis' ? colors.dangerStrong : colors.primary}
                  />
                  <Text style={[styles.hintText, item.lemma.familiar_kind === 'yanlis' && styles.hintTextWarn]}>
                    {t(`hint_${item.lemma.familiar_kind}`, { w: item.lemma.familiar_tr })}
                  </Text>
                </View>
              ) : null}
              <Text style={styles.meta}>
                {item.lemma.root ? `${t('root')}: ${isolateRtl(item.lemma.root)}  ·  ` : ''}
                {item.lemma.occurrences} {t('occurrences')}
              </Text>

              {example ? (
                <View style={styles.example}>
                  <Text style={styles.exampleLabel}>{t('example_verse')}</Text>
                  <Text style={[styles.exampleArabic, arabicFont]}>
                    {verseParts ? (
                      <>
                        {verseParts[0]}
                        <Text style={styles.exampleHighlight}>{verseParts[1]}</Text>
                        {verseParts[2]}
                      </>
                    ) : (
                      example.text_uthmani
                    )}
                  </Text>
                  <HighlightedMeal
                    style={styles.exampleMeal}
                    meal={exampleMeal?.meal ?? ''}
                    span={exampleMeal?.highlight ?? null}
                  />
                  <Text style={styles.exampleRef}>
                    {example.verse_key.replace(':', ' : ')}
                  </Text>
                </View>
              ) : null}
            </View>
          )}
        </Pressable>

        <Text style={styles.footnote}>
          {settings.stage} · {t('settings_stage')}
        </Text>
      </ScrollView>

      {isGraded ? (
        <View style={styles.gradedFooter}>
          <Text style={styles.gradedNote}>{t('review_graded_note')}</Text>
          <Pressable
            onPress={goNext}
            style={({ pressed }) => [styles.continueButton, { opacity: pressed ? 0.8 : 1 }]}
          >
            <Text style={styles.continueButtonText}>{t('review_continue')}</Text>
            <Ionicons name="arrow-forward" size={16} color={colors.onPrimary} />
          </Pressable>
        </View>
      ) : revealed ? (
        <>
          <Pressable
            disabled={busy}
            onPress={learnWord}
            style={({ pressed }) => [styles.learnButton, { opacity: pressed || busy ? 0.7 : 1 }]}
          >
            <Ionicons name="checkmark-done-outline" size={16} color={colors.primary} />
            <Text style={styles.learnButtonText}>{t('mark_learned')}</Text>
          </Pressable>
          <View style={styles.ratingRow}>
          {([Rating.Again, Rating.Hard, Rating.Good, Rating.Easy] as Grade[]).map((rating) => {
            const palette = ratingColors(colors)[rating];
            const label =
              rating === Rating.Again ? t('again') : rating === Rating.Hard ? t('hard') : rating === Rating.Good ? t('good') : t('easy');
            return (
              <Pressable
                key={rating}
                disabled={busy}
                onPress={() => grade(rating)}
                style={({ pressed }) => [
                  styles.ratingButton,
                  { backgroundColor: palette.bg, opacity: pressed || busy ? 0.75 : 1 },
                ]}
              >
                <Text style={[styles.ratingLabel, { color: palette.fg }]}>{label}</Text>
                <Text style={[styles.ratingInterval, { color: palette.fg }]}>{previews[rating] ?? '—'}</Text>
              </Pressable>
            );
          })}
          </View>
        </>
      ) : (
        <View style={styles.bottomHint}>
          <Text style={styles.bottomHintText}>{t('tap_to_reveal')}</Text>
        </View>
      )}
    </View>
  );
}

const useStyles = makeStyles((colors) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.bg,
    },
    topBar: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: spacing.lg,
      gap: spacing.md,
    },
    closeButton: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    navButton: {
      width: 32,
      height: 36,
      alignItems: 'center',
      justifyContent: 'center',
    },
    navButtonDisabled: {
      opacity: 0.3,
    },
    hint: {
      marginTop: spacing.sm,
      alignSelf: 'center',
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: spacing.md,
      paddingVertical: 6,
      borderRadius: radius.pill,
      backgroundColor: colors.primarySoft,
    },
    hintWarn: {
      backgroundColor: colors.dangerSoft,
    },
    hintText: {
      fontSize: 12,
      fontFamily: fonts.bold,
      color: colors.primary,
    },
    hintTextWarn: {
      color: colors.dangerStrong,
    },
    milestone: {
      marginTop: spacing.sm,
      marginHorizontal: spacing.lg,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 8,
      borderRadius: radius.md,
      backgroundColor: colors.primarySoft,
    },
    milestoneText: {
      fontSize: 13,
      fontFamily: fonts.bold,
      color: colors.primary,
    },
    progressWrap: {
      flex: 1,
    },
    progressLabels: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginBottom: 6,
    },
    progressTitle: {
      fontSize: 12,
      fontFamily: fonts.bold,
      letterSpacing: 1,
      textTransform: 'uppercase',
      color: colors.textMuted,
    },
    progressCount: {
      fontSize: 12,
      fontFamily: fonts.bold,
      color: colors.text,
    },
    scroll: {
      padding: spacing.lg,
      paddingBottom: spacing.xl,
    },
    card: {
      backgroundColor: colors.surface,
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: colors.border,
      padding: spacing.xl,
      minHeight: 340,
    },
    cardTop: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    cardArabic: {
      fontSize: 44,
      lineHeight: 78,
      marginTop: spacing.lg,
      textAlign: 'center',
    },
    cardTranslit: {
      textAlign: 'center',
      fontFamily: fonts.italic,
      color: colors.textMuted,
    },
    revealHint: {
      marginTop: spacing.xxl,
      alignItems: 'center',
      gap: 6,
    },
    revealHintText: {
      fontSize: 13,
      fontFamily: fonts.regular,
      color: colors.textMuted,
    },
    answer: {
      marginTop: spacing.lg,
    },
    meaning: {
      fontSize: 24,
      fontFamily: fonts.bold,
      color: colors.text,
      textAlign: 'center',
      lineHeight: 32,
    },
    meta: {
      marginTop: spacing.sm,
      fontSize: 12,
      fontFamily: fonts.regular,
      color: colors.textMuted,
      textAlign: 'center',
    },
    example: {
      marginTop: spacing.lg,
      backgroundColor: colors.surfaceAlt,
      borderRadius: radius.md,
      padding: spacing.md,
    },
    exampleLabel: {
      fontSize: 11,
      fontFamily: fonts.bold,
      letterSpacing: 1,
      textTransform: 'uppercase',
      color: colors.textMuted,
      marginBottom: 6,
    },
    exampleArabic: {
      fontSize: 24,
      lineHeight: 46,
      color: colors.text,
      textAlign: 'right',
      writingDirection: 'rtl',
    },
    exampleHighlight: {
      color: colors.primary,
      fontWeight: '700',
    },
    exampleMeal: {
      marginTop: spacing.sm,
      fontSize: 13,
      fontFamily: fonts.regular,
      lineHeight: 20,
      color: colors.textMuted,
    },
    exampleRef: {
      marginTop: 6,
      fontSize: 11,
      fontFamily: fonts.bold,
      color: colors.accent,
    },
    footnote: {
      marginTop: spacing.lg,
      textAlign: 'center',
      fontSize: 11,
      fontFamily: fonts.regular,
      color: colors.textMuted,
    },
    ratingRow: {
      flexDirection: 'row',
      gap: spacing.sm,
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.sm,
      paddingBottom: spacing.sm,
    },
    ratingButton: {
      flex: 1,
      borderRadius: radius.md,
      paddingVertical: spacing.md,
      alignItems: 'center',
      minHeight: 62,
      justifyContent: 'center',
    },
    ratingLabel: {
      fontSize: 14,
      fontFamily: fonts.bold,
    },
    ratingInterval: {
      marginTop: 2,
      fontSize: 10,
      fontFamily: fonts.semibold,
      opacity: 0.8,
    },
    bottomHint: {
      paddingHorizontal: spacing.lg,
      paddingBottom: spacing.md,
      alignItems: 'center',
    },
    bottomHintText: {
      fontSize: 12,
      fontFamily: fonts.regular,
      color: colors.textMuted,
    },
    gradedFooter: {
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.sm,
      paddingBottom: spacing.sm,
      gap: spacing.sm,
    },
    gradedNote: {
      fontSize: 12,
      fontFamily: fonts.regular,
      lineHeight: 18,
      color: colors.textMuted,
      textAlign: 'center',
    },
    continueButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      backgroundColor: colors.primary,
      borderRadius: radius.md,
      paddingVertical: 13,
    },
    continueButtonText: {
      fontSize: 15,
      fontFamily: fonts.bold,
      color: colors.onPrimary,
    },
    browseButton: {
      marginTop: spacing.md,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 10,
      paddingHorizontal: spacing.lg,
    },
    browseButtonText: {
      fontSize: 13,
      fontFamily: fonts.bold,
      color: colors.textMuted,
    },
    learnButton: {
      marginHorizontal: spacing.lg,
      marginTop: spacing.sm,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 11,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.primarySoft,
      backgroundColor: colors.primarySoft,
    },
    learnButtonText: {
      fontSize: 13,
      fontFamily: fonts.bold,
      color: colors.primary,
    },
    doneLearned: {
      marginTop: 6,
      fontSize: 13,
      fontFamily: fonts.semibold,
      color: colors.primary,
      textAlign: 'center',
    },
    doneWrap: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: spacing.xl,
    },
    doneIcon: {
      width: 72,
      height: 72,
      borderRadius: 36,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.lg,
    },
    doneTitle: {
      fontSize: 24,
      fontFamily: fonts.display,
      color: colors.text,
      textAlign: 'center',
    },
    doneBody: {
      marginTop: spacing.sm,
      fontSize: 14,
      fontFamily: fonts.regular,
      color: colors.textMuted,
      textAlign: 'center',
    },
    doneButton: {
      marginTop: spacing.xl,
      backgroundColor: colors.primary,
      borderRadius: radius.md,
      paddingVertical: 14,
      paddingHorizontal: spacing.xxl,
    },
    doneButtonText: {
      color: colors.onPrimary,
      fontSize: 15,
      fontFamily: fonts.bold,
    },
  }),
);
