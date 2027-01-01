import avax from 'cryptocurrency-icons/svg/color/avax.svg?url';
import bch from 'cryptocurrency-icons/svg/color/bch.svg?url';
import bnb from 'cryptocurrency-icons/svg/color/bnb.svg?url';
import btc from 'cryptocurrency-icons/svg/color/btc.svg?url';
import doge from 'cryptocurrency-icons/svg/color/doge.svg?url';
import etc from 'cryptocurrency-icons/svg/color/etc.svg?url';
import eth from 'cryptocurrency-icons/svg/color/eth.svg?url';
import ltc from 'cryptocurrency-icons/svg/color/ltc.svg?url';
import zec from 'cryptocurrency-icons/svg/color/zec.svg?url';
import arb from './logos/arbitrum-one.svg?url';
import base from './logos/base.svg?url';
import op from './logos/optimism.svg?url';
import pol from './logos/polygon.svg?url';

type Info = { name: string; unit: string; gecko: string; logo: string; evm: boolean };
const utxo = (name: string, unit: string, gecko: string, logo: string): Info => ({ name, unit, gecko, logo, evm: false });
const evm = (name: string, unit: string, gecko: string, logo: string): Info => ({ name, unit, gecko, logo, evm: true });

/** Klíč je označení sítě v Trezor Connect. U EVM sítí sledujeme jen jejich hlavní minci, ne tokeny. */
export const COINS = {
  btc: utxo('Bitcoin', 'BTC', 'bitcoin', btc),
  eth: evm('Ethereum', 'ETH', 'ethereum', eth),
  ltc: utxo('Litecoin', 'LTC', 'litecoin', ltc),
  doge: utxo('Dogecoin', 'DOGE', 'dogecoin', doge),
  bch: utxo('Bitcoin Cash', 'BCH', 'bitcoin-cash', bch),
  zec: utxo('Zcash', 'ZEC', 'zcash', zec),
  arb: evm('Arbitrum', 'ETH', 'ethereum', arb),
  base: evm('Base', 'ETH', 'ethereum', base),
  op: evm('Optimism', 'ETH', 'ethereum', op),
  pol: evm('Polygon', 'POL', 'polygon-ecosystem-token', pol),
  bsc: evm('BNB Smart Chain', 'BNB', 'binancecoin', bnb),
  avax: evm('Avalanche', 'AVAX', 'avalanche-2', avax),
  etc: evm('Ethereum Classic', 'ETC', 'ethereum-classic', etc),
} satisfies Record<string, Info>;
export type Coin = keyof typeof COINS;
export const COIN_LIST = Object.keys(COINS) as Coin[];
/** Na úvodu jsou vidět hned, ostatní až po rozbalení. */
export const MAIN_COINS: Coin[] = ['btc', 'eth', 'ltc', 'doge'];

export const decimals = (c: Coin) => COINS[c].evm ? 18 : 8;
/** Desetinné číslo jen pro přepočet na koruny a grafiku, ne pro součty. */
export const toNumber = (amount: bigint, places: number) => Number(amount) / 10 ** places;

/** Zaokrouhluje vždy dolů, aby aplikace neukázala víc, než uživatel má. */
export function format(amount: bigint, places: number): string {
  const shown = places > 8 ? 6 : places;
  const units = amount / 10n ** BigInt(places - shown);
  if (units === 0n && amount > 0n) return `< 0,${'1'.padStart(shown, '0')}`;
  const text = units.toString().padStart(shown + 1, '0');
  const cut = text.length - shown;
  const fraction = text.slice(cut).replace(/0+$/, '');
  return BigInt(text.slice(0, cut)).toLocaleString('cs-CZ') + (fraction && `,${fraction}`);
}
