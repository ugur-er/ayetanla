import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useI18n } from '../i18n';
import { FunctionFamilies } from '../components/FunctionFamily';
import { fonts, makeStyles, radius, spacing, useColors } from '../theme';
import { ArabicText, ConfirmModal, EmptyState, Loading, Pill, ProgressBar, isolateRtl } from '../components/ui';
import {
  getCards,
  getLearned,
  getStats,
  getTierProgress,
  getMasteredFunctions,
  getMissed,
  markLearned,
  removeCard,
  removeMissed,
  unmarkFunctionLearned,
  unmarkLearned,
  type CardRow,
  type LearnedRow,
  type MissedRow,
} from '../db';
import { categoryLabel } from '../labels';
import { useAppSettings } from '../context/settings';
import { stageLabelKey } from '../stages';

type Tone = 'neutral' | 'green' | 'gold';
type Tab = 'cards' | 'learned' | 'missed' | 'functions';
type DeckRow = CardRow | LearnedRow | MissedRow;

export function CardsScreen({ asTab = false }: { asTab?: boolean } = {}) {
  const styles = useStyles();
  const { settings } = useAppSettings();
  const colors = useColors();
  const db = useSQLiteContext();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t, lang } = useI18n();
  const params = useLocalSearchParams<{ tab?: string }>();
  const [cards, setCards] = useState<CardRow[] | null>(null);
  const [learned, setLearned] = useState<LearnedRow[] | null>(null);
  const [missed, setMissed] = useState<MissedRow[] | null>(null);
  const [functions, setFunctions] = useState<LearnedRow[] | null>(null);
  // Edat/zamir modu: Edatlar ekranından açılır, sekmeler gizlenir.
  const functionsMode = params.tab === 'functions';
  const [tab, setTab] = useState<Tab>(
    functionsMode
      ? 'functions'
      : params.tab === 'learned'
        ? 'learned'
        : params.tab === 'missed'
          ? 'missed'
          : 'cards',
  );
  const [query, setQuery] = useState('');
  const [detail, setDetail] = useState<DeckRow | null>(null);
  const [pendingRemove, setPendingRemove] = useState<CardRow | null>(null);

  const [progress, setProgress] = useState<{ learned: number; tierLearned: number; tierTotal: number; coverage: number } | null>(null);

  const load = useCallback(async () => {
    const [nextCards, nextLearned, nextMissed, nextFunctions, tier, stats] = await Promise.all([
      getCards(db),
      getLearned(db),
      getMissed(db),
      getMasteredFunctions(db),
      getTierProgress(db, settings.stage),
      getStats(db, settings.dailyNew, settings.stage, new Date(), settings.lang),
    ]);
    setProgress({ learned: stats.learned, tierLearned: tier.learned, tierTotal: tier.total, coverage: stats.reviewedCoverage });
    setCards(nextCards);
    setLearned(nextLearned);
    setMissed(nextMissed);
    setFunctions(nextFunctions);
  }, [db, settings.stage, settings.dailyNew, settings.lang]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const active: DeckRow[] = useMemo(() => {
    if (tab === 'cards') return cards ?? [];
    if (tab === 'learned') return learned ?? [];
    if (tab === 'functions') return functions ?? [];
    return missed ?? [];
  }, [tab, cards, learned, missed, functions]);

  const filtered = useMemo(() => {
    if (cards == null || learned == null || missed == null || functions == null) return [];
    const q = query.trim().toLocaleLowerCase(lang === 'tr' ? 'tr-TR' : 'en-US');
    if (!q) return active;
    return active.filter((card) => {
      const haystack = `${card.arabic} ${card.translit ?? ''} ${card.meaning_tr ?? ''} ${card.meaning_en ?? ''} ${card.root ?? ''}`;
      return haystack.toLocaleLowerCase(lang === 'tr' ? 'tr-TR' : 'en-US').includes(q);
    });
  }, [active, cards, learned, missed, functions, query, lang]);

  const dueInfo = useCallback(
    (card: CardRow): { text: string; tone: Tone } => {
      if (card.reps === 0 && card.state === 0) return { text: t('cards_new'), tone: 'gold' };
      const due = new Date(card.due);
      if (due.getTime() <= Date.now()) return { text: t('cards_due_now'), tone: 'green' };
      const fmt = new Intl.DateTimeFormat(lang === 'tr' ? 'tr-TR' : 'en-US', { day: 'numeric', month: 'short' });
      return { text: `${t('cards_due_later')} · ${fmt.format(due)}`, tone: 'neutral' };
    },
    [t, lang],
  );

  const learnedInfo = useCallback(
    (card: LearnedRow): string => {
      const d = new Date(card.learned_at);
      const fmt = new Intl.DateTimeFormat(lang === 'tr' ? 'tr-TR' : 'en-US', { day: 'numeric', month: 'short', year: 'numeric' });
      return t('learned_on', { d: fmt.format(d) });
    },
    [t, lang],
  );

  const missedInfo = useCallback(
    (row: MissedRow): string => {
      const d = new Date(row.missed_at);
      const fmt = new Intl.DateTimeFormat(lang === 'tr' ? 'tr-TR' : 'en-US', { day: 'numeric', month: 'short', year: 'numeric' });
      return `${t('missed_on', { d: fmt.format(d) })} · ${t('miss_count', { n: row.miss_count })}`;
    },
    [t, lang],
  );

  const handleLearn = async (card: CardRow) => {
    await markLearned(db, card.lemma_id);
    setDetail(null);
    await load();
  };

  const handleUnlearn = async (card: LearnedRow) => {
    if (tab === 'functions') await unmarkFunctionLearned(db, card.lemma_id);
    else await unmarkLearned(db, card.lemma_id);
    setDetail(null);
    await load();
  };

  const handleRemoveMissed = async (row: MissedRow) => {
    await removeMissed(db, row.lemma_id);
    setDetail(null);
    await load();
  };

  const confirmRemove = (card: CardRow) => {
    setDetail(null);
    setPendingRemove(card);
  };

  const handleConfirmRemove = async () => {
    if (!pendingRemove) return;
    const target = pendingRemove;
    setPendingRemove(null);
    await removeCard(db, target.lemma_id);
    await load();
  };

  const handleBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  if (!cards || !learned || !missed || !functions) return <Loading label={t('loading_preparing')} />;

  const activeTitle =
    tab === 'cards'
      ? t('my_cards')
      : tab === 'learned'
        ? t('learned_words')
        : tab === 'functions'
          ? t('functions_progress')
          : t('missed_words');

  return (
    <View style={[styles.screen, { paddingTop: insets.top, paddingBottom: asTab ? 0 : insets.bottom }]}>
      <View style={styles.header}>
        {asTab ? null : (
          <Pressable onPress={handleBack} hitSlop={10} style={styles.iconButton}>
            <Ionicons name="chevron-back" size={20} color={colors.text} />
          </Pressable>
        )}
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{activeTitle}</Text>
          <Text style={styles.subtitle}>
            {lang === 'en' && active.length === 1 ? '1 word' : t('n_words', { n: active.length })}
          </Text>
        </View>
      </View>

      {asTab && progress ? (
        <View style={styles.progressCard}>
          <View style={styles.progressRow}>
            <Text style={styles.progressStat}>
              {t('cards_progress_learned', { n: progress.learned })}
            </Text>
            <Text style={styles.progressStat}>
              {t('cards_progress_coverage', {
                n: progress.coverage.toLocaleString(lang === 'tr' ? 'tr-TR' : 'en-US', { maximumFractionDigits: 1 }),
              })}
            </Text>
          </View>
          <View style={styles.progressRow}>
            <Text style={styles.progressTier}>{t(stageLabelKey(settings.stage))}</Text>
            <Text style={styles.progressTier}>
              {progress.tierLearned} / {progress.tierTotal}
            </Text>
          </View>
          <ProgressBar value={progress.tierTotal > 0 ? progress.tierLearned / progress.tierTotal : 0} />
        </View>
      ) : null}

      {functionsMode ? null : (
      <View style={styles.tabs}>
        <Pressable
          onPress={() => {
            setTab('cards');
            setDetail(null);
          }}
          style={[styles.tab, tab === 'cards' && styles.tabActive]}
        >
          <Ionicons name="albums-outline" size={14} color={tab === 'cards' ? colors.primary : colors.textMuted} />
          <Text style={[styles.tabText, tab === 'cards' && styles.tabTextActive]} numberOfLines={1}>
            {t('cards_tab')} · {cards.length}
          </Text>
        </Pressable>
        <Pressable
          onPress={() => {
            setTab('learned');
            setDetail(null);
          }}
          style={[styles.tab, tab === 'learned' && styles.tabActive]}
        >
          <Ionicons name="checkmark-done-outline" size={14} color={tab === 'learned' ? colors.primary : colors.textMuted} />
          <Text style={[styles.tabText, tab === 'learned' && styles.tabTextActive]} numberOfLines={1}>
            {t('learned_tab')} · {learned.length}
          </Text>
        </Pressable>
        <Pressable
          onPress={() => {
            setTab('missed');
            setDetail(null);
          }}
          style={[styles.tab, tab === 'missed' && styles.tabActive]}
        >
          <Ionicons name="alert-circle-outline" size={14} color={tab === 'missed' ? colors.primary : colors.textMuted} />
          <Text style={[styles.tabText, tab === 'missed' && styles.tabTextActive]} numberOfLines={1}>
            {t('missed_tab')} · {missed.length}
          </Text>
        </Pressable>
      </View>
      )}

      {functionsMode ? null : (
        <Pressable
          onPress={() => router.push('/words')}
          style={({ pressed }) => [styles.wordsEntry, pressed && styles.pressed]}
        >
          <View style={styles.wordsEntryIcon}>
            <Ionicons name="list-outline" size={18} color={colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.wordsEntryTitle}>{t('words_title')}</Text>
            <Text style={styles.wordsEntryNote}>
              {t('words_entry_note', { stage: t(stageLabelKey(settings.stage)) })}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
        </Pressable>
      )}

      <View style={styles.searchBox}>
        <Ionicons name="search" size={16} color={colors.textMuted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={t('cards_search')}
          placeholderTextColor={colors.textMuted}
          style={styles.searchInput}
          returnKeyType="search"
        />
        {query.length > 0 ? (
          <Pressable onPress={() => setQuery('')} hitSlop={8}>
            <Ionicons name="close-circle" size={16} color={colors.textMuted} />
          </Pressable>
        ) : null}
      </View>

      {active.length === 0 ? (
        tab === 'cards' ? (
          <EmptyState title={t('my_cards_empty')} body={t('my_cards_empty_body')} icon="albums-outline" />
        ) : tab === 'learned' ? (
          <EmptyState title={t('learned_empty')} body={t('learned_empty_body')} icon="checkmark-done-outline" />
        ) : tab === 'functions' ? (
          <EmptyState
            title={t('functions_learned_empty')}
            body={t('functions_learned_empty_body')}
            icon="git-branch-outline"
          />
        ) : (
          <EmptyState title={t('missed_empty')} body={t('missed_empty_body')} icon="alert-circle-outline" />
        )
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.lemma_id}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={<EmptyState title={t('no_results')} icon="search-outline" />}
          renderItem={({ item }) => {
            return (
              <Pressable
                onPress={() => setDetail(item)}
                style={({ pressed }) => [styles.row, pressed && styles.pressed]}
              >
                <View style={styles.rowMain}>
                  <ArabicText style={styles.rowArabic}>{item.arabic}</ArabicText>
                  {item.translit ? <Text style={styles.rowTranslit}>{item.translit}</Text> : null}
                  <Text style={styles.rowMeaning}>{meaningOf(item, lang)}</Text>
                  <View style={styles.rowMeta}>
                    {isLearnedRow(item) ? (
                      <Pill label={t('cards_learned')} tone="green" />
                    ) : isMissedRow(item) ? (
                      <Pill label={t('miss_count', { n: item.miss_count })} tone="gold" />
                    ) : (
                      <>
                        <Pill label={dueInfo(item).text} tone={dueInfo(item).tone} />
                        {item.reps > 0 ? (
                          <Text style={styles.rowReviews}>
                            {lang === 'en' && item.reps === 1 ? '1 review' : t('card_reviews', { n: item.reps })}
                          </Text>
                        ) : null}
                      </>
                    )}
                  </View>
                </View>
                <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
              </Pressable>
            );
          }}
        />
      )}

      <Modal visible={detail != null} transparent animationType="slide" onRequestClose={() => setDetail(null)}>
        <Pressable style={styles.backdrop} onPress={() => setDetail(null)}>
          <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
            {detail ? (
              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.sheetContent, { paddingBottom: spacing.xxl + insets.bottom }]}>
                <View style={styles.sheetHandle} />
                <View style={styles.sheetHeader}>
                  <ArabicText style={styles.sheetArabic}>{detail.arabic}</ArabicText>
                  <Pressable onPress={() => setDetail(null)} hitSlop={10} style={styles.sheetClose}>
                    <Ionicons name="close" size={18} color={colors.textMuted} />
                  </Pressable>
                </View>
                {detail.translit ? <Text style={styles.sheetTranslit}>{detail.translit}</Text> : null}

                <Text style={styles.sheetMeaning}>{meaningOf(detail, lang)}</Text>

                <View style={styles.sheetMetaRow}>
                  {isLearnedRow(detail) ? (
                    <Pill label={t('cards_learned')} tone="green" />
                  ) : isMissedRow(detail) ? (
                    <Pill label={t('miss_count', { n: detail.miss_count })} tone="gold" />
                  ) : (
                    <Pill label={dueInfo(detail).text} tone={dueInfo(detail).tone} />
                  )}
                  <Pill label={categoryLabel(detail.category, t)} />
                  {detail.root ? <Pill label={`${t('root')}: ${isolateRtl(detail.root)}`} tone="gold" /> : null}
                  <Pill label={`${detail.occurrences} ${t('occurrences')}`} />
                </View>

                {functionsMode ? <FunctionFamilies lemmaId={detail.lemma_id} /> : null}

                <View style={styles.sheetInfo}>
                  {isLearnedRow(detail) ? (
                    <Text style={styles.sheetInfoText}>{learnedInfo(detail)}</Text>
                  ) : isMissedRow(detail) ? (
                    <Text style={styles.sheetInfoText}>{missedInfo(detail)}</Text>
                  ) : (
                    <>
                      <Text style={styles.sheetInfoText}>
                        {lang === 'en' && detail.reps === 1 ? '1 review' : t('card_reviews', { n: detail.reps })}
                      </Text>
                      <Text style={styles.sheetInfoText}>{t('card_added_day', { d: detail.created_day })}</Text>
                    </>
                  )}
                </View>

                {isLearnedRow(detail) ? (
                  <Pressable onPress={() => handleUnlearn(detail)} style={styles.unlearnButton}>
                    <Ionicons name="arrow-undo-outline" size={16} color={colors.line} />
                    <Text style={styles.unlearnText}>{t('unmark_learned')}</Text>
                  </Pressable>
                ) : isMissedRow(detail) ? (
                  <Pressable onPress={() => handleRemoveMissed(detail)} style={styles.unlearnButton}>
                    <Ionicons name="checkmark-circle-outline" size={16} color={colors.line} />
                    <Text style={styles.unlearnText}>{t('missed_remove')}</Text>
                  </Pressable>
                ) : (
                  <>
                    <Pressable onPress={() => handleLearn(detail)} style={styles.learnButton}>
                      <Ionicons name="checkmark-done-outline" size={16} color={colors.primary} />
                      <Text style={styles.learnText}>{t('mark_learned')}</Text>
                    </Pressable>
                    <Pressable onPress={() => confirmRemove(detail)} style={styles.removeButton}>
                      <Ionicons name="trash-outline" size={16} color={colors.danger} />
                      <Text style={styles.removeText}>{t('card_remove')}</Text>
                    </Pressable>
                  </>
                )}
              </ScrollView>
            ) : (
              <View />
            )}
          </Pressable>
        </Pressable>
      </Modal>

      <ConfirmModal
        visible={pendingRemove != null}
        title={t('card_remove')}
        body={pendingRemove ? `${isolateRtl(pendingRemove.arabic)} · ${meaningOf(pendingRemove, lang)}` : undefined}
        cancelLabel={t('settings_cancel')}
        confirmLabel={t('card_remove')}
        destructive
        onCancel={() => setPendingRemove(null)}
        onConfirm={() => void handleConfirmRemove()}
      />
    </View>
  );
}

