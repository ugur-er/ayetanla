import React, { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useI18n } from '../i18n';
import { fonts, makeStyles, radius, spacing, useColors } from '../theme';
import { ArabicText, Card, ProgressBar, Pill, isolateRtl } from '../components/ui';
import {
  addCardIfMissing,
  countFamiliarCandidates,
  getDailyQuest,
  getStats,
  getSurahs,
  getWordOfDay,
  hasCard,
  isLearned,
  type BonusKind,
  type DailyQuest,
  type QuestExtra,
  type LemmaRow,
  type Settings,
  type Stats,
  type SurahRow,
} from '../db';
import { categoryLabel, surahTitle } from '../labels';
import { STAGES, nextStage, stageLabelKey } from '../stages';

type Props = {
  settings: Settings;
  onStartReview: () => void;
  onStartBonus: (kind: BonusKind) => void;
  onStartExtra: (kind: QuestExtra) => void;
  onOpenReading: (surah?: number) => void;
  onOpenCards: () => void;
  onOpenFamiliar: () => void;
  onOpenContext: () => void;
  onOpenRoots: () => void;
  onOpenFunctions: () => void;
};

function greetingKey(): 'greeting_morning' | 'greeting_day' | 'greeting_evening' {
  const hour = new Date().getHours();
  if (hour < 11) return 'greeting_morning';
  if (hour < 18) return 'greeting_day';
  return 'greeting_evening';
}

