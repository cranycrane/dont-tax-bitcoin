import type { Coin } from './coins';
import type { Movement } from './holdings';
/** Smyšlené mince. Stáří je dané ve dnech zpět, aby ukázka vypadala vždy podobně. */
const DATA: Partial<Record<Coin, [days: number, amount: number][]>> = {
  btc: [[1900, 0.12], [1420, 0.05], [1130, 0.03], [1075, 0.02], [1010, 0.015], [860, 0.04], [610, 0.025], [320, 0.06], [200, -0.08]],
  ltc: [[1500, 6], [1040, 4], [700, 5], [150, -2]],
};
export const demo = (now: number): [Coin, Movement[]][] => (Object.entries(DATA) as [Coin, [number, number][]][]).map(([coin, list]) =>
  [coin, list.map(([days, amount], i) => ({ txid: `ukazka-${coin}-${i}`, time: now - days * 86_400, delta: Math.round(amount * 1e8) }))]);
