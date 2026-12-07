import React, { useCallback, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { SafeAreaView } from 'react-native-safe-area-context';
import Constants from 'expo-constants';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useI18n } from '../i18n';
import { fonts, makeStyles, radius, spacing, useColors, useTheme, type ThemeMode } from '../theme';
import { ArabicText, Card, ConfirmModal, SectionTitle } from '../components/ui';
import {
  DAILY_NEW_MAX,
  DAILY_NEW_MIN,
  type ArabicScript,
  getContentCounts,
  getContentVersion,
  getStats,
  resetProgress,
  type Settings,
  type Stats,
} from '../db';
import { STAGES, stageLabelKey } from '../stages';
import { ANDROID_APK_URL, apkDownloadMode } from '../app-download';

const PRIVACY_URL = 'https://ugur-er.github.io/ayetanla/privacy.html';
const APP_VERSION = Constants.expoConfig?.version ?? '';

const SCRIPT_OPTIONS: ArabicScript[] = ['abay', 'uthmani'];

/** Seçili yazının örneği (Fâtiha 2), veritabanındaki metnin aynısı. */
const SCRIPT_SAMPLE: Record<ArabicScript, string> = {
  abay: 'اَلْحَمْدُ لِلّٰهِ رَبِّ الْعَالَم۪ينَۙ',
  uthmani: 'ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَـٰلَمِينَ',
};

const THEME_OPTIONS: { mode: ThemeMode; icon: React.ComponentProps<typeof Ionicons>['name'] }[] = [
  { mode: 'system', icon: 'phone-portrait-outline' },
  { mode: 'light', icon: 'sunny-outline' },
  { mode: 'dark', icon: 'moon-outline' },
];

type Props = {
  settings: Settings;
  updateSettings: (patch: Partial<Settings>) => Promise<void>;
};