function isLearnedRow(row: DeckRow): row is LearnedRow {
  return 'learned_at' in row;
}

function isMissedRow(row: DeckRow): row is MissedRow {
  return 'missed_at' in row;
}

function meaningOf(card: DeckRow, lang: 'tr' | 'en'): string {
  const primary = lang === 'tr' ? card.meaning_tr : card.meaning_en;
  const secondary = lang === 'tr' ? card.meaning_en : card.meaning_tr;
  return (primary || secondary || '—').trim();
}

const useStyles = makeStyles((colors) =>
  StyleSheet.create({
    progressCard: {
      marginHorizontal: spacing.lg,
      marginTop: spacing.sm,
      padding: spacing.lg,
      gap: spacing.sm,
      borderRadius: radius.lg,
      backgroundColor: colors.surface,
    },
    progressRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
    },
    progressStat: {
      fontSize: 15,
      fontFamily: fonts.bold,
      color: colors.text,
    },
    progressTier: {
      fontSize: 13,
      fontFamily: fonts.medium,
      color: colors.textMuted,
    },
    wordsEntry: {
      marginHorizontal: spacing.lg,
      marginTop: spacing.sm,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      padding: spacing.md,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    wordsEntryIcon: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.primarySoft,
    },
    wordsEntryTitle: {
      fontSize: 14,
      fontFamily: fonts.bold,
      color: colors.text,
    },
    wordsEntryNote: {
      marginTop: 2,
      fontSize: 12,
      fontFamily: fonts.regular,
      color: colors.textMuted,
    },
    screen: {
      flex: 1,
      backgroundColor: colors.bg,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.md,
      paddingBottom: spacing.sm,
    },
    iconButton: {
      width: 38,
      height: 38,
      borderRadius: 19,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    title: {
      fontSize: 26,
      fontFamily: fonts.display,
      color: colors.primary,
    },
    subtitle: {
      marginTop: 1,
      fontSize: 12,
      fontFamily: fonts.regular,
      color: colors.textMuted,
    },
    tabs: {
      flexDirection: 'row',
      marginHorizontal: spacing.lg,
      marginTop: spacing.sm,
      gap: spacing.sm,
      backgroundColor: colors.surfaceAlt,
      borderRadius: radius.md,
      padding: 4,
    },
    tab: {
      flex: 1,
      // Eşaralıklı yazı geniş olduğu için simge üstte, etiket altta
      alignItems: 'center',
      justifyContent: 'center',
      gap: 2,
      paddingVertical: 6,
      paddingHorizontal: 2,
      borderRadius: radius.sm,
    },
    tabActive: {
      backgroundColor: colors.surface,
    },
    tabText: {
      fontSize: 11,
      fontFamily: fonts.bold,
      color: colors.textMuted,
      textAlign: 'center',
    },
    tabTextActive: {
      color: colors.primary,
    },
    searchBox: {
      marginHorizontal: spacing.lg,
      marginTop: spacing.sm,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      backgroundColor: colors.surface,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: spacing.md,
      height: 44,
    },
    searchInput: {
      flex: 1,
      fontSize: Platform.OS === 'web' ? 16 : 14,
      fontFamily: fonts.regular,
      color: colors.text,
      paddingVertical: 0,
    },
    listContent: {
      padding: spacing.lg,
      paddingBottom: 60,
      gap: spacing.sm,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      backgroundColor: colors.surface,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      padding: spacing.md,
    },
    pressed: {
      opacity: 0.75,
    },
    rowMain: {
      flex: 1,
    },
    rowArabic: {
      fontSize: 24,
      lineHeight: 44,
      textAlign: 'right',
    },
    rowTranslit: {
      marginTop: 2,
      fontFamily: fonts.italic,
      color: colors.textMuted,
    },
    rowMeaning: {
      marginTop: 2,
      fontSize: 15,
      fontFamily: fonts.bold,
      color: colors.text,
    },
    rowMeta: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      marginTop: spacing.sm,
    },
    rowReviews: {
      fontSize: 11,
      fontFamily: fonts.regular,
      color: colors.textMuted,
    },
    backdrop: {
      flex: 1,
      backgroundColor: colors.overlay,
      justifyContent: 'flex-end',
    },
    sheet: {
      backgroundColor: colors.surface,
      borderTopLeftRadius: radius.xl,
      borderTopRightRadius: radius.xl,
      maxHeight: '78%',
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.sm,
    },
    sheetContent: {
      paddingBottom: spacing.xxl,
    },
    sheetHandle: {
      alignSelf: 'center',
      width: 42,
      height: 5,
      borderRadius: 3,
      backgroundColor: colors.border,
      marginBottom: spacing.md,
    },
    sheetHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    sheetArabic: {
      fontSize: 36,
      lineHeight: 64,
      color: colors.text,
    },
    sheetClose: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: colors.surfaceAlt,
      alignItems: 'center',
      justifyContent: 'center',
    },
    sheetTranslit: {
      fontFamily: fonts.italic,
      color: colors.textMuted,
    },
    sheetMeaning: {
      marginTop: spacing.sm,
      fontSize: 22,
      fontFamily: fonts.bold,
      color: colors.text,
      lineHeight: 30,
    },
    sheetMetaRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
      marginTop: spacing.md,
    },
    sheetInfo: {
      marginTop: spacing.lg,
      flexDirection: 'row',
      justifyContent: 'space-between',
    },
    sheetInfoText: {
      fontSize: 12,
      fontFamily: fonts.regular,
      color: colors.textMuted,
    },
    learnButton: {
      marginTop: spacing.xl,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 13,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.primarySoft,
      backgroundColor: colors.primarySoft,
    },
    learnText: {
      fontSize: 13,
      fontFamily: fonts.bold,
      color: colors.primary,
    },
    unlearnButton: {
      marginTop: spacing.xl,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 13,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.warningBorder,
      backgroundColor: colors.accentSoft,
    },
    unlearnText: {
      fontSize: 13,
      fontFamily: fonts.bold,
      color: colors.line,
    },
    removeButton: {
      marginTop: spacing.xl,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 13,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.dangerBorder,
      backgroundColor: colors.dangerSoft,
    },
    removeText: {
      fontSize: 13,
      fontFamily: fonts.bold,
      color: colors.danger,
    },
  }),
);
