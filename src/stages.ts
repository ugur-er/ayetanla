/** Müfredat kademeleri: frekansa göre büyüyen kelime havuzları. */
export const STAGES = [100, 500, 1500, 3833];

/** Kademe etiketi için i18n anahtarı. */
export function stageLabelKey(stage: number): string {
  if (stage === 100) return 'settings_stage_100';
  if (stage === 500) return 'settings_stage_500';
  if (stage === 1500) return 'settings_stage_1500';
  return 'settings_stage_all';
}

/** Verilen kademeden sonraki durak (yoksa null). */
export function nextStage(stage: number): number | null {
  const index = STAGES.indexOf(stage);
  if (index < 0) return STAGES.find((value) => value > stage) ?? null;
  return STAGES[index + 1] ?? null;
}
