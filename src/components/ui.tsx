import React from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { arabic, fonts, makeStyles, radius, spacing, useColors } from '../theme';
import { useArabicFont } from '../arabic-script';

/** Arapça metni LTR cümle içinde bidi kaymasından korur (RLI ... PDI). */
export function isolateRtl(text: string): string {
  return `\u2067${text}\u2069`;
}

export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const styles = useStyles();
  return <View style={[styles.card, style]}>{children}</View>;
}

export function SectionTitle({ children }: { children: React.ReactNode }) {
  const styles = useStyles();
  return <Text style={styles.sectionTitle}>{children}</Text>;
}

export function Pill({ label, tone = 'neutral' }: { label: string; tone?: 'neutral' | 'green' | 'gold' }) {
  const styles = useStyles();
  const colors = useColors();
  const bg = tone === 'green' ? colors.primarySoft : tone === 'gold' ? colors.accentSoft : colors.surfaceAlt;
  const fg = tone === 'green' ? colors.primary : tone === 'gold' ? colors.line : colors.textMuted;
  return (
    <View style={[styles.pill, { backgroundColor: bg }]}>
      <Text style={[styles.pillText, { color: fg }]}>{label}</Text>
    </View>
  );
}

export function Button({
  label,
  onPress,
  disabled,
  variant = 'primary',
  icon,
  style,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  variant?: 'primary' | 'secondary' | 'ghost';
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  style?: StyleProp<ViewStyle>;
}) {
  const styles = useStyles();
  const colors = useColors();
  const bg = variant === 'primary' ? colors.primary : variant === 'secondary' ? colors.accentSoft : 'transparent';
  const fg = variant === 'primary' ? colors.onPrimary : variant === 'secondary' ? colors.line : colors.primary;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg, opacity: disabled ? 0.45 : pressed ? 0.85 : 1 },
        variant === 'ghost' && styles.ghostButton,
        style,
      ]}
    >
      {icon ? <Ionicons name={icon} size={18} color={fg} style={{ marginRight: 8 }} /> : null}
      <Text style={[styles.buttonText, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

export function ProgressBar({ value, style }: { value: number; style?: StyleProp<ViewStyle> }) {
  const styles = useStyles();
  const clamped = Math.max(0, Math.min(1, value));
  return (
    <View style={[styles.progressTrack, style]}>
      <View style={[styles.progressFill, { width: `${clamped * 100}%` }]} />
    </View>
  );
}

export function ArabicText({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) {
  const styles = useStyles();
  const font = useArabicFont();
  return <Text style={[styles.arabic, style, font]}>{children}</Text>;
}

export function Loading({ label }: { label?: string }) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <View style={styles.loading}>
      <ActivityIndicator color={colors.primary} />
      {label ? <Text style={styles.loadingText}>{label}</Text> : null}
    </View>
  );
}

export function EmptyState({ title, body, icon = 'leaf-outline' }: { title: string; body?: string; icon?: React.ComponentProps<typeof Ionicons>['name'] }) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}>
        <Ionicons name={icon} size={26} color={colors.primary} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      {body ? <Text style={styles.emptyBody}>{body}</Text> : null}
    </View>
  );
}

