import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useI18n } from '../i18n';
import { fonts, makeStyles, radius, spacing, useColors } from '../theme';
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
import { Rating, type Grade } from '../srs';
import { removeLemma, requeueAfter } from '../review-queue';

type Props = {
  items: StudyItem[];
  settings: Settings;
  /** Bu oturumda "Gün tamam" için kaç kart puanlanmalı (0: gösterme). */
  minRemaining?: number;
  onClose: () => void;
  /** Günün akışından açıldıysa verilir: oturum sonunda "Devam et" sıradaki adıma geçer. */
  onContinue?: () => void;
};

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
/** Oturumdaki kart; "Bilemedim" denince aynı kelime yeni bir geçişle (pass) yeniden eklenir. */
type SessionCard = StudyItem & { pass?: number };

const keyOf = (item: SessionCard) => `${item.lemma.id}#${item.pass ?? 0}`;

function countsForQuest(item: StudyItem): boolean {
  if (item.isNew || !item.card.last_review) return true;
  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return item.card.last_review < startOfDay.toISOString();
}

export function ReviewScreen({ items, settings, minRemaining = 0, onClose, onContinue }: Props) {
  const styles = useStyles();
  const arabicFont = useArabicFont();
  const colors = useColors();
  const db = useSQLiteContext();
  const { t, lang } = useI18n();
  const insets = useSafeAreaInsets();
  const [sessionItems, setSessionItems] = useState<SessionCard[]>(items);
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
  const isGraded = item ? gradedIds.has(keyOf(item)) : false;
  /** Bu kelime oturumda (herhangi bir geçişte) puanlandı mı? Görev sayacı bir kez sayar. */
  const lemmaGraded = (lemmaId: string) => [...gradedIds].some((key) => key.startsWith(`${lemmaId}#`));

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

  const goTo = (next: number, nextGraded?: boolean, list: SessionCard[] = sessionItems) => {
    const target = list[next];
    if (!target) return;
    setIndex(next);
    setRevealed(nextGraded ?? gradedIds.has(keyOf(target)));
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
      const updated = await applyGrade(db, item.card, rating, new Date());
      const counts = !lemmaGraded(item.lemma.id) && countsForQuest(item);
      setGradedIds((prev) => new Set(prev).add(keyOf(item)));
      // Bilinmeyen kart birkaç kart sonra aynı oturumda yeniden sorulur.
      let list = sessionItems;
      if (rating === Rating.Again) {
        list = requeueAfter(sessionItems, index, { ...item, card: updated, isNew: false, pass: (item.pass ?? 0) + 1 });
        setSessionItems(list);
      }
      setReviewedCount((count) => count + 1);
      if (counts) {
        const next = questGraded + 1;
        setQuestGraded(next);
        // Günün asgarisine ulaşıldı: oturum sürüyorsa kısa ve sakin bir not.
        if (minRemaining > 0 && next === minRemaining && index + 1 < list.length) {
          setMilestone(true);
          setTimeout(() => setMilestone(false), 4000);
        }
      }
      if (index + 1 >= list.length) {
        setDone(true);
      } else {
        goTo(index + 1, gradedIds.has(keyOf(list[index + 1])), list);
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
      // Kelimenin bütün geçişleri çıkar; konum, önceki geçiş silindiyse geri kayar.
      const removed = removeLemma(sessionItems, index, item.lemma.id);
      let next = removed.list;
      // Henüz çalışılmamış yeni bir kelime "Öğrendim" denirse günün yeni
      // kelime hedefi eksik kalmasın: yerine sıradaki kelimeyi ekle.
      if (item.isNew && !lemmaGraded(item.lemma.id)) {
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
      if (next.length === 0 || removed.index >= next.length) {
        setDone(true);
      } else {
        goTo(removed.index, undefined, next);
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
          <Pressable onPress={onContinue ?? onClose} style={styles.doneButton}>
            <Text style={styles.doneButtonText}>{onContinue ? t('day_continue') : t('back_home')}</Text>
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
          {item.isNew ? (
            <View style={styles.cardTop}>
              <Pill label={t('new_word')} tone="gold" />
            </View>
          ) : null}

          <ArabicText style={styles.cardArabic}>{item.lemma.arabic}</ArabicText>
          <Text style={styles.cardTranslit}>{item.lemma.translit ?? ''}</Text>

          {!revealed ? null : (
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
          <Pressable disabled={busy} onPress={learnWord} hitSlop={8} style={styles.knowLink}>
            <Text style={styles.knowLinkText}>{t('review_already_know')}</Text>
          </Pressable>
          <View style={styles.ratingRow}>
            <Pressable
              disabled={busy}
              onPress={() => grade(Rating.Again)}
              style={({ pressed }) => [styles.ratingButton, styles.ratingNo, { opacity: pressed || busy ? 0.75 : 1 }]}
            >
              <Ionicons name="close" size={20} color={colors.dangerStrong} />
              <Text style={[styles.ratingLabel, { color: colors.dangerStrong }]}>{t('review_dont_know')}</Text>
            </Pressable>
            <Pressable
              disabled={busy}
              onPress={() => grade(Rating.Good)}
              style={({ pressed }) => [styles.ratingButton, styles.ratingYes, { opacity: pressed || busy ? 0.75 : 1 }]}
            >
              <Ionicons name="checkmark" size={20} color={colors.onPrimary} />
              <Text style={[styles.ratingLabel, { color: colors.onPrimary }]}>{t('review_know')}</Text>
            </Pressable>
          </View>
        </>
      ) : (
        <View style={styles.revealRow}>
          <Pressable
            onPress={() => setRevealed(true)}
            style={({ pressed }) => [styles.revealButton, { opacity: pressed ? 0.85 : 1 }]}
          >
            <Ionicons name="eye-outline" size={18} color={colors.onPrimary} />
            <Text style={styles.revealButtonText}>{t('review_reveal')}</Text>
          </Pressable>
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
      flexDirection: 'row',
      gap: spacing.sm,
      borderRadius: radius.lg,
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: 58,
    },
    ratingNo: {
      backgroundColor: colors.dangerSoft,
    },
    ratingYes: {
      backgroundColor: colors.primary,
    },
    ratingLabel: {
      fontSize: 16,
      fontFamily: fonts.bold,
    },
    revealRow: {
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.sm,
      paddingBottom: spacing.sm,
    },
    revealButton: {
      flexDirection: 'row',
      gap: spacing.sm,
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: 58,
      borderRadius: radius.lg,
      backgroundColor: colors.primary,
    },
    revealButtonText: {
      fontSize: 16,
      fontFamily: fonts.bold,
      color: colors.onPrimary,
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
    knowLink: {
      alignSelf: 'center',
      paddingVertical: spacing.sm,
    },
    knowLinkText: {
      fontSize: 14,
      fontFamily: fonts.medium,
      color: colors.textMuted,
      textDecorationLine: 'underline',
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
