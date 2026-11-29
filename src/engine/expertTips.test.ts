import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EXPERT_TIPS_LIBRARY,
  getDailyExpertTip,
  getLocalDayNumber,
} from './expertTips';

test('getDailyExpertTip is deterministic within the same calendar date', () => {
  const morning = new Date(2026, 10, 29, 8, 0, 0);
  const night = new Date(2026, 10, 29, 23, 45, 0);

  const a = getDailyExpertTip(morning);
  const b = getDailyExpertTip(night);

  assert.equal(a.tip.id, b.tip.id);
  assert.equal(a.index, b.index);
  assert.equal(a.total, EXPERT_TIPS_LIBRARY.length);
});

test('getDailyExpertTip rotates to a different tip on consecutive calendar days and across year boundaries', () => {
  const day1 = new Date(2026, 10, 29, 10, 0, 0);
  const day2 = new Date(2026, 10, 30, 10, 0, 0);
  const newYearsEve = new Date(2026, 11, 31, 12, 0, 0);
  const newYearsDay = new Date(2027, 0, 1, 12, 0, 0);

  const r1 = getDailyExpertTip(day1);
  const r2 = getDailyExpertTip(day2);
  assert.notEqual(r1.tip.id, r2.tip.id);
  assert.equal((r1.index + 1) % r1.total, r2.index);

  assert.equal(getLocalDayNumber(newYearsDay) - getLocalDayNumber(newYearsEve), 1);
  const rEve = getDailyExpertTip(newYearsEve);
  const rDay = getDailyExpertTip(newYearsDay);
  assert.notEqual(rEve.tip.id, rDay.tip.id);
});

test('getDailyExpertTip supports positive and negative day offsets cleanly', () => {
  const base = new Date(2026, 10, 29, 12, 0, 0);
  const today = getDailyExpertTip(base, 0);
  const next = getDailyExpertTip(base, 1);
  const prev = getDailyExpertTip(base, -1);
  const fullCycle = getDailyExpertTip(base, EXPERT_TIPS_LIBRARY.length);

  assert.notEqual(today.tip.id, next.tip.id);
  assert.notEqual(today.tip.id, prev.tip.id);
  assert.equal(fullCycle.tip.id, today.tip.id);
});
