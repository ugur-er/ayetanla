import { useCallback } from 'react';
import { useRouter, type Href } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useAppSettings } from '../context/settings';
import { getDailyQuest } from '../db';
import { dayStepHref, nextDayStep } from '../day-flow';

/**
 * Günün akışında bir adım bitince sıradakine geçer (tekrar → âyet turu →
 * Gün tamam). `before` verilirse (ör. turun bitişini kaydeden yazma) önce
 * o beklenir; yoksa görev eski durumu okuyup aynı adımı yeniden açardı.
 */
export function useContinueDay(): (before?: Promise<unknown> | null) => Promise<void> {
  const db = useSQLiteContext();
  const router = useRouter();
  const { settings } = useAppSettings();
  return useCallback(
    async (before?: Promise<unknown> | null) => {
      if (before) await before;
      const quest = await getDailyQuest(db, settings);
      const href = dayStepHref(nextDayStep(quest), quest.bonus);
      const sep = href.includes('?') ? '&' : '?';
      router.replace(`${href}${sep}nonce=${Date.now()}` as Href);
    },
    [db, router, settings],
  );
}