/** Web ve yerel platformlarda tutarlı çalışan onay penceresi (`Alert.alert` web'de etkisizdir). */
export function ConfirmModal({
  visible,
  title,
  body,
  cancelLabel,
  confirmLabel,
  destructive = false,
  onCancel,
  onConfirm,
}: {
  visible: boolean;
  title: string;
  body?: string;
  cancelLabel: string;
  confirmLabel: string;
  destructive?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const styles = useStyles();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable style={styles.confirmBackdrop} onPress={onCancel}>
        <Pressable style={styles.confirmCard} onPress={(e) => e.stopPropagation()}>
          <Text style={styles.confirmTitle}>{title}</Text>
          {body ? <Text style={styles.confirmBody}>{body}</Text> : null}
          <View style={styles.confirmActions}>
            <Pressable
              onPress={onCancel}
              style={({ pressed }) => [styles.confirmBtn, styles.confirmCancel, pressed && { opacity: 0.8 }]}
            >
              <Text style={styles.confirmCancelText}>{cancelLabel}</Text>
            </Pressable>
            <Pressable
              onPress={onConfirm}
              style={({ pressed }) => [
                styles.confirmBtn,
                destructive ? styles.confirmDanger : styles.confirmPrimary,
                pressed && { opacity: 0.85 },
              ]}
            >
              <Text style={styles.confirmActionText}>{confirmLabel}</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const useStyles = makeStyles((colors) =>
  StyleSheet.create({
    card: {
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.border,
      padding: spacing.lg,
    },
    sectionTitle: {
      fontSize: 12,
      fontFamily: fonts.bold,
      letterSpacing: 1.2,
      textTransform: 'uppercase',
      color: colors.textMuted,
      marginBottom: spacing.sm,
      marginTop: spacing.xl,
    },
    pill: {
      borderRadius: radius.pill,
      paddingHorizontal: 10,
      paddingVertical: 4,
      alignSelf: 'flex-start',
    },
    pillText: {
      fontSize: 12,
      fontFamily: fonts.semibold,
    },
    button: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.md,
      paddingVertical: 14,
      paddingHorizontal: spacing.lg,
      minHeight: 50,
    },
    ghostButton: {
      borderWidth: 1,
      borderColor: colors.border,
    },
    buttonText: {
      fontSize: 15,
      fontFamily: fonts.bold,
    },
    progressTrack: {
      height: 6,
      borderRadius: radius.pill,
      backgroundColor: colors.border,
      overflow: 'hidden',
    },
    progressFill: {
      height: '100%',
      borderRadius: radius.pill,
      backgroundColor: colors.primary,
    },
    arabic: {
      fontSize: arabic.fontSize,
      lineHeight: arabic.lineHeight,
      color: colors.text,
      textAlign: 'right',
      writingDirection: 'rtl',
    },
    loading: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: spacing.xl,
    },
    loadingText: {
      marginTop: spacing.md,
      color: colors.textMuted,
      fontSize: 14,
      fontFamily: fonts.regular,
    },
    empty: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: spacing.xxl,
      paddingHorizontal: spacing.lg,
    },
    emptyIcon: {
      width: 52,
      height: 52,
      borderRadius: 26,
      backgroundColor: colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.md,
    },
    emptyTitle: {
      fontSize: 17,
      fontFamily: fonts.bold,
      color: colors.text,
      textAlign: 'center',
    },
    emptyBody: {
      marginTop: spacing.sm,
      fontSize: 14,
      fontFamily: fonts.regular,
      lineHeight: 20,
      color: colors.textMuted,
      textAlign: 'center',
    },
    confirmBackdrop: {
      flex: 1,
      backgroundColor: colors.overlay,
      alignItems: 'center',
      justifyContent: 'center',
      padding: spacing.xl,
    },
    confirmCard: {
      width: '100%',
      maxWidth: 360,
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.border,
      padding: spacing.lg,
    },
    confirmTitle: {
      fontSize: 17,
      fontFamily: fonts.bold,
      color: colors.text,
    },
    confirmBody: {
      marginTop: spacing.sm,
      fontSize: 14,
      fontFamily: fonts.regular,
      lineHeight: 20,
      color: colors.textMuted,
    },
    confirmActions: {
      marginTop: spacing.lg,
      flexDirection: 'row',
      justifyContent: 'flex-end',
      gap: spacing.sm,
    },
    confirmBtn: {
      paddingVertical: 10,
      paddingHorizontal: spacing.md,
      borderRadius: radius.md,
      minWidth: 88,
      alignItems: 'center',
    },
    confirmCancel: {
      backgroundColor: colors.surfaceAlt,
      borderWidth: 1,
      borderColor: colors.border,
    },
    confirmCancelText: {
      fontSize: 13,
      fontFamily: fonts.bold,
      color: colors.textMuted,
    },
    confirmPrimary: {
      backgroundColor: colors.primary,
    },
    confirmDanger: {
      backgroundColor: colors.danger,
    },
    confirmActionText: {
      fontSize: 13,
      fontFamily: fonts.bold,
      color: colors.onPrimary,
    },
  }),
);
