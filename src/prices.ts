import { COIN_LIST, COINS } from './coins';
import { TOP } from './generated/top';

/** id na CoinGecko -> cena v Kč */
export type Rates = Record<string, number>;

/**
 * Aktuální kurzy z veřejného API CoinGecko bez klíče.
 * Ptáme se vždy na stejný seznam mincí a nejznámějších tokenů, aby dotaz neprozradil, co uživatel drží.
 */
export async function loadRates(): Promise<Rates> {
  const ids = [...new Set([...COIN_LIST.map(c => COINS[c].gecko), ...Object.keys(TOP)])].sort().join(',');
  const res = await fetch(`https://api.coingecko.com/api/v3/simple/price?ids=${ids}&vs_currencies=czk`,
    { referrerPolicy: 'no-referrer', credentials: 'omit', signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`CoinGecko vrátil chybu ${res.status}`);
  const data = await res.json() as Record<string, { czk?: unknown } | undefined>;
  return Object.fromEntries(Object.entries(data).flatMap(([id, v]) => typeof v?.czk === 'number' && v.czk > 0 ? [[id, v.czk]] : []));
}
