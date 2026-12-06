/**
 * Returns a natural alternating extinguish order for N candles so they
 * go out organically rather than strictly clockwise.
 */
export function buildExtinguishOrder(count: number): number[] {
  const safeCount = Math.max(1, Math.floor(count));
  const order: number[] = [];
  for (let i = 0; i < safeCount; i += 2) order.push(i);
  for (let i = 1; i < safeCount; i += 2) order.push(i);
  return order;
}

/**
 * Computes which candles remain lit given a normalized blow progress [0..1].
 * Once a candle is extinguished, it stays out until explicitly relit.
 */
export function computeLitCandles(
  previousLit: boolean[],
  blowProgress: number,
  extinguishOrder: number[]
): { nextLit: boolean[]; newlyExtinguished: number } {
  const count = previousLit.length;
  const clamped = Math.max(0, Math.min(1, blowProgress));
  const targetOutCount = Math.floor(clamped * count + 1e-6);

  const nextLit = [...previousLit];
  let newlyExtinguished = 0;

  for (let rank = 0; rank < Math.min(targetOutCount, extinguishOrder.length); rank++) {
    const candleIdx = extinguishOrder[rank];
    if (nextLit[candleIdx]) {
      nextLit[candleIdx] = false;
      newlyExtinguished++;
    }
  }

  return { nextLit, newlyExtinguished };
}
