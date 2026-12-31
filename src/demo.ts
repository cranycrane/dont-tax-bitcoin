import type { Movement } from './holdings';
/** Smyšlené mince. Stáří je dané ve dnech zpět, aby ukázka vypadala vždy podobně. */
export const demo = (now: number): Movement[] => [
  [1900, 0.12], [1420, 0.05], [1130, 0.03], [1075, 0.02], [1010, 0.015], [860, 0.04], [610, 0.025], [320, 0.06], [200, -0.08],
].map(([days, btc], i) => ({ txid: `ukazka-${i}`, time: now - days! * 86_400, delta: Math.round(btc! * 1e8) }));