export function SettingsScreen({ settings, updateSettings }: Props) {
  const styles = useStyles();
  const colors = useColors();
  const { mode: themeMode, setMode: setThemeMode } = useTheme();
  const db = useSQLiteContext();
  const router = useRouter();
  const { t, lang } = useI18n();
  const [stats, setStats] = useState<Stats | null>(null);
  const [version, setVersion] = useState<string>('');
  const [counts, setCounts] = useState<{ lemmas: number; roots: number; verses: number } | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [apkMode] = useState(apkDownloadMode);

  const load = async () => {
    const [s, v, c] = await Promise.all([
      getStats(db, settings.dailyNew, settings.stage, new Date(), settings.lang),
      getContentVersion(db),
      getContentCounts(db),
    ]);
    setStats(s);
    setVersion(v ?? '');
    setCounts(c);
  };

  useFocusEffect(
    useCallback(() => {
      load();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [db, settings.dailyNew, settings.stage]),
  );

  const confirmReset = () => {
    setConfirmOpen(true);
  };

  const handleConfirmReset = async () => {
    setConfirmOpen(false);
    await resetProgress(db);
    await load();
  };

  const formatPct = (value: number) =>
    lang === 'tr' ? `%${value.toFixed(1)}` : `${value.toFixed(1)}%`;

  const changeDaily = (delta: number) => {
    const next = Math.max(DAILY_NEW_MIN, Math.min(DAILY_NEW_MAX, settings.dailyNew + delta));
    updateSettings({ dailyNew: next });
  };

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <ScrollView style={styles.screen} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.title}>{t('settings_title')}</Text>

        <SectionTitle>{t('settings_language')}</SectionTitle>
        <Card style={styles.card}>
          <View style={styles.segment}>
            {(['tr', 'en'] as const).map((code) => {
              const active = settings.lang === code;
              return (
                <Pressable
                  key={code}
                  onPress={() => updateSettings({ lang: code })}
                  style={[styles.segmentItem, active && styles.segmentItemActive]}
                >
                  <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                    {code === 'tr' ? 'Türkçe' : 'English'}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Card>

        <SectionTitle>{t('settings_theme')}</SectionTitle>
        <Card style={styles.card}>
          <View style={styles.segment}>
            {THEME_OPTIONS.map(({ mode, icon }) => {
              const active = themeMode === mode;
              return (
                <Pressable
                  key={mode}
                  onPress={() => setThemeMode(mode)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  style={[styles.segmentItem, styles.themeItem, active && styles.segmentItemActive]}
                >
                  <Ionicons name={icon} size={15} color={active ? colors.onPrimary : colors.textMuted} />
                  <Text style={[styles.segmentText, active && styles.segmentTextActive]}>{t(`theme_${mode}`)}</Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={styles.rowNote}>{t('settings_theme_note')}</Text>
        </Card>

        <SectionTitle>{t('settings_script')}</SectionTitle>
        <Card style={styles.card}>
          <View style={styles.segment}>
            {SCRIPT_OPTIONS.map((script) => {
              const active = settings.arabicScript === script;
              return (
                <Pressable
                  key={script}
                  onPress={() => void updateSettings({ arabicScript: script })}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  style={[styles.segmentItem, active && styles.segmentItemActive]}
                >
                  <Text style={[styles.segmentText, active && styles.segmentTextActive]}>{t(`script_${script}`)}</Text>
                </Pressable>
              );
            })}
          </View>
          <ArabicText style={styles.scriptSample}>{SCRIPT_SAMPLE[settings.arabicScript]}</ArabicText>
        </Card>

        {apkMode !== 'hidden' ? (
          <>
            <SectionTitle>{t('settings_android_title')}</SectionTitle>
            <Card style={styles.card}>
              <View style={styles.apkRow}>
                <View style={styles.apkIcon}>
                  <Ionicons name="logo-android" size={20} color={colors.primary} />
                </View>
                <Text style={[styles.rowNote, styles.apkBody]}>{t('settings_android_body')}</Text>
              </View>
              {apkMode === 'download' ? (
                <>
                  <Pressable
                    onPress={() => void Linking.openURL(ANDROID_APK_URL)}
                    accessibilityRole="link"
                    style={({ pressed }) => [styles.apkButton, { opacity: pressed ? 0.85 : 1 }]}
                  >
                    <Ionicons name="download-outline" size={16} color={colors.onPrimary} />
                    <Text style={styles.apkButtonText}>{t('settings_android_button')}</Text>
                  </Pressable>
                  <Text style={styles.rowNote}>{t('settings_android_install_note')}</Text>
                </>
              ) : (
                <Text style={styles.rowNote}>{t('settings_android_ios_note')}</Text>
              )}
            </Card>
          </>
        ) : null}

        <SectionTitle>{t('settings_intro')}</SectionTitle>
        <Card style={styles.card}>
          <Text style={styles.rowNote}>{t('settings_intro_note')}</Text>
          <Pressable
            onPress={() => router.push('/intro')}
            style={({ pressed }) => [styles.introButton, { opacity: pressed ? 0.85 : 1 }]}
          >
            <Ionicons name="play-circle-outline" size={16} color={colors.primary} />
            <Text style={styles.introButtonText}>{t('settings_intro_open')}</Text>
          </Pressable>
        </Card>

        <SectionTitle>{t('settings_daily')}</SectionTitle>
        <Card style={styles.card}>
          <View style={styles.rowBetween}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>{t('settings_daily')}</Text>
              <Text style={styles.rowNote}>{t('settings_daily_note')}</Text>
            </View>
            <View style={styles.stepper}>
              <Pressable
                onPress={() => changeDaily(-5)}
                disabled={settings.dailyNew <= DAILY_NEW_MIN}
                hitSlop={6}
                style={[styles.stepButton, settings.dailyNew <= DAILY_NEW_MIN && styles.stepButtonDisabled]}
              >
                <Ionicons name="remove" size={16} color={colors.primary} />
              </Pressable>
              <Text style={styles.stepValue}>{settings.dailyNew}</Text>
              <Pressable
                onPress={() => changeDaily(5)}
                disabled={settings.dailyNew >= DAILY_NEW_MAX}
                hitSlop={6}
                style={[styles.stepButton, settings.dailyNew >= DAILY_NEW_MAX && styles.stepButtonDisabled]}
              >
                <Ionicons name="add" size={16} color={colors.primary} />
              </Pressable>
            </View>
          </View>
        </Card>

        <SectionTitle>{t('settings_stage')}</SectionTitle>
        <Card style={styles.card}>
          <View style={styles.chips}>
            {STAGES.map((stage) => {
              const active = settings.stage === stage;
              const label = t(stageLabelKey(stage));
              return (
                <Pressable
                  key={stage}
                  onPress={() => updateSettings({ stage })}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={styles.rowNote}>{t('settings_stage_note')}</Text>
        </Card>

        <SectionTitle>{t('reading_title')}</SectionTitle>
        <Card style={styles.card}>
          <View style={styles.rowBetween}>
            <View style={{ flex: 1, paddingRight: spacing.md }}>
              <Text style={styles.rowTitle}>{t('settings_show_glosses')}</Text>
              <Text style={styles.rowNote}>{t('settings_show_glosses_note')}</Text>
            </View>
            <Switch
              value={settings.showGlosses}
              onValueChange={(value) => updateSettings({ showGlosses: value })}
              trackColor={{ false: colors.border, true: colors.primarySoft }}
              thumbColor={settings.showGlosses ? colors.primary : colors.switchThumb}
            />
          </View>
        </Card>

        <SectionTitle>{t('stat_streak')}</SectionTitle>
        <Card style={styles.card}>
          <View style={styles.rowBetween}>
            <View style={{ flex: 1, paddingRight: spacing.md }}>
              <Text style={styles.rowTitle}>{t('settings_show_streak')}</Text>
              <Text style={styles.rowNote}>{t('settings_show_streak_note')}</Text>
            </View>
            <Switch
              value={settings.showStreak}
              onValueChange={(value) => updateSettings({ showStreak: value })}
              trackColor={{ false: colors.border, true: colors.primarySoft }}
              thumbColor={settings.showStreak ? colors.primary : colors.switchThumb}
            />
          </View>
        </Card>

        <SectionTitle>{t('settings_progress')}</SectionTitle>
        <Card style={styles.card}>
          <View style={styles.statGrid}>
            <SmallStat label={t('stat_introduced')} value={String(stats?.introduced ?? 0)} />
            <SmallStat label={t('stat_learned')} value={String(stats?.learned ?? 0)} />
            <SmallStat label={t('stat_total_reviews')} value={String(stats?.totalReviews ?? 0)} />
            {settings.showStreak ? (
              <SmallStat label={t('stat_streak')} value={`${stats?.streak ?? 0}`} />
            ) : null}
            <SmallStat
              label={t('coverage_reviewed')}
              value={formatPct(stats?.reviewedCoverage ?? 0)}
            />
            <SmallStat
              label={t('coverage_learned')}
              value={formatPct(stats?.learnedCoverage ?? 0)}
            />
          </View>
          <Pressable onPress={confirmReset} style={styles.resetButton}>
            <Ionicons name="trash-outline" size={16} color={colors.danger} />
            <Text style={styles.resetText}>{t('settings_reset')}</Text>
          </Pressable>
        </Card>

        <SectionTitle>{t('settings_content')}</SectionTitle>
        <Card style={styles.card}>
          <Text style={styles.rowNote}>
            {counts ? `${counts.lemmas} lemma · ${counts.roots} ${t('root').toLowerCase()} · ${counts.verses} ${t('verse_short')}` : '—'}
          </Text>
          {version ? <Text style={styles.version}>v{version}</Text> : null}
        </Card>

        <SectionTitle>{t('credit_title')}</SectionTitle>
        <Card style={styles.card}>
          <Text style={styles.body}>{t('credit_body')}</Text>
        </Card>

        <SectionTitle>{t('settings_about')}</SectionTitle>
        <Card style={styles.card}>
          <Text style={styles.body}>{t('about_body')}</Text>
          <Pressable
            onPress={() => void Linking.openURL(PRIVACY_URL)}
            accessibilityRole="link"
            style={({ pressed }) => [styles.linkRow, { opacity: pressed ? 0.7 : 1 }]}
          >
            <Ionicons name="shield-checkmark-outline" size={16} color={colors.primary} />
            <Text style={styles.linkText}>{t('privacy_policy')}</Text>
            <Ionicons name="open-outline" size={14} color={colors.textMuted} />
          </Pressable>
        </Card>

        <Text style={styles.footer}>
          Ayetanla{APP_VERSION ? ` · ${APP_VERSION}` : ''} · {lang === 'tr' ? 'Ücretsiz, reklamsız' : 'Free, no ads'}
        </Text>

        <ConfirmModal
          visible={confirmOpen}
          title={t('settings_reset')}
          body={t('settings_reset_confirm')}
          cancelLabel={t('settings_cancel')}
          confirmLabel={t('settings_reset')}
          destructive
          onCancel={() => setConfirmOpen(false)}
          onConfirm={() => void handleConfirmReset()}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

function SmallStat({ label, value }: { label: string; value: string }) {
  const styles = useStyles();
  return (
    <View style={styles.smallStat}>
      <Text style={styles.smallStatValue}>{value}</Text>
      <Text style={styles.smallStatLabel}>{label}</Text>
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
    title: {
      fontSize: 28,
      fontFamily: fonts.display,
      color: colors.primary,
      marginTop: spacing.sm,
    },
    card: {
      padding: spacing.lg,
    },
    segment: {
      flexDirection: 'row',
      backgroundColor: colors.surfaceAlt,
      borderRadius: radius.md,
      padding: 4,
      gap: 4,
    },
    segmentItem: {
      flex: 1,
      paddingVertical: 10,
      alignItems: 'center',
      borderRadius: radius.sm,
    },
    scriptSample: {
      marginTop: spacing.md,
      fontSize: 26,
      lineHeight: 52,
      textAlign: 'center',
    },
    themeItem: {
      flexDirection: 'row',
      justifyContent: 'center',
      gap: 6,
    },
    segmentItemActive: {
      backgroundColor: colors.primary,
    },
    segmentText: {
      fontSize: 14,
      fontFamily: fonts.bold,
      color: colors.textMuted,
    },
    segmentTextActive: {
      color: colors.onPrimary,
    },
    rowBetween: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    rowTitle: {
      fontSize: 15,
      fontFamily: fonts.bold,
      color: colors.text,
    },
    rowNote: {
      marginTop: 4,
      fontSize: 12,
      fontFamily: fonts.regular,
      lineHeight: 18,
      color: colors.textMuted,
    },
    stepper: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      backgroundColor: colors.surfaceAlt,
      borderRadius: radius.pill,
      paddingHorizontal: spacing.sm,
      paddingVertical: 4,
    },
    stepButton: {
      width: 28,
      height: 28,
      borderRadius: 14,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: colors.border,
    },
    stepButtonDisabled: {
      opacity: 0.35,
    },
    stepValue: {
      minWidth: 24,
      textAlign: 'center',
      fontSize: 15,
      fontFamily: fonts.bold,
      color: colors.text,
    },
    chips: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
      marginBottom: spacing.sm,
    },
    chip: {
      paddingVertical: 8,
      paddingHorizontal: spacing.md,
      borderRadius: radius.pill,
      backgroundColor: colors.surfaceAlt,
      borderWidth: 1,
      borderColor: colors.border,
    },
    chipActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    chipText: {
      fontSize: 12,
      fontFamily: fonts.bold,
      color: colors.textMuted,
    },
    chipTextActive: {
      color: colors.onPrimary,
    },
    statGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
    },
    smallStat: {
      width: '47%',
      backgroundColor: colors.surfaceAlt,
      borderRadius: radius.md,
      paddingVertical: spacing.md,
      alignItems: 'center',
    },
    smallStatValue: {
      fontSize: 20,
      fontFamily: fonts.display,
      color: colors.text,
    },
    smallStatLabel: {
      marginTop: 2,
      fontSize: 10,
      fontFamily: fonts.semibold,
      color: colors.textMuted,
      textAlign: 'center',
    },
    introButton: {
      marginTop: spacing.md,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 10,
      borderRadius: radius.md,
      backgroundColor: colors.primarySoft,
    },
    introButtonText: {
      fontSize: 13,
      fontFamily: fonts.bold,
      color: colors.primary,
    },
    apkRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
    },
    apkIcon: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    apkBody: {
      flex: 1,
      marginTop: 0,
    },
    apkButton: {
      marginTop: spacing.md,
      marginBottom: spacing.xs,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 12,
      borderRadius: radius.md,
      backgroundColor: colors.primary,
    },
    apkButtonText: {
      fontSize: 14,
      fontFamily: fonts.bold,
      color: colors.onPrimary,
    },
    resetButton: {
      marginTop: spacing.lg,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 12,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.dangerBorder,
      backgroundColor: colors.dangerSoft,
    },
    resetText: {
      fontSize: 13,
      fontFamily: fonts.bold,
      color: colors.danger,
    },
    body: {
      fontSize: 13,
      fontFamily: fonts.regular,
      lineHeight: 20,
      color: colors.textMuted,
    },
    linkRow: {
      marginTop: spacing.md,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    linkText: {
      flex: 1,
      fontSize: 14,
      fontFamily: fonts.bold,
      color: colors.primary,
    },
    version: {
      marginTop: spacing.sm,
      fontSize: 11,
      color: colors.accent,
      fontFamily: fonts.bold,
    },
    footer: {
      marginTop: spacing.xl,
      textAlign: 'center',
      fontSize: 11,
      fontFamily: fonts.regular,
      color: colors.textMuted,
    },
  }),
);
