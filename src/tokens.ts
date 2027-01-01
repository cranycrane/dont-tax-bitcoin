import type { Coin } from './coins';
import { TOP } from './generated/top';
import type { Movement } from './holdings';

export type Token = {
  contract: string; symbol: string; name: string; decimals: number;
  /** id na CoinGecko, jen u známých tokenů */
  gecko?: string;
  /** false = kontrakt není v našem seznamu, může jít o podvrh */
  known: boolean; stable: boolean; rank: number;
  movements: Movement[]; balance?: bigint;
};

const STABLE = new Set(('USDT USDT0 USDC USDC.E USDBC DAI FDUSD USDD FRAX TUSD PYUSD CRVUSD EURS GUSD LUSD EURE DOLA MIM SUSD GHO EURT USDV EUSD '
  + 'HUSD FEI OUSD MUSD VEUR XCHF EUROE EURC USDE AGEUR BUSD EURCV EURQ EURR RLUSD USD1 USDG USDP USDQ USDR USDS MIMATIC').split(' '));

type Contracts = Partial<Record<Coin, Record<string, [symbol: string, name: string, gecko: string]>>>;
/** Seznam se načte až s prvním EVM účtem a vždy celý, takže ani hosting nepozná, co uživatel drží. */
let list: Promise<Contracts> | undefined;
const contracts = () => list ??= import('./generated/contracts.json').then(m => m.default as unknown as Contracts).catch(e => { list = undefined; throw e; });

export type RawToken = { contract: string; symbol?: string; name?: string; decimals: number; movements: Movement[]; balance?: bigint };

/** Název si neznámý token určuje sám, proto z něj necháme jen bezpečné znaky. */
const clean = (s: string | undefined, max: number) => (s ?? '').replace(/[^\p{L}\p{N} .$+-]/gu, '').trim().slice(0, max);

export function describe(raw: RawToken, known: Record<string, [string, string, string]>): Token {
  const keys = Object.keys(known);
  const rank = keys.indexOf(raw.contract);
  const entry = known[raw.contract];
  const symbol = entry?.[0] ?? (clean(raw.symbol, 12) || 'bez názvu');
  return {
    ...raw, symbol, name: entry?.[1] ?? clean(raw.name, 32), gecko: entry?.[2] || undefined, known: !!entry,
    stable: entry ? STABLE.has(symbol.toUpperCase()) : /USD|EUR/i.test(symbol), rank: rank < 0 ? keys.length : rank,
  };
}
export async function describeAll(coin: Coin, raw: RawToken[]): Promise<Token[]> {
  const known = (await contracts())[coin] ?? {};
  return raw.map(t => describe(t, known)).sort((a, b) => a.rank - b.rank);
}

export const tokenLogo = (gecko?: string) => gecko && TOP[gecko] ? `data:image/svg+xml,${encodeURIComponent(TOP[gecko])}` : undefined;
