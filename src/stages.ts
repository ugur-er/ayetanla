/** Müfredat kademeleri: frekansa göre büyüyen kelime havuzları. */
export const STAGES = [100, 500, 1500, 3833];

/** Kademe etiketi için i18n anahtarı. */
export function stageLabelKey(stage: number): string {
  if (stage === 100) return 'settings_stage_100';
  if (stage === 500) return 'settings_stage_500';
  if (stage === 1500) return 'settings_stage_1500';
  return 'settings_stage_all';
}