export function TodayScreen({ settings, onStartReview, onStartBonus, onStartExtra, onOpenReading, onOpenCards, onOpenFamiliar, onOpenContext, onOpenRoots, onOpenFunctions }: Props) {
  const styles = useStyles();
  const colors = useColors();
  const db = useSQLiteContext();
  const { t, lang } = useI18n();
  const [stats, setStats] = useState<Stats | null>(null);
  const [quest, setQuest] = useState<DailyQuest | null>(null);
  const [word, setWord] = useState<LemmaRow | null>(null);
  const [wordInCards, setWordInCards] = useState(false);
  const [wordLearned, setWordLearned] = useState(false);
  const [surahs, setSurahs] = useState<SurahRow[]>([]);
  const [starting, setStarting] = useState(false);
  const [familiarCount, setFamiliarCount] = useState(0);

  const load = useCallback(async () => {
    const [nextStats, nextQuest, nextWord, nextSurahs, nextFamiliar] = await Promise.all([
      getStats(db, settings.dailyNew, settings.stage, new Date(), settings.lang),
      getDailyQuest(db, settings),
      getWordOfDay(db, settings.stage),
      getSurahs(db),
      countFamiliarCandidates(db, settings),
    ]);
    setFamiliarCount(nextFamiliar);
    setStats(nextStats);
    setQuest(nextQuest);
    setWord(nextWord);
    setSurahs(nextSurahs);
    setWordInCards(nextWord ? await hasCard(db, nextWord.id) : false);
    setWordLearned(nextWord ? await isLearned(db, nextWord.id) : false);
  }, [db, settings]);

  useFocusEffect(
    useCallback(() => {
      load().catch((error) => {
        console.error('Bugün ekranı yüklenemedi:', error);
      });
    }, [load]),
  );

  const planCount = (stats?.due ?? 0) + (stats?.newAvailable ?? 0);
  const activeSurah = surahs.find((s) => s.number === settings.lastSurah) ?? surahs[0];

  const handleStart = () => {
    if (starting) return;
    setStarting(true);
    onStartReview();
    setTimeout(() => setStarting(false), 700);
  };

  const handleBonus = () => {
    if (!quest) return;
    onStartBonus(quest.bonus);
  };

  const handleAddWord = async () => {
    if (!word || wordLearned) return;
    const added = await addCardIfMissing(db, word.id);
    setWordInCards(true);
    if (added) {
      setStats((prev) => (prev ? { ...prev, introduced: prev.introduced + 1 } : prev));
    }
  };

  const reviewStepDone = quest ? quest.reviewDone >= quest.reviewTarget : false;
  const newStepDone = quest ? quest.newDone >= quest.newTarget : false;
  // Bugün hedefi olmayan adımlar ilerlemeye sayılmaz.
  const stepStates = [
    quest?.reviewTarget ? reviewStepDone : null,
    quest?.newTarget ? newStepDone : null,
    quest ? quest.bonusDone : null,
    quest?.extra && quest.extraAvailable ? quest.extraDone : null,
  ].filter((value): value is boolean => value !== null);
  const totalSteps = Math.max(stepStates.length, 1);
  const doneSteps = stepStates.filter(Boolean).length;
  const bonusLabel = t(`quest_bonus_${quest?.bonus ?? 'context'}`);
  const stageNext = nextStage(settings.stage);
  // Üç günden uzun aradan sonra suçlamadan, sakin bir karşılama.
  const welcomeBack = (stats?.daysSinceActive ?? 0) >= 3 && !(quest?.minDone ?? false);
  const heroHint = !quest
    ? ''
    : quest.completed
      ? t('quest_done_body')
      : quest.minDone
        ? t('quest_min_done')
        : quest.minTarget > 0
          ? quest.extra && quest.extraAvailable
            ? t('quest_hint_extra', {
                n: quest.minTarget,
                x: t(quest.extra === 'quiz' ? 'quest_step_quiz' : 'quest_step_roots').toLocaleLowerCase(
                  lang === 'tr' ? 'tr-TR' : 'en-US',
                ),
              })
            : t('quest_hint', { n: quest.minTarget })
          : t('quest_hint_bonus_only');
  const stagePct =
    (quest?.stageTotal ?? 0) > 0 ? (quest?.stageLearned ?? 0) / (quest?.stageTotal ?? 1) : 0;

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <ScrollView style={styles.screen} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <View>
            <View style={styles.brandGlow}>
              <Text style={styles.brand}>Ayetanla</Text>
            </View>
            <Text style={styles.greeting}>
              {t(greetingKey())} — {t('tagline')}
            </Text>
          </View>
          <View style={styles.logoMark}>
            <Ionicons name="book" size={20} color={colors.accent} />
          </View>
        </View>

        <View style={styles.hero}>
          <View style={styles.questTop}>
            <Text style={styles.heroLabel}>{t('quest_label')}</Text>
            {settings.showStreak ? (
              <View style={styles.questStreak}>
                <Ionicons name="calendar-outline" size={13} color={colors.primary} />
                <Text style={styles.questStreakText}>{t('quest_week', { n: stats?.weekActive ?? 0 })}</Text>
              </View>
            ) : null}
          </View>

          {welcomeBack ? <Text style={styles.heroNote}>{t('welcome_back')}</Text> : null}

          <View style={styles.questSteps}>
            <QuestStep
              label={t('quest_step_review')}
              detail={
                quest?.reviewTarget
                  ? `${Math.min(quest.reviewDone, quest.reviewTarget)} / ${quest.reviewTarget}`
                  : t('quest_none')
              }
              done={reviewStepDone}
            />
            <QuestStep
              label={t('quest_step_new')}
              detail={
                quest?.newPaused && !quest.newDone
                  ? t('quest_new_paused')
                  : quest?.newTarget
                    ? `${Math.min(quest.newDone, quest.newTarget)} / ${quest.newTarget}`
                    : t('quest_none')
              }
              done={newStepDone}
            />
            <QuestStep
              label={`${t('quest_step_bonus')} · ${bonusLabel}`}
              detail={quest?.bonusDone ? t('quest_bonus_done') : t('quest_bonus_pending')}
              done={quest?.bonusDone ?? false}
            />
            {quest?.extra ? (
              <QuestStep
                label={t(quest.extra === 'quiz' ? 'quest_step_quiz' : 'quest_step_roots')}
                detail={
                  !quest.extraAvailable
                    ? t('quest_none')
                    : quest.extraDone
                      ? t('quest_bonus_done')
                      : t('quest_bonus_pending')
                }
                done={quest.extraAvailable && quest.extraDone}
              />
            ) : null}
          </View>

          {quest?.extra && quest.extraAvailable && !quest.extraDone ? (
            <Text style={styles.heroNote}>
              {t(quest.extra === 'quiz' ? 'quest_extra_note_quiz' : 'quest_extra_note_roots')}
            </Text>
          ) : quest?.extra && !quest.extraAvailable ? (
            <Text style={styles.heroNote}>{t('quest_extra_unavailable')}</Text>
          ) : null}

          {quest?.newPaused ? (
            <Text style={styles.heroNote}>{t('quest_backlog_note', { n: quest.reviewDeferred })}</Text>
          ) : null}

          <View style={styles.heroProgress}>
            <View style={styles.progressRow}>
              <Text style={styles.progressText}>{t('quest_progress_title')}</Text>
              <Text style={styles.progressText}>{t('quest_progress', { done: doneSteps, total: totalSteps })}</Text>
            </View>
            <ProgressBar value={doneSteps / totalSteps} style={styles.heroBar} />
          </View>

          {quest?.completed ? (
            <View style={[styles.heroButton, styles.heroButtonDone]}>
              <Ionicons name="checkmark-circle" size={18} color={colors.primary} />
              <Text style={[styles.heroButtonText, styles.heroButtonTextDone]}>{t('quest_done')}</Text>
            </View>
          ) : quest && quest.coreDone && quest.bonusDone && quest.extra ? (
            <Pressable
              onPress={() => quest.extra && onStartExtra(quest.extra)}
              style={({ pressed }) => [styles.heroButton, { opacity: pressed ? 0.85 : 1 }]}
            >
              <Ionicons
                name={quest.extra === 'quiz' ? 'flash' : 'git-network'}
                size={18}
                color={colors.onPrimary}
              />
              <Text style={styles.heroButtonText}>
                {t(quest.extra === 'quiz' ? 'quest_extra_start_quiz' : 'quest_extra_start_roots')}
              </Text>
            </Pressable>
          ) : quest && quest.coreDone ? (
            <Pressable
              onPress={handleBonus}
              style={({ pressed }) => [styles.heroButton, { opacity: pressed ? 0.85 : 1 }]}
            >
              <Ionicons name="sparkles" size={18} color={colors.onPrimary} />
              <Text style={styles.heroButtonText}>{t('quest_bonus_start')}</Text>
            </Pressable>
          ) : (
            <Pressable
              onPress={handleStart}
              disabled={planCount === 0}
              style={({ pressed }) => [
                styles.heroButton,
                { opacity: planCount === 0 ? 0.55 : pressed ? 0.85 : 1 },
              ]}
            >
              <Ionicons
                name={planCount === 0 ? 'checkmark-circle-outline' : 'play'}
                size={18}
                color={colors.onPrimary}
              />
              <Text style={styles.heroButtonText}>
                {planCount === 0 ? t('no_cards_title') : t('quest_start')}
              </Text>
            </Pressable>
          )}
          <Text style={[styles.heroHint, quest?.minDone && !quest.completed && styles.heroHintDone]}>
            {heroHint}
          </Text>
        </View>

        <View style={styles.pathCard}>
          <View style={styles.coverageHeader}>
            <Ionicons name="trail-sign-outline" size={16} color={colors.accent} />
            <Text style={styles.coverageTitle}>{t('stage_path_title')}</Text>
            <View style={{ flex: 1 }} />
            <Text style={styles.pathCurrent}>{t(stageLabelKey(settings.stage))}</Text>
          </View>

          <View style={styles.pathRow}>
            {STAGES.map((stage, index) => {
              const active = stage === settings.stage;
              return (
                <React.Fragment key={stage}>
                  {index > 0 ? (
                    <View style={[styles.pathLine, settings.stage >= stage && styles.pathLineActive]} />
                  ) : null}
                  <View style={styles.pathStop}>
                    <View style={[styles.pathDot, active && styles.pathDotActive]} />
                    <Text style={[styles.pathLabel, active && styles.pathLabelActive]}>
                      {stage === 3833 ? t('stage_path_all') : stage}
                    </Text>
                  </View>
                </React.Fragment>
              );
            })}
          </View>

          <ProgressBar value={stagePct} style={styles.pathBar} />
          <Text style={styles.coverageHint}>
            {t('stage_path_learned', {
              learned: quest?.stageLearned ?? 0,
              total: quest?.stageTotal ?? settings.stage,
            })}
            {stageNext
              ? `  ·  ${t('stage_path_next', { stage: stageNext })}`
              : `  ·  ${t('stage_path_done')}`}
          </Text>
        </View>

        <View style={styles.statsRow}>
          <StatBox label={t('stat_learned')} value={String(stats?.learned ?? 0)} icon="sparkles-outline" />
          {settings.showStreak ? (
            <StatBox label={t('stat_streak')} value={`${stats?.streak ?? 0}`} icon="flame-outline" />
          ) : null}
        </View>

        <View style={styles.coverageCard}>
          <View style={styles.coverageHeader}>
            <Ionicons name="eye-outline" size={16} color={colors.accent} />
            <Text style={styles.coverageTitle}>{t('stat_coverage')}</Text>
          </View>
          <CoverageStat
            label={t('coverage_reviewed')}
            hint={t('coverage_reviewed_hint')}
            pct={stats?.reviewedCoverage ?? 0}
            lang={lang}
            color={colors.primary}
            track={colors.primarySoft}
          />
          <CoverageStat
            label={t('coverage_learned')}
            hint={t('coverage_learned_hint')}
            pct={stats?.learnedCoverage ?? 0}
            lang={lang}
            color={colors.line}
            track={colors.accentSoft}
          />
        </View>

        <Pressable
          onPress={onOpenFunctions}
          style={({ pressed }) => [styles.functionCard, pressed && styles.cardsRowPressed]}
        >
          <View style={styles.coverageHeader}>
            <Ionicons name="git-branch-outline" size={16} color={colors.accent} />
            <Text style={styles.coverageTitle}>{t('functions_title')}</Text>
            <View style={{ flex: 1 }} />
            <Text style={styles.functionCount}>
              {stats?.functionMastered ?? 0} / {stats?.functionTotal ?? 0}
            </Text>
            <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
          </View>
          <View style={styles.functionTrack}>
            <View
              style={[
                styles.functionFill,
                { width: `${Math.max(0, Math.min(100, stats?.functionCoverage ?? 0))}%` },
              ]}
            />
          </View>
          <Text style={styles.coverageHint}>{t('functions_widget_hint')}</Text>
        </Pressable>

        {familiarCount > 0 ? (
          <Pressable
            onPress={onOpenFamiliar}
            style={({ pressed }) => [styles.cardsRow, pressed && styles.cardsRowPressed]}
          >
            <View style={styles.cardsIcon}>
              <Ionicons name="hand-left-outline" size={18} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardsTitle}>{t('familiar_card_title')}</Text>
              <Text style={styles.cardsMeta}>{t('familiar_card_body', { n: familiarCount })}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Pressable>
        ) : null}

        <Pressable onPress={onOpenCards} style={({ pressed }) => [styles.cardsRow, pressed && styles.cardsRowPressed]}>
          <View style={styles.cardsIcon}>
            <Ionicons name="albums-outline" size={18} color={colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.cardsTitle}>{t('my_cards')}</Text>
            <Text style={styles.cardsMeta}>
              {lang === 'en' && (stats?.introduced ?? 0) === 1
                ? '1 word'
                : t('n_words', { n: stats?.introduced ?? 0 })}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </Pressable>

        <Pressable onPress={onOpenContext} style={({ pressed }) => [styles.cardsRow, pressed && styles.cardsRowPressed]}>
          <View style={styles.cardsIcon}>
            <Ionicons name="reader-outline" size={18} color={colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.cardsTitle}>{t('context_title')}</Text>
            <Text style={styles.cardsMeta}>{t('context_today_note')}</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </Pressable>

        <Pressable onPress={onOpenRoots} style={({ pressed }) => [styles.cardsRow, pressed && styles.cardsRowPressed]}>
          <View style={styles.cardsIcon}>
            <Ionicons name="git-network-outline" size={18} color={colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.cardsTitle}>{t('roots_title')}</Text>
            <Text style={styles.cardsMeta}>{t('roots_today_note')}</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </Pressable>

        {word ? (
          <View style={styles.wordCard}>
            <View style={styles.wordHeader}>
              <Text style={styles.wordLabel}>{t('word_of_day')}</Text>
              <Pill label={categoryLabel(word.category, t)} tone="gold" />
            </View>
            <ArabicText style={styles.wordArabic}>{word.arabic}</ArabicText>
            <Text style={styles.wordTranslit}>{word.translit ?? ''}</Text>
            <Text style={styles.wordMeaning}>{lang === 'tr' ? word.meaning_tr : word.meaning_en}</Text>
            <View style={styles.wordMeta}>
              <Text style={styles.wordMetaText}>
                {word.root ? `${t('root')}: ${isolateRtl(word.root)}` : ''}
                {word.root ? '  ·  ' : ''}
                {word.occurrences} {t('occurrences')}
              </Text>
              {wordLearned ? <Pill label={t('learned_in_cards')} tone="green" /> : null}
            </View>
            {wordLearned ? null : (
              <Pressable
                onPress={handleAddWord}
                disabled={wordInCards}
                style={({ pressed }) => [styles.wordButton, { opacity: wordInCards ? 0.6 : pressed ? 0.8 : 1 }]}
              >
                <Ionicons name={wordInCards ? 'checkmark' : 'add'} size={16} color={colors.primary} />
                <Text style={styles.wordButtonText}>{wordInCards ? t('in_cards') : t('add_to_cards')}</Text>
              </Pressable>
            )}
          </View>
        ) : null}

        {activeSurah ? (
          <Card style={styles.readCard}>
            <View style={styles.readRow}>
              <View style={styles.readIcon}>
                <Ionicons name="book-outline" size={20} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.readTitle}>{t('continue_reading')}</Text>
                <Text style={styles.readSubtitle}>
                  {activeSurah.number}. {surahTitle(activeSurah, lang)} · {activeSurah.verses_count} {t('verses')}
                </Text>
              </View>
              <Pressable onPress={() => onOpenReading(activeSurah.number)} hitSlop={8} style={styles.readButton}>
                <Ionicons name="arrow-forward" size={18} color={colors.onPrimary} />
              </Pressable>
            </View>
          </Card>
        ) : null}

        <Text style={styles.footerNote}>{t('tagline')}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function QuestStep({ label, detail, done }: { label: string; detail: string; done: boolean }) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <View style={styles.questStep}>
      <View style={[styles.questStepIcon, done && styles.questStepIconDone]}>
        <Ionicons
          name={done ? 'checkmark' : 'ellipse-outline'}
          size={done ? 14 : 15}
          color={done ? colors.onPrimary : colors.textMuted}
        />
      </View>
      <Text style={[styles.questStepLabel, done && styles.questStepLabelDone]} numberOfLines={1}>
        {label}
      </Text>
      <Text style={styles.questStepDetail}>{detail}</Text>
    </View>
  );
}

