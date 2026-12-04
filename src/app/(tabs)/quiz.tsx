import React from 'react';
import { useAppSettings } from '../../context/settings';
import { QuizScreen } from '../../screens/QuizScreen';

export default function QuizRoute() {
  const { settings } = useAppSettings();
  return <QuizScreen settings={settings} />;
}
