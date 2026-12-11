/** "Bilemedim" denen kartın aynı oturumda kaç kart sonra yeniden geleceği. */
export const REQUEUE_GAP = 3;

/**
 * Kaçırılan kartı oturumda `index`'ten `REQUEUE_GAP` kart sonrasına yeniden
 * ekler; o kadar kart kalmadıysa sona ekler. Yeni bir dizi döndürür.
 */
export function requeueAfter<T>(list: readonly T[], index: number, item: T): T[] {
  const at = Math.min(index + 1 + REQUEUE_GAP, list.length);
  return [...list.slice(0, at), item, ...list.slice(at)];
}

/**
 * "Bu kelimeyi zaten biliyorum": kelimenin oturumdaki bütün geçişlerini
 * çıkarır. Önceki geçişler de silindiği için konum, silinenler kadar geri
 * kaydırılır; böylece sıradaki kart atlanmaz.
 */
export function removeLemma<T extends { lemma: { id: string } }>(
  list: readonly T[],
  index: number,
  lemmaId: string,
): { list: T[]; index: number } {
  const removedBefore = list.slice(0, index).filter((row) => row.lemma.id === lemmaId).length;
  return { list: list.filter((row) => row.lemma.id !== lemmaId), index: index - removedBefore };
}