function CoverageStat({
  label,
  hint,
  pct,
  lang,
  color,
  track,
}: {
  label: string;
  hint: string;
  pct: number;
  lang: 'tr' | 'en';
  color: string;
  track: string;
}) {
  const styles = useStyles();
  const clamped = Math.max(0, Math.min(100, pct));
  const formatted = lang === 'tr' ? `%${pct.toFixed(1)}` : `${pct.toFixed(1)}%`;
  return (
    <View style={styles.coverageRow}>
      <View style={styles.coverageLabels}>
        <Text style={styles.coverageLabel}>{label}</Text>
        <Text style={[styles.coverageValue, { color }]}>{formatted}</Text>
      </View>
      <View style={[styles.coverageTrack, { backgroundColor: track }]}>
        <View style={[styles.coverageFill, { width: `${clamped}%`, backgroundColor: color }]} />
      </View>
      <Text style={styles.coverageHint}>{hint}</Text>
    </View>
  );
}

function StatBox({ label, value, icon }: { label: string; value: string; icon: React.ComponentProps<typeof Ionicons>['name'] }) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <View style={styles.statBox}>
      <Ionicons name={icon} size={16} color={colors.accent} />
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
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
    header: {
      marginTop: spacing.sm,
      marginBottom: spacing.lg,
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
    },
    brand: {
      fontSize: 30,
      fontFamily: fonts.display,
      letterSpacing: -0.5,
      color: colors.text,
    },
    /** Ambalajdaki logonun arkasındaki pastel yeşil ışıltı */
    brandGlow: {
      alignSelf: 'flex-start',
      backgroundColor: colors.glow,
      borderRadius: radius.pill,
      paddingHorizontal: spacing.md,
      paddingVertical: 2,
      marginLeft: -spacing.xs,
      marginBottom: 2,
    },
    greeting: {
      marginTop: 2,
      fontSize: 13,
      fontFamily: fonts.regular,
      color: colors.textMuted,
      maxWidth: 280,
    },
    logoMark: {
      width: 40,
      height: 40,
      borderRadius: radius.md,
      backgroundColor: colors.accentSoft,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 2,
    },
    hero: {
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      padding: spacing.lg,
      borderWidth: 1,
      borderColor: colors.line,
    },
    heroLabel: {
      color: colors.text,
      fontSize: 12,
      fontFamily: fonts.bold,
      letterSpacing: 1.1,
      textTransform: 'uppercase',
    },
    questTop: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    questStreak: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: colors.primarySoft,
      borderRadius: radius.pill,
      paddingHorizontal: 9,
      paddingVertical: 4,
    },
    questStreakText: {
      color: colors.primary,
      fontSize: 11,
      fontFamily: fonts.bold,
    },
    questSteps: {
      marginTop: spacing.md,
      borderBottomWidth: 1,
      borderBottomColor: colors.line,
    },
    questStep: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 9,
      paddingVertical: 9,
      borderTopWidth: 1,
      borderTopColor: colors.line,
    },
    questStepIcon: {
      width: 22,
      height: 22,
      borderRadius: 11,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    questStepIconDone: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    questStepLabel: {
      flex: 1,
      color: colors.text,
      fontSize: 14,
      fontFamily: fonts.semibold,
    },
    questStepLabelDone: {
      color: colors.textMuted,
    },
    questStepDetail: {
      color: colors.textMuted,
      fontSize: 12,
      fontFamily: fonts.semibold,
    },
    heroNumbers: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: spacing.sm,
    },
    heroStat: {
      flexDirection: 'row',
      alignItems: 'baseline',
      gap: 6,
    },
    heroNumber: {
      color: colors.text,
      fontSize: 40,
      fontFamily: fonts.display,
    },
    heroUnit: {
      color: colors.textMuted,
      fontSize: 14,
      fontFamily: fonts.semibold,
    },
    heroDivider: {
      width: 1,
      height: 30,
      backgroundColor: colors.border,
      marginHorizontal: spacing.lg,
    },
    heroProgress: {
      marginTop: spacing.md,
    },
    progressRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginBottom: 6,
    },
    progressText: {
      color: colors.textMuted,
      fontSize: 11,
      fontFamily: fonts.semibold,
    },
    heroBar: {
      backgroundColor: colors.primarySoft,
    },
    heroButton: {
      marginTop: spacing.lg,
      backgroundColor: colors.primary,
      borderRadius: radius.md,
      minHeight: 50,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
    },
    heroButtonText: {
      color: colors.onPrimary,
      fontSize: 15,
      fontFamily: fonts.bold,
    },
    heroHint: {
      marginTop: spacing.sm,
      color: colors.textMuted,
      fontSize: 12,
      fontFamily: fonts.regular,
      lineHeight: 17,
      textAlign: 'center',
    },
    heroHintDone: {
      color: colors.primary,
      fontFamily: fonts.bold,
    },
    heroNote: {
      marginTop: spacing.sm,
      color: colors.text,
      fontSize: 12,
      fontFamily: fonts.regular,
      lineHeight: 17,
      backgroundColor: colors.accentSoft,
      borderRadius: radius.md,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      overflow: 'hidden',
    },
    heroButtonTextDone: {
      color: colors.primary,
    },
    heroButtonDone: {
      backgroundColor: colors.primarySoft,
    },
    pathCard: {
      marginTop: spacing.md,
      backgroundColor: colors.surface,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      padding: spacing.md,
      gap: 8,
    },
    pathCurrent: {
      fontSize: 12,
      fontFamily: fonts.bold,
      color: colors.primary,
    },
    pathRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: 2,
    },
    pathStop: {
      alignItems: 'center',
      gap: 4,
    },
    pathDot: {
      width: 10,
      height: 10,
      borderRadius: 5,
      backgroundColor: colors.border,
    },
    pathDotActive: {
      width: 14,
      height: 14,
      borderRadius: 7,
      backgroundColor: colors.primary,
    },
    pathLine: {
      flex: 1,
      height: 2,
      backgroundColor: colors.border,
      marginHorizontal: 4,
      marginBottom: 16,
    },
    pathLineActive: {
      backgroundColor: colors.primary,
    },
    pathLabel: {
      fontSize: 10,
      fontFamily: fonts.semibold,
      color: colors.textMuted,
    },
    pathLabelActive: {
      color: colors.primary,
      fontFamily: fonts.bold,
    },
    pathBar: {
      marginTop: 2,
    },
    statsRow: {
      flexDirection: 'row',
      gap: spacing.sm,
      marginTop: spacing.md,
    },
    statBox: {
      flex: 1,
      backgroundColor: colors.surface,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      paddingVertical: spacing.md,
      paddingHorizontal: spacing.sm,
      alignItems: 'center',
      gap: 4,
    },
    statValue: {
      fontSize: 18,
      fontFamily: fonts.bold,
      color: colors.text,
    },
    statLabel: {
      fontSize: 10,
      fontFamily: fonts.semibold,
      color: colors.textMuted,
      textAlign: 'center',
    },
    coverageCard: {
      marginTop: spacing.sm,
      backgroundColor: colors.surface,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      padding: spacing.md,
      gap: spacing.md,
    },
    coverageHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    coverageTitle: {
      fontSize: 11,
      fontFamily: fonts.bold,
      letterSpacing: 1,
      textTransform: 'uppercase',
      color: colors.textMuted,
    },
    coverageRow: {
      gap: 5,
    },
    coverageLabels: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    coverageLabel: {
      fontSize: 13,
      fontFamily: fonts.bold,
      color: colors.text,
    },
    coverageValue: {
      fontSize: 15,
      fontFamily: fonts.bold,
    },
    coverageTrack: {
      height: 8,
      borderRadius: 4,
      overflow: 'hidden',
    },
    coverageFill: {
      height: 8,
      borderRadius: 4,
    },
    coverageHint: {
      fontSize: 11,
      fontFamily: fonts.regular,
      lineHeight: 15,
      color: colors.textMuted,
    },
    functionCard: {
      marginTop: spacing.md,
      backgroundColor: colors.surface,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      padding: spacing.md,
      gap: 8,
    },
    functionCount: {
      fontSize: 13,
      fontFamily: fonts.bold,
      color: colors.text,
    },
    functionTrack: {
      height: 8,
      borderRadius: 4,
      overflow: 'hidden',
      backgroundColor: colors.accentSoft,
    },
    functionFill: {
      height: 8,
      borderRadius: 4,
      backgroundColor: colors.accent,
    },
    cardsRow: {
      marginTop: spacing.md,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      backgroundColor: colors.surface,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      padding: spacing.md,
    },
    cardsRowPressed: {
      opacity: 0.75,
    },
    cardsIcon: {
      width: 38,
      height: 38,
      borderRadius: radius.md,
      backgroundColor: colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    cardsTitle: {
      fontSize: 14,
      fontFamily: fonts.bold,
      color: colors.text,
    },
    cardsMeta: {
      marginTop: 2,
      fontSize: 12,
      fontFamily: fonts.regular,
      color: colors.textMuted,
    },
    wordCard: {
      marginTop: spacing.lg,
      backgroundColor: colors.accentSoft,
      borderRadius: radius.lg,
      padding: spacing.lg,
      borderWidth: 1,
      borderColor: colors.border,
    },
    wordHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    wordLabel: {
      fontSize: 12,
      fontFamily: fonts.bold,
      letterSpacing: 1.1,
      textTransform: 'uppercase',
      color: colors.line,
    },
    wordArabic: {
      marginTop: spacing.sm,
      color: colors.text,
    },
    wordTranslit: {
      marginTop: 2,
      fontFamily: fonts.italic,
      color: colors.textMuted,
    },
    wordMeaning: {
      marginTop: spacing.xs,
      fontSize: 20,
      fontFamily: fonts.bold,
      color: colors.text,
    },
    wordMeta: {
      marginTop: spacing.xs,
      gap: 6,
    },
    wordMetaText: {
      fontSize: 12,
      fontFamily: fonts.regular,
      color: colors.textMuted,
    },
    wordButton: {
      marginTop: spacing.md,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 10,
      borderRadius: radius.md,
      backgroundColor: colors.frost,
    },
    wordButtonText: {
      fontSize: 13,
      fontFamily: fonts.bold,
      color: colors.primary,
    },
    readCard: {
      marginTop: spacing.lg,
    },
    readRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
    },
    readIcon: {
      width: 42,
      height: 42,
      borderRadius: radius.md,
      backgroundColor: colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    readTitle: {
      fontSize: 14,
      fontFamily: fonts.bold,
      color: colors.text,
    },
    readSubtitle: {
      marginTop: 2,
      fontSize: 12,
      fontFamily: fonts.regular,
      color: colors.textMuted,
    },
    readButton: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    footerNote: {
      marginTop: spacing.xl,
      textAlign: 'center',
      fontFamily: fonts.italic,
      color: colors.textMuted,
    },
  }),
);
