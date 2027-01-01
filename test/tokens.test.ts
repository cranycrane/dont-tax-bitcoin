import { describe as group, expect, it } from 'vitest';
import contracts from '../src/generated/contracts.json';
import { TOP } from '../src/generated/top';
import { mergeTokens, type RawAccount } from '../src/trezor';
import { describe, describeAll, tokenLogo } from '../src/tokens';
import { format } from '../src/coins';

const USDC = '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48';
const transfer = (type: string, amount: string, contract = USDC, extra = {}) => ({ type, standard: 'ERC20', amount, contract, symbol: 'USDC', name: 'USD Coin', decimals: 6, from: '', to: '', ...extra });
const tx = (txid: string, tokens: object[], extra = {}) => ({ txid, type: 'recv', blockTime: 1000, blockHeight: 5, tokens, ...extra });
const acc = (transactions: object[], tokens?: object[]) => ({ path: 'm', balance: '0', transactions, tokens }) as unknown as RawAccount;

group('pohyby tokenů', () => {
  it('sečte převody v transakci a nerozlišuje velikost písmen v adrese', () => {
    const [t] = mergeTokens([acc([tx('a', [transfer('recv', '100'), transfer('recv', '50', USDC.toUpperCase().replace('0X', '0x')), transfer('sent', '30')])])], 0);
    expect(t!.movements).toEqual([{ txid: `a:${USDC}`, time: 1000, delta: 120n }]);
  });
  it('přesun mezi vlastními účty není pohyb', () => {
    const list = mergeTokens([acc([tx('a', [transfer('recv', '100')]), tx('b', [transfer('sent', '40')])]), acc([tx('b', [transfer('recv', '40')])])], 0);
    expect(list[0]!.movements.map(m => m.delta)).toEqual([100n]);
  });
  it('vynechá NFT, neúspěšné transakce a převody sobě', () => {
    expect(mergeTokens([acc([tx('a', [transfer('recv', '1', USDC, { standard: 'ERC721' }), transfer('self', '5')]), tx('b', [transfer('recv', '9')], { type: 'failed' })])], 0)).toEqual([]);
  });
  it('směna v jedné transakci dá dva tokeny s různými klíči', () => {
    const list = mergeTokens([acc([tx('a', [transfer('recv', '100'), transfer('recv', '7', '0x' + '1'.repeat(40))])])], 0);
    expect(new Set(list.flatMap(t => t.movements.map(m => m.txid))).size).toBe(2);
  });
  it('zůstatek sečte za účty, a když chybí nebo něco čeká, nesrovnává', () => {
    const a = acc([tx('a', [transfer('recv', '100')])], [{ contract: USDC, balance: '60' }]);
    const b = acc([tx('b', [transfer('recv', '10')])], [{ contract: USDC, balance: '10' }]);
    expect(mergeTokens([a, b], 0)[0]!.balance).toBe(70n);
    expect(mergeTokens([a, acc([tx('b', [transfer('recv', '10')])])], 0)[0]!.balance).toBeUndefined();
    expect(mergeTokens([a, acc([tx('c', [], { blockHeight: -1 })])], 0)[0]!.balance).toBeUndefined();
  });
});

group('poznání tokenů', () => {
  const raw = (contract: string, symbol: string, name = '') => ({ contract, symbol, name, decimals: 6, movements: [] });
  it('pravý token pozná podle kontraktu, ne podle názvu', async () => {
    const [real, fake] = await describeAll('eth', [raw('0x' + '2'.repeat(40), 'USDC'), raw(USDC, 'cokoli')]);
    expect(real).toMatchObject({ symbol: 'USDC', known: true, stable: true, gecko: 'usd-coin' });
    expect(fake).toMatchObject({ symbol: 'USDC', known: false, gecko: undefined });
    expect((await describeAll('pol', [raw(USDC, 'USDC')]))[0]!.known).toBe(false);
  });
  it('očistí názvy neznámých tokenů', () => {
    expect(describe(raw('0x1', '<b>claim-at.com/win\u202E'), {}).symbol).toBe('bclaim-at.co');
    expect(describe(raw('0x1', '///'), {}).symbol).toBe('bez názvu');
  });
  it('seznam má platné adresy a hlavní stablecoiny', () => {
    for (const list of Object.values(contracts)) for (const a of Object.keys(list)) expect(a).toMatch(/^0x[0-9a-f]{40}$/);
    const has = (c: keyof typeof contracts, s: string) => Object.values(contracts[c]).some(e => e[0]!.toUpperCase().startsWith(s));
    for (const c of ['eth', 'arb', 'op', 'pol', 'bsc', 'avax', 'base'] as const) for (const s of ['USDC', 'USDT', 'WETH']) expect(`${c} ${s} ${has(c, s)}`).toBe(`${c} ${s} true`);
  });
  it('loga jsou bez skriptů a odkazů', () => {
    for (const svg of Object.values(TOP)) expect(svg).not.toMatch(/<script|href=|\son\w+=/i);
    expect(tokenLogo('chainlink')).toMatch(/^data:image\/svg/); expect(tokenLogo('nic')).toBeUndefined();
  });
});
it('částky s málo desetinnými místy', () => {
  expect(format(1_234_567n, 6)).toBe('1,234567'); expect(format(5n, 0)).toBe('5'); expect(format(150n, 2)).toBe('1,5');
});
