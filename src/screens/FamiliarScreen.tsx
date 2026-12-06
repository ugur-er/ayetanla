import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useI18n } from '../i18n';
import { fonts, makeStyles, radius, spacing, useColors } from '../theme';
import { ArabicText, Button, Loading, Pill, ProgressBar } from '../components/ui';
import { confirmFamiliar, getFamiliarCandidates, type LemmaRow, type Settings } from '../db';

type Props = {
  settings: Settings;
  onClose: () => void;
};

/**
 * Türkçeden tanıdık kelimeleri tek dokunuşla işaretleme ekranı. Bu kelimeler
 * yeni kelime kotasını doldurmaz; "Biliyorum" haftalar sonra bir kontrol,
 * "Emin değilim" kısa sürede normal tekrar demektir.
 */
export function FamiliarScreen({ settings, onClose }: Props) {
  const styles = useStyles();
  const colors = useColors();
  const db = useSQLiteContext();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const [words, setWords] = useState<LemmaRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [index, setIndex] = useState(0);
  const [knownCount, setKnownCount] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    getFamiliarCandidates(db, settings)
      .then((rows) => {
        if (alive) setWords(rows);
      })
      .catch((error) => {
        console.error('Tanıdık kelimeler yüklenemedi:', error);
        if (alive) setFailed(true);
      });
    return () => {
      alive = false;
    };
    // Liste ekran açılırken bir kez alınır.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db]);

  if (failed) {
    return (
      <View style={[styles.screen, styles.center, { paddingTop: insets.top }]}>
        <Text style={styles.doneTitle}>{t('error_title')}</Text>
        <Button label={t('back_home')} onPress={onClose} style={styles.doneButton} />
      </View>
    );
  }
  if (!words) return <Loading label={t('loading_preparing')} />;

  const word = words[index];

  const answer = async (known: boolean) => {
    if (!word || busy) return;
    setBusy(true);
    try {
      await confirmFamiliar(db, word.id, known);
      if (known) setKnownCount((n) => n + 1);
      setIndex((i) => i + 1);
    } catch (error) {
      console.error('Tanıdık kelime kaydedilemedi:', error);
    } finally {
      setBusy(false);
    }
  };

  if (!word) {
    return (
      <View style={[styles.screen, styles.center, { paddingTop: insets.top + spacing.xl }]}>
        <View style={styles.doneIcon}>
          <Ionicons name="checkmark" size={30} color={colors.onPrimary} />
        </View>
        <Text style={styles.doneTitle}>{t('familiar_done_title')}</Text>
        <Text style={styles.doneBody}>
          {words.length > 0 ? t('familiar_done_body', { known: knownCount }) : t('familiar_empty')}
        </Text>
        <Button label={t('back_home')} onPress={onClose} style={styles.doneButton} />
      </View>
    );
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top + spacing.sm, paddingBottom: insets.bottom + spacing.md }]}>
      <View style={styles.header}>
        <Pressable onPress={onClose} hitSlop={10} style={styles.iconButton} accessibilityLabel={t('back_home')}>
          <Ionicons name="close" size={20} color={colors.textMuted} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <View style={styles.headerRow}>
            <Text style={styles.headerTitle}>{t('familiar_title')}</Text>
            <Text style={styles.headerCount}>
              {index + 1} / {words.length}
            </Text>
          </View>
          <ProgressBar value={index / words.length} />
        </View>
      </View>

      <Text style={styles.intro}>{t('familiar_intro')}</Text>

      <View style={styles.card}>
        <ArabicText style={styles.arabic}>{word.arabic}</ArabicText>
        <Text style={styles.translit}>{word.translit ?? ''}</Text>
        {word.familiar_tr ? (
          <View style={styles.pillWrap}>
            <Pill label={t('hint_tanidik', { w: word.familiar_tr })} tone="green" />
          </View>
        ) : null}
        <Text style={styles.meaning}>{word.meaning_tr ?? ''}</Text>
      </View>

      <View style={styles.actions}>
        <Button
          label={t('familiar_unsure')}
          variant="secondary"
          icon="help-circle-outline"
          disabled={busy}
          onPress={() => void answer(false)}
          style={styles.action}
        />
        <Button
          label={t('familiar_known')}
          icon="checkmark"
          disabled={busy}
          onPress={() => void answer(true)}
          style={styles.action}
        />
      </View>
    </View>
  );
}

const useStyles = makeStyles((colors) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.bg,
      paddingHorizontal: spacing.lg,
    },
    center: {
      alignItems: 'center',
      justifyContent: 'center',
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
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
    headerRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginBottom: 6,
    },
    headerTitle: {
      fontSize: 12,
      fontFamily: fonts.bold,
      letterSpacing: 1,
      textTransform: 'uppercase',
      color: colors.textMuted,
    },
    headerCount: {
      fontSize: 12,
      fontFamily: fonts.bold,
      color: colors.textMuted,
    },
    intro: {
      marginTop: spacing.lg,
      fontSize: 13,
      fontFamily: fonts.regular,
      lineHeight: 19,
      color: colors.textMuted,
      textAlign: 'center',
    },
    card: {
      flex: 1,
      marginTop: spacing.lg,
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
      padding: spacing.xl,
      gap: spacing.sm,
    },
    arabic: {
      fontSize: 48,
      color: colors.text,
    },
    translit: {
      fontFamily: fonts.italic,
      color: colors.textMuted,
      marginBottom: spacing.sm,
    },
    pillWrap: {
      alignSelf: 'center',
    },
    meaning: {
      marginTop: spacing.sm,
      fontSize: 20,
      fontFamily: fonts.display,
      color: colors.text,
      textAlign: 'center',
    },
    actions: {
      flexDirection: 'row',
      gap: spacing.md,
      marginTop: spacing.lg,
    },
    action: {
      flex: 1,
    },
    doneIcon: {
      width: 64,
      height: 64,
      borderRadius: 32,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.md,
    },
    doneTitle: {
      fontSize: 22,
      fontFamily: fonts.display,
      color: colors.text,
      textAlign: 'center',
    },
    doneBody: {
      marginTop: spacing.sm,
      fontSize: 14,
      fontFamily: fonts.regular,
      lineHeight: 20,
      color: colors.textMuted,
      textAlign: 'center',
      maxWidth: 320,
    },
    doneButton: {
      marginTop: spacing.xl,
      alignSelf: 'stretch',
    },
  }),
);
