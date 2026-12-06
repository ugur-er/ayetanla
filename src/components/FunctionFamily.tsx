import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useI18n } from '../i18n';
import { fonts, makeStyles, radius, spacing } from '../theme';
import { familiesFor, rowMatches, type Family } from '../function-families';
import { ArabicText } from './ui';

/**
 * Bir edat/zamirin ailesi: zamirlerde erkek/dişil, tekil/ikil/çoğul
 * biçimleri; edatlarda zamirle birleşmiş hâller ve kardeş edatlar. Seçilen
 * kelimenin satırı vurgulanır.
 */
export function FunctionFamilies({ lemmaId }: { lemmaId: string }) {
  const styles = useStyles();
  const { t } = useI18n();
  const families = familiesFor(lemmaId);
  if (families.length === 0) return null;
  return (
    <View style={styles.wrap}>
      <Text style={styles.sectionLabel}>{t('functions_family')}</Text>
      {families.map((family) => (
        <FamilyCard key={family.id} family={family} lemmaId={lemmaId} />
      ))}
    </View>
  );
}

function FamilyCard({ family, lemmaId }: { family: Family; lemmaId: string }) {
  const styles = useStyles();
  const { lang } = useI18n();
  const pick = (text: { tr: string; en: string }) => (lang === 'tr' ? text.tr : text.en);
  const hasAttached = family.groups.some((g) => g.rows.some((r) => r.attached));

  return (
    <View style={styles.card}>
      <Text style={styles.title}>{pick(family.title)}</Text>
      {family.note ? <Text style={styles.note}>{pick(family.note)}</Text> : null}

      {family.columns && hasAttached ? (
        <View style={styles.headerRow}>
          <Text style={[styles.headerCell, styles.labelCell]} />
          <Text style={[styles.headerCell, styles.formCell]}>{pick(family.columns[1])}</Text>
          <Text style={[styles.headerCell, styles.formCell]}>{pick(family.columns[0])}</Text>
        </View>
      ) : null}

      {family.groups.map((group, gi) => (
        <View key={gi} style={styles.group}>
          {group.title ? <Text style={styles.groupTitle}>{pick(group.title)}</Text> : null}
          {group.rows.map((row, ri) => {
            const active = rowMatches(row, lemmaId);
            return (
              <View key={`${row.ar}-${ri}`} style={[styles.row, active && styles.rowActive]}>
                <Text style={[styles.label, styles.labelCell, active && styles.labelActive]}>{pick(row.label)}</Text>
                {hasAttached ? (
                  <ArabicText style={[styles.form, styles.formCell, styles.attached]}>{row.attached ?? ''}</ArabicText>
                ) : null}
                <ArabicText style={[styles.form, hasAttached ? styles.formCell : styles.formWide, active && styles.formActive]}>
                  {row.ar}
                </ArabicText>
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const useStyles = makeStyles((colors) =>
  StyleSheet.create({
    wrap: {
      marginTop: spacing.md,
      gap: spacing.sm,
    },
    sectionLabel: {
      fontSize: 11,
      fontFamily: fonts.bold,
      letterSpacing: 1,
      textTransform: 'uppercase',
      color: colors.textMuted,
    },
    card: {
      backgroundColor: colors.surfaceAlt,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      padding: spacing.md,
    },
    title: {
      fontSize: 14,
      fontFamily: fonts.bold,
      color: colors.text,
    },
    note: {
      marginTop: 4,
      fontSize: 12,
      fontFamily: fonts.regular,
      lineHeight: 18,
      color: colors.textMuted,
    },
    headerRow: {
      flexDirection: 'row',
      marginTop: spacing.sm,
      paddingHorizontal: spacing.sm,
    },
    headerCell: {
      fontSize: 10,
      fontFamily: fonts.bold,
      letterSpacing: 0.5,
      textTransform: 'uppercase',
      color: colors.textMuted,
      textAlign: 'right',
    },
    group: {
      marginTop: spacing.sm,
    },
    groupTitle: {
      marginBottom: 2,
      fontSize: 11,
      fontFamily: fonts.semibold,
      color: colors.primary,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: spacing.sm,
      paddingVertical: 2,
      borderRadius: radius.sm,
    },
    rowActive: {
      backgroundColor: colors.primarySoft,
    },
    labelCell: {
      flex: 1,
    },
    formCell: {
      width: 82,
    },
    formWide: {
      flex: 1,
    },
    label: {
      fontSize: 12,
      fontFamily: fonts.regular,
      color: colors.text,
    },
    labelActive: {
      fontFamily: fonts.bold,
      color: colors.primary,
    },
    form: {
      fontSize: 22,
      lineHeight: 38,
      color: colors.text,
      textAlign: 'right',
    },
    attached: {
      color: colors.textMuted,
    },
    formActive: {
      color: colors.primary,
    },
  }),
);
