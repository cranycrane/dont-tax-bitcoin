/**
 * Kolik bitcoinu je drženo déle než tři roky. Bez sítě, bez DOM.
 * § 4 odst. 1 písm. zk zákona č. 586/1992 Sb.: doba mezi nabytím a převodem musí přesáhnout 3 roky.
 */
export const SATS = 100_000_000;
const YEARS = 3;

/** Den ve tvaru RRRR-MM-DD, časové pásmo Praha. */
export type Day = string;
const pragueDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Prague', year: 'numeric', month: '2-digit', day: '2-digit' });
export const toDay = (unixSeconds: number): Day => pragueDay.format(new Date(unixSeconds * 1000));

/** První den, kdy už od nabytí uplynuly VÍC než tři roky. */
export function maturesOn(acquired: Day): Day {
  const [y, m, d] = acquired.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y + YEARS, m - 1, d + 1)).toISOString().slice(0, 10);
}

/** Změna držení v sat za všechny připojené účty dohromady, včetně poplatku. */
export type Movement = { txid: string; time: number; delta: number };
export type Lot = { txid: string; arrived: Day; acquired: Day; sats: number };
export type Holdings = { lots: Lot[]; incomplete: boolean };

/** Přehraje historii. Odchozí platby ubírají vždy z nejstarších mincí (FIFO). */
export function buildHoldings(movements: Movement[], boughtOn: Record<string, Day> = {}): Holdings {
  const lots: Lot[] = [];
  let incomplete = false;
  // Při stejném čase bloku nejdřív příjmy, aby utrácení nešlo do minusu.
  for (const m of [...movements].sort((a, b) => a.time - b.time || b.delta - a.delta)) {
    const arrived = toDay(m.time);
    if (m.delta > 0) {
      const own = boughtOn[m.txid];
      // Nákup nemohl proběhnout až po příchodu do peněženky.
      lots.push({ txid: m.txid, arrived, acquired: own && own <= arrived ? own : arrived, sats: m.delta });
      lots.sort((a, b) => a.acquired.localeCompare(b.acquired) || a.arrived.localeCompare(b.arrived));
    } else {
      let left = -m.delta;
      for (const lot of lots) {
        const used = Math.min(left, lot.sats);
        lot.sats -= used;
        left -= used;
        if (!left) break;
      }
      if (left) incomplete = true;
    }
  }
  return { lots: lots.filter(l => l.sats > 0), incomplete };
}

/** from = první mince měsíce, by = poslední. */
export type Group = { month: string; from: Day; by: Day; sats: number; lots: Lot[] };
export type Summary = { total: number; mature: number; matureLots: Lot[]; upcoming: Group[] };

/** Rozdělí mince na osvobozené a na ty, které dozrají později, po měsících. */
export function summarize(lots: Lot[], today: Day): Summary {
  const sum = (l: Lot[]) => l.reduce((a, x) => a + x.sats, 0);
  const matureLots = lots.filter(l => maturesOn(l.acquired) <= today);
  const months = new Map<string, Lot[]>();
  for (const l of lots) {
    const day = maturesOn(l.acquired);
    if (day > today) months.set(day.slice(0, 7), [...months.get(day.slice(0, 7)) ?? [], l]);
  }
  const upcoming = [...months].sort(([a], [b]) => a.localeCompare(b))
    .map(([month, l]) => ({ month, from: maturesOn(l[0]!.acquired), by: maturesOn(l.at(-1)!.acquired), sats: sum(l), lots: l }));
  return { total: sum(lots), mature: sum(matureLots), matureLots, upcoming };
}
