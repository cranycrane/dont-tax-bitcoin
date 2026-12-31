import type { AccountInfo } from '@trezor/connect-web';
import type { Coin } from './coins';
import type { Movement } from './holdings';

type AccountTx = NonNullable<AccountInfo['history']['transactions']>[number];
export type RawAccount = { path: string; balance: string; transactions: AccountTx[] };

let connect: Promise<typeof import('@trezor/connect-web')['default']> | undefined;
/** Knihovna se načte až po kliknutí; do té doby stránka s Trezorem nijak nekomunikuje. */
const getConnect = (first: Coin) => connect ??= import('@trezor/connect-web').then(async ({ default: c }) => {
  await c.init({
    manifest: {
      appName: 'Můžu to utratit?',
      appUrl: import.meta.env.VITE_APP_URL ?? location.origin,
      email: import.meta.env.VITE_CONTACT_EMAIL ?? 'doplnte@example.com',
    },
    coreMode: 'auto',
    // Jen čtení, a jen první vybrané mince. U dalších se Suite zeptá, až si je uživatel přidá.
    requestedPermissions: [{ permission: 'read_xpub', coin: first }, { permission: 'read_account_info', coin: first }],
  });
  return c;
}).catch(e => { connect = undefined; throw e; });

const unwrap = <T>(r: { success: true; payload: T } | { success: false; error: { message?: string; code?: string } }): T => {
  if (r.success) return r.payload;
  throw new Error(r.error?.message || r.error?.code || 'Trezor nevrátil odpověď');
};

/** Od verze 10 účet vybírá uživatel přímo v Trezor Suite. */
export async function pickAccounts(coin: Coin): Promise<{ path: string }[]> {
  const c = await getConnect(coin);
  return unwrap(await c.selectAccount({ coin, selectionType: 'multi', addressSelection: 'fullAccount', requireOnDeviceVerification: false }));
}

const PAGE = 100;
export async function loadAccount(coin: Coin, path: string, onProgress: (done: number, total: number) => void): Promise<RawAccount> {
  const c = await getConnect(coin);
  const seen = new Map<string, AccountTx>();
  let balance = '0';
  for (let page = 1, pages = 1; page <= pages; page++) {
    // Posíláme cestu, ne xpub: Suite si tak sama odvodí správný typ adres.
    const info = unwrap(await c.getAccountInfo({ coin, path, details: 'txs', page, pageSize: PAGE, suppressBackupWarning: true }));
    balance = info.balance;
    for (const tx of info.history.transactions ?? []) seen.set(tx.txid, tx);
    pages = info.page?.total ?? 1;
    onProgress(seen.size, info.history.total);
  }
  return { path, balance, transactions: [...seen.values()] };
}

const int = (v: string | undefined) => {
  const n = Number(v ?? 0);
  if (!Number.isSafeInteger(n)) throw new Error(`Neočekávaná částka: ${v}`);
  return n;
};

/**
 * Změna zůstatku jednoho účtu. Přednostně z vlastních vstupů a výstupů: platí i tam, kde pole amount
 * klame, třeba když Zcash odejde na stíněnou adresu a transakce nemá žádný veřejný výstup.
 */
function deltaOf(tx: AccountTx): number {
  const { vin = [], vout = [] } = tx.details ?? {};
  if ([...vin, ...vout].some(v => v.isAccountOwned)) {
    const own = (list: typeof vin) => list.reduce((sum, v) => sum + (v.isAccountOwned ? int(v.value) : 0), 0);
    return own(vout) - own(vin);
  }
  switch (tx.type) {
    case 'recv': return int(tx.amount);
    case 'sent': return -(int(tx.amount) + int(tx.fee));
    case 'self': return -int(tx.fee);
    case 'joint': return int(tx.amount); // už se znaménkem
    case 'failed': return 0;
    default: throw new Error(`Neznámý typ transakce „${tx.type}“ (${tx.txid})`);
  }
}

/** Spojí účty podle txid, takže přesun mezi nimi stojí jen poplatek a stáří mincí nemění. */
export function mergeAccounts(accounts: RawAccount[], now: number): Movement[] {
  const byTx = new Map<string, Movement>();
  for (const acc of accounts) for (const tx of acc.transactions) {
    const m = byTx.get(tx.txid) ?? { txid: tx.txid, time: tx.blockTime || now, delta: 0 };
    m.delta += deltaOf(tx);
    byTx.set(tx.txid, m);
  }
  return [...byTx.values()].filter(m => m.delta !== 0);
}

/** Kontrola: součet pohybů musí dát potvrzený zůstatek (pokud nic nečeká na potvrzení). */
export function balanceMatches(accounts: RawAccount[]): boolean {
  return accounts.every(a =>
    a.transactions.some(t => !t.blockHeight || t.blockHeight <= 0)
    || a.transactions.reduce((sum, t) => sum + deltaOf(t), 0) === int(a.balance));
}
