import { describe, expect, it } from 'vitest';
import { buildExtinguishOrder, computeLitCandles } from './candleState';

describe('candleState', () => {
  it('builds a complete permutation for extinguish order', () => {
    const order = buildExtinguishOrder(5);
    expect(order).toHaveLength(5);
    expect([...order].sort()).toEqual([0, 1, 2, 3, 4]);
  });

  it('progressively extinguishes candles and keeps them out', () => {
    const order = buildExtinguishOrder(5);
    let lit = Array(5).fill(true);

    const step1 = computeLitCandles(lit, 0.25, order);
    expect(step1.newlyExtinguished).toBe(1);
    expect(step1.nextLit.filter(Boolean)).toHaveLength(4);
    lit = step1.nextLit;

    // Progress dipping back slightly does not relight candles
    const stepDip = computeLitCandles(lit, 0.1, order);
    expect(stepDip.nextLit.filter(Boolean)).toHaveLength(4);

    const stepFinal = computeLitCandles(lit, 1, order);
    expect(stepFinal.nextLit.every((v) => !v)).toBe(true);
    expect(stepFinal.newlyExtinguished).toBe(4);
  });
});
