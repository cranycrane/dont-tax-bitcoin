import { COIN_LIST, COINS, type Coin } from './coins';

export type Rates = Partial<Record<Coin, number>>;

/**
 * Aktuální kurzy z veřejného API CoinGecko bez klíče.
 * Ptáme se vždy na všechny mince najednou, aby dotaz neprozradil, které uživatel drží.
 */
export async function loadRates(): Promise<Rates> {
  const ids = [...new Set(COIN_LIST.map(c => COINS[c].gecko))].join(',');
  const res = await fetch(`https://api.coingecko.com/api/v3/simple/price?ids=${ids}&vs_currencies=czk`,
    { referrerPolicy: 'no-referrer', credentials: 'omit', signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`CoinGecko vrátil chybu ${res.status}`);
  const data = await res.json() as Record<string, { czk?: unknown } | undefined>;
  return Object.fromEntries(COIN_LIST.flatMap(c => {
    const czk = data[COINS[c].gecko]?.czk;
    return typeof czk === 'number' && czk > 0 ? [[c, czk]] : [];
  }));
}
