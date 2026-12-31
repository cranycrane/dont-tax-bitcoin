/** Mince s modelem UTXO, které Trezor Connect 10 umí. Všechny mají 8 desetinných míst. */
export const COINS = {
  btc: { name: 'Bitcoin', gecko: 'bitcoin' },
  ltc: { name: 'Litecoin', gecko: 'litecoin' },
  doge: { name: 'Dogecoin', gecko: 'dogecoin' },
  bch: { name: 'Bitcoin Cash', gecko: 'bitcoin-cash' },
  zec: { name: 'Zcash', gecko: 'zcash' },
} as const;
export type Coin = keyof typeof COINS;
export const COIN_LIST = Object.keys(COINS) as Coin[];
