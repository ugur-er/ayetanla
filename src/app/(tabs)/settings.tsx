import React from 'react';
import { useAppSettings } from '../../context/settings';
import { SettingsScreen } from '../../screens/SettingsScreen';

export default function SettingsRoute() {
  const { settings, updateSettings } = useAppSettings();
  return <SettingsScreen settings={settings} updateSettings={updateSettings} />;
}
