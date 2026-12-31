import bch from 'cryptocurrency-icons/svg/color/bch.svg?url';
import btc from 'cryptocurrency-icons/svg/color/btc.svg?url';
import doge from 'cryptocurrency-icons/svg/color/doge.svg?url';
import ltc from 'cryptocurrency-icons/svg/color/ltc.svg?url';
import zec from 'cryptocurrency-icons/svg/color/zec.svg?url';

/** Mince s modelem UTXO, které Trezor Connect 10 umí. Všechny mají 8 desetinných míst. */
export const COINS = {
  btc: { name: 'Bitcoin', gecko: 'bitcoin', logo: btc },
  ltc: { name: 'Litecoin', gecko: 'litecoin', logo: ltc },
  doge: { name: 'Dogecoin', gecko: 'dogecoin', logo: doge },
  bch: { name: 'Bitcoin Cash', gecko: 'bitcoin-cash', logo: bch },
  zec: { name: 'Zcash', gecko: 'zcash', logo: zec },
} as const;
export type Coin = keyof typeof COINS;
export const COIN_LIST = Object.keys(COINS) as Coin[];
