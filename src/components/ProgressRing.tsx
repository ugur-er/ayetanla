import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { fonts, makeStyles, useColors } from '../theme';

/** Günün ilerleme halkası: ortada "1/3" ve altında kısa etiket. */
export function ProgressRing({
  done,
  total,
  label,
  size = 168,
  stroke = 14,
}: {
  done: number;
  total: number;
  label: string;
  size?: number;
  stroke?: number;
}) {
  const styles = useStyles();
  const colors = useColors();
  const r = (size - stroke) / 2;
  const circumference = 2 * Math.PI * r;
  const ratio = total > 0 ? Math.min(1, done / total) : 0;
  return (
    <View style={{ width: size, height: size }} accessibilityLabel={`${done}/${total} ${label}`}>
      <Svg width={size} height={size}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.border} strokeWidth={stroke} fill="none" />
        {ratio > 0 ? (
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={colors.primary}
            strokeWidth={stroke}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={circumference * (1 - ratio)}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        ) : null}
      </Svg>
      <View style={styles.center}>
        <Text style={styles.value}>
          {done}/{total}
        </Text>
        <Text style={styles.label}>{label}</Text>
      </View>
    </View>
  );
}

const useStyles = makeStyles((colors) =>
  StyleSheet.create({
    center: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      alignItems: 'center',
      justifyContent: 'center',
    },
    value: {
      fontSize: 38,
      fontFamily: fonts.heavy,
      color: colors.text,
    },
    label: {
      fontSize: 13,
      fontFamily: fonts.medium,
      color: colors.textMuted,
    },
  }),
);
