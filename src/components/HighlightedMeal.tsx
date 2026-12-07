import React from 'react';
import { StyleSheet, Text, type StyleProp, type TextStyle } from 'react-native';
import type { MealSpan } from '../meal-highlight';
import { fonts, makeStyles } from '../theme';

/** Meal metni; öğrenilen kelimenin karşılığı (varsa) kalın gösterilir. */
export function HighlightedMeal({
  meal,
  span,
  style,
}: {
  meal: string;
  span: MealSpan | null;
  style?: StyleProp<TextStyle>;
}) {
  const styles = useStyles();
  if (!span) return <Text style={style}>{meal}</Text>;
  return (
    <Text style={style}>
      {meal.slice(0, span.start)}
      <Text style={styles.strong}>{meal.slice(span.start, span.end)}</Text>
      {meal.slice(span.end)}
    </Text>
  );
}

const useStyles = makeStyles((colors) =>
  StyleSheet.create({
    strong: {
      fontFamily: fonts.bold,
      color: colors.text,
    },
  }),
);
