import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { Stats } from '../db';
import { useI18n } from '../i18n';
import { fonts, makeStyles, radius, spacing } from '../theme';
import { ProgressBar } from './ui';

type SummaryStats = Pick<
  Stats,
  'introduced' | 'learned' | 'totalReviews' | 'reviewedCoverage' | 'learnedCoverage'
>;

/**
 * Ana sayfadaki sade ilerleme kartı: üç sayı ve metin kapsamı çubukları.
 * Gün serisi burada yoktur; ekranın üstündeki rozette görünür.
 */
export function ProgressSummary({ stats }: { stats: SummaryStats }) {
  const styles = useStyles();
  const { t, lang } = useI18n();
  const locale = lang === 'tr' ? 'tr-TR' : 'en-US';

  const pct = (value: number) => {
    const text = value.toLocaleString(locale, { maximumFractionDigits: 1 });
    return lang === 'tr' ? `%${text}` : `${text}%`;
  };

  const counts = [
    { label: t('home_started'), value: stats.introduced },
    { label: t('home_learned'), value: stats.learned },
    { label: t('home_reviews'), value: stats.totalReviews },
  ];
  const coverage = [
    { label: t('coverage_reviewed'), value: stats.reviewedCoverage },
    { label: t('coverage_learned'), value: stats.learnedCoverage },
  ];

  return (
    <View style={styles.card}>
      <Text style={styles.title}>{t('home_progress_title')}</Text>
      <View style={styles.counts}>
        {counts.map((item) => (
          <View key={item.label} style={styles.count}>
            <Text style={styles.value} numberOfLines={1} adjustsFontSizeToFit>
              {item.value.toLocaleString(locale)}
            </Text>
            <Text style={styles.label} numberOfLines={1}>
              {item.label}
            </Text>
          </View>
        ))}
      </View>
      {coverage.map((item) => (
        <View key={item.label} style={styles.coverage}>
          <View style={styles.coverageRow}>
            <Text style={styles.label}>{item.label}</Text>
            <Text style={styles.percent}>{pct(item.value)}</Text>
          </View>
          <ProgressBar value={item.value / 100} />
        </View>
      ))}
    </View>
  );
}

const useStyles = makeStyles((colors) =>
  StyleSheet.create({
    card: {
      marginTop: spacing.lg,
      padding: spacing.lg,
      borderRadius: radius.md,
      backgroundColor: colors.surface,
      gap: spacing.md,
    },
    title: {
      fontSize: 15,
      fontFamily: fonts.semibold,
      color: colors.text,
    },
    counts: {
      flexDirection: 'row',
      marginBottom: spacing.xs,
    },
    count: {
      flex: 1,
    },
    value: {
      fontSize: 26,
      fontFamily: fonts.heavy,
      color: colors.text,
    },
    label: {
      fontSize: 13,
      fontFamily: fonts.regular,
      color: colors.textMuted,
    },
    coverage: {
      gap: 6,
    },
    coverageRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
    },
    percent: {
      fontSize: 13,
      fontFamily: fonts.bold,
      color: colors.text,
    },
  }),
);
