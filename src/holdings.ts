/**
 * Kolik mincí je drženo déle než tři roky. Bez sítě, bez DOM.
 * § 4 odst. 1 písm. zk zákona č. 586/1992 Sb.: doba mezi nabytím a převodem musí přesáhnout 3 roky.
 * Částky jsou celá čísla v nejmenších jednotkách (satoshi, wei).
 */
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

/** Změna držení za všechny připojené účty dohromady, včetně poplatku. */
export type Movement = { txid: string; time: number; delta: bigint };
/** txid chybí u rozdílu, který historie nevysvětluje. */
export type Lot = { txid?: string; arrived: Day; acquired: Day; amount: bigint };
/** gap = skutečný zůstatek minus to, co vychází z historie. */
export type Holdings = { lots: Lot[]; gap: bigint };

const sum = (lots: Lot[]) => lots.reduce((a, l) => a + l.amount, 0n);

/** Odebere od nejstarších mincí. Co v seznamu chybí, ignoruje; projeví se to jako rozdíl proti zůstatku. */
function take(lots: Lot[], amount: bigint) {
  while (amount > 0n && lots.length) {
    const lot = lots[0]!;
    if (lot.amount > amount) { lot.amount -= amount; return; }
    amount -= lot.amount;
    lots.shift();
  }
}

/**
 * Přehraje historii. Odchozí platby ubírají vždy z nejstarších mincí (FIFO).
 * S balance na závěr srovná výsledek se skutečností, a to vždy v neprospěch uživatele:
 * přebytek bere jako dnes nabytý, chybějící částku odečte od nejstarších.
 */
export function buildHoldings(movements: Movement[], boughtOn: Record<string, Day>, today: Day, balance?: bigint): Holdings {
  const lots: Lot[] = [];
  // Při stejném čase bloku nejdřív příjmy, aby utrácení nešlo do minusu.
  const byTime = [...movements].sort((a, b) => a.time - b.time || (a.delta < b.delta ? 1 : a.delta > b.delta ? -1 : 0));
  for (const m of byTime) {
    if (m.delta < 0n) { take(lots, -m.delta); continue; }
    const arrived = toDay(m.time);
    const own = boughtOn[m.txid];
    // Nákup nemohl proběhnout až po příchodu do peněženky.
    const lot = { txid: m.txid, arrived, acquired: own && own <= arrived ? own : arrived, amount: m.delta };
    let at = lots.length;
    while (at > 0 && lots[at - 1]!.acquired > lot.acquired) at--;
    lots.splice(at, 0, lot);
  }
  const gap = balance === undefined ? 0n : balance - sum(lots);
  if (gap > 0n) lots.push({ arrived: today, acquired: today, amount: gap });
  else take(lots, -gap);
  return { lots, gap };
}

/** from = první mince měsíce, by = poslední. */
export type Group = { month: string; from: Day; by: Day; amount: bigint; lots: Lot[] };
export type Summary = { total: bigint; mature: bigint; matureLots: Lot[]; upcoming: Group[] };

/** Rozdělí mince na osvobozené a na ty, které dozrají později, po měsících. */
export function summarize(lots: Lot[], today: Day): Summary {
  const matureLots: Lot[] = [];
  const months = new Map<string, Lot[]>();
  for (const l of lots) {
    const day = maturesOn(l.acquired);
    if (day <= today) { matureLots.push(l); continue; }
    const month = months.get(day.slice(0, 7));
    if (month) month.push(l); else months.set(day.slice(0, 7), [l]);
  }
  const upcoming = [...months].sort(([a], [b]) => a.localeCompare(b))
    .map(([month, l]) => ({ month, from: maturesOn(l[0]!.acquired), by: maturesOn(l.at(-1)!.acquired), amount: sum(l), lots: l }));
  return { total: sum(lots), mature: sum(matureLots), matureLots, upcoming };
}
