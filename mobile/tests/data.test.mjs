import assert from 'node:assert/strict';
import { afterEach, describe, it, mock } from 'node:test';
import {
  BUYER_FEE,
  CATEGORIES,
  COMMISSION,
  STATUS,
  ago,
  cat,
  clock,
  compact,
  initials,
  money,
  pkgLabel,
} from '../src/lib/data.ts';

describe('marketplace data', () => {
  it('has eight categories with unique ids and gradient colours', () => {
    assert.equal(CATEGORIES.length, 8);
    assert.equal(new Set(CATEGORIES.map((c) => c.id)).size, 8);
    for (const c of CATEGORIES) {
      assert.match(c.from, /^#[0-9A-F]{6}$/i);
      assert.match(c.to, /^#[0-9A-F]{6}$/i);
    }
  });

  it('looks up a category, falling back to the first', () => {
    assert.equal(cat('tutoring').name, 'Tutoring');
    assert.equal(cat('nope').id, 'design');
  });

  it('labels every order status', () => {
    for (const s of [
      'awaiting_payment',
      'in_progress',
      'delivered',
      'completed',
      'cancelled',
      'disputed',
      'refunded',
    ]) {
      assert.ok(STATUS[s]?.label, `missing ${s}`);
    }
    assert.equal(STATUS.disputed.tone, 'orange', 'a dispute needs a decision; red is only for errors');
    for (const s of Object.values(STATUS)) assert.notEqual(s.tone, 'red');
  });

  it('matches the server fees (5% buyer fee, 10% commission)', () => {
    assert.equal(BUYER_FEE, 0.05);
    assert.equal(COMMISSION, 0.1);
  });
});

describe('formatters', () => {
  afterEach(() => mock.timers.reset());

  it('formats money and compact amounts', () => {
    assert.equal(money(15000), 'J$15,000');
    assert.equal(money('x'), 'J$0');
    assert.equal(compact(950), 'J$950');
    assert.equal(compact(12_500), 'J$12.5k');
    assert.equal(compact(1_234_000), 'J$1,234k');
  });

  it('builds initials and package labels', () => {
    assert.equal(initials('Maya Johnson'), 'MJ');
    assert.equal(initials('kerry-ann  wright'), 'KW');
    assert.equal(pkgLabel('premium'), 'Premium');
  });

  it('shows relative times, switching to a date after a week', () => {
    const now = Date.UTC(2026, 11, 20, 12);
    mock.timers.enable({ apis: ['Date'], now });
    const iso = (ms) => new Date(now - ms).toISOString();
    assert.equal(ago(iso(10_000)), 'just now');
    assert.equal(ago(iso(90 * 60_000)), '1 h ago');
    assert.equal(ago(iso(6 * 86_400_000)), '6 d ago');
    assert.equal(ago('2026-11-02T12:00:00'), 'Nov 2');
    assert.match(clock('2026-11-02T15:05:00'), /^3:05\sPM$/);
  });
});
