import { test } from 'node:test';
import assert from 'node:assert/strict';
import { removeLemma, requeueAfter } from '../src/review-queue.ts';

test('requeueAfter puts a missed card back three cards later', () => {
  assert.deepEqual(requeueAfter(['a', 'b', 'c', 'd', 'e', 'f'], 1, 'b2'), ['a', 'b', 'c', 'd', 'e', 'b2', 'f']);
});

test('requeueAfter appends at the end when fewer cards remain', () => {
  assert.deepEqual(requeueAfter(['a', 'b', 'c'], 1, 'b2'), ['a', 'b', 'c', 'b2']);
  assert.deepEqual(requeueAfter(['a'], 0, 'a2'), ['a', 'a2']);
});

test('requeueAfter does not change the original list', () => {
  const list = ['a', 'b'];
  requeueAfter(list, 0, 'a2');
  assert.deepEqual(list, ['a', 'b']);
});

const card = (id, pass = 0) => ({ lemma: { id }, pass });

test('removeLemma keeps the next card in place when an earlier pass is removed too', () => {
  const list = [card('A'), card('B'), card('C'), card('D'), card('A', 1), card('E')];
  const result = removeLemma(list, 4, 'A');
  assert.deepEqual(result.list.map((c) => c.lemma.id), ['B', 'C', 'D', 'E']);
  assert.equal(result.list[result.index].lemma.id, 'E');
});

test('removeLemma on a first pass keeps the index pointing at the following card', () => {
  const result = removeLemma([card('A'), card('B'), card('C')], 1, 'B');
  assert.equal(result.index, 1);
  assert.equal(result.list[result.index].lemma.id, 'C');
});
