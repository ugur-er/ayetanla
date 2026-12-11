import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dayStepHref, dayStepsFor, nextDayStep, resolveLang } from '../src/day-flow.ts';

const quest = (over) => ({
  reviewTarget: 5,
  reviewDone: 5,
  newTarget: 10,
  newDone: 0,
  bonusDone: false,
  ...over,
});

test('dayStepsFor lists review, new and bonus with their state', () => {
  assert.deepEqual(dayStepsFor(quest()), [
    { step: 'review', done: true },
    { step: 'new', done: false },
    { step: 'bonus', done: false },
  ]);
});

test('dayStepsFor drops steps whose target is zero (nothing to study)', () => {
  assert.deepEqual(dayStepsFor(quest({ reviewTarget: 0, reviewDone: 0, newTarget: 0 })), [
    { step: 'bonus', done: false },
  ]);
});

test('nextDayStep opens the review session while review or new words remain', () => {
  assert.equal(nextDayStep(quest()), 'review');
  assert.equal(nextDayStep(quest({ reviewDone: 2, newDone: 10 })), 'review');
});

test('nextDayStep moves on to the bonus round once review and new are done (reopened mid-day)', () => {
  assert.equal(nextDayStep(quest({ newDone: 10 })), 'bonus');
});

test('nextDayStep goes straight to the bonus round when there is nothing to study', () => {
  assert.equal(nextDayStep(quest({ reviewTarget: 0, reviewDone: 0, newTarget: 0 })), 'bonus');
});

test('nextDayStep reports done when every step is complete', () => {
  assert.equal(nextDayStep(quest({ newDone: 10, bonusDone: true })), 'done');
});

test('dayStepHref maps each next step to its route', () => {
  assert.equal(dayStepHref('review', 'context'), '/review?flow=1');
  assert.equal(dayStepHref('bonus', 'context'), '/context?quest=1&flow=1');
  assert.equal(dayStepHref('bonus', 'functions'), '/functions?quest=1&flow=1');
  assert.equal(dayStepHref('bonus', 'roots'), '/roots?quest=1&flow=1');
  assert.equal(dayStepHref('done', 'context'), '/day-done');
});

test('resolveLang keeps Turkish for an existing user without a stored language', () => {
  assert.equal(resolveLang(undefined, false, 'en-US'), 'tr');
});

test('resolveLang follows the device language on a fresh install', () => {
  assert.equal(resolveLang(undefined, true, 'en-US'), 'en');
  assert.equal(resolveLang(undefined, true, 'tr-TR'), 'tr');
  assert.equal(resolveLang(undefined, true, undefined), 'tr');
});

test('resolveLang always honours a stored choice', () => {
  assert.equal(resolveLang('en', false, 'tr-TR'), 'en');
  assert.equal(resolveLang('tr', true, 'en-US'), 'tr');
});
