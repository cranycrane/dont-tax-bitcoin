export type Rate = { czk: number; at: number };

/** Aktuální kurz z veřejného API CoinGecko bez klíče. Dotaz je pro všechny stejný. */
export async function loadRate(): Promise<Rate> {
  const res = await fetch('https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=czk&include_last_updated_at=true',
    { referrerPolicy: 'no-referrer', credentials: 'omit', signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`CoinGecko vrátil chybu ${res.status}`);
  const { bitcoin } = await res.json() as { bitcoin?: { czk?: unknown; last_updated_at?: unknown } };
  if (typeof bitcoin?.czk !== 'number' || !(bitcoin.czk > 0) || typeof bitcoin.last_updated_at !== 'number') throw new Error('CoinGecko vrátil neplatný kurz');
  return { czk: bitcoin.czk, at: bitcoin.last_updated_at };
}
