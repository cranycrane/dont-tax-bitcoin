import { describe, expect, it } from 'vitest';
import { format } from '../src/coins';
import { buildHoldings, maturesOn, summarize, toDay, type Movement } from '../src/holdings';
import { mergeAccounts, totalBalance, type RawAccount } from '../src/trezor';

const at = (d: string) => Date.parse(`${d}T12:00:00Z`) / 1000;
const sat = (btc: number) => BigInt(Math.round(btc * 1e8));
const mv = (d: string, btc: number, txid = d): Movement => ({ txid, time: at(d), delta: sat(btc) });
const TODAY = '2026-06-15';
const mature = (m: Movement[], bought = {}, today = TODAY, balance?: bigint) => Number(summarize(buildHoldings(m, bought, today, balance).lots, today).mature) / 1e8;

describe('tři roky', () => {
  it('musí uplynout víc než tři roky', () => {
    expect(maturesOn('2023-06-15')).toBe('2026-06-16');
    expect(mature([mv('2023-06-15', 1)])).toBe(0);
    expect(mature([mv('2023-06-15', 1)], {}, '2026-06-16')).toBe(1);
  });
  it('přestupný den', () => expect(maturesOn('2024-02-29')).toBe('2027-03-02'));
  it('den se počítá v pražském čase', () => expect(toDay(Date.parse('2025-12-31T23:30:00Z') / 1000)).toBe('2026-01-01'));
});

describe('mince', () => {
  it('odchozí platba ubírá z nejstarších', () => expect(mature([mv('2020-01-01', 1), mv('2025-01-01', 1), mv('2026-01-01', -0.4)])).toBeCloseTo(0.6));
  it('novější nákup nedoplní starší mince', () => expect(mature([mv('2020-01-01', 1), mv('2021-01-01', -1), mv('2025-01-01', 1)])).toBe(0));
  it('opravené datum nákupu', () => expect(mature([mv('2025-01-01', 1, 'a')], { a: '2021-05-05' })).toBe(1));
  it('datum nákupu po příchodu se ignoruje', () => expect(buildHoldings([mv('2025-01-01', 1, 'a')], { a: '2026-01-01' }, TODAY).lots[0]!.acquired).toBe('2025-01-01'));
  it('dřívější datum nepředběhne platbu, která proběhla před příchodem', () => {
    const m = [mv('2024-01-01', 1, 'a'), mv('2024-02-01', -1, 'x'), mv('2025-01-01', 1, 'b')];
    expect(mature(m, { b: '2020-01-01' })).toBe(1);
  });
  it('dozrávání po měsících, součet sedí', () => {
    const s = summarize(buildHoldings([mv('2020-01-01', 1), mv('2024-03-20', 0.2), mv('2024-03-05', 0.1), mv('2025-07-01', 0.3)], {}, TODAY).lots, TODAY);
    expect(s.upcoming.map(g => [g.month, g.from, g.by, g.amount])).toEqual([['2027-03', '2027-03-06', '2027-03-21', sat(0.3)], ['2028-07', '2028-07-02', '2028-07-02', sat(0.3)]]);
    expect(s.mature + s.upcoming.reduce((a, g) => a + g.amount, 0n)).toBe(s.total);
  });
  it('prázdná peněženka', () => expect(summarize([], TODAY)).toEqual({ total: 0n, mature: 0n, matureLots: [], upcoming: [] }));
});

describe('srovnání se skutečným zůstatkem', () => {
  const m = [mv('2020-01-01', 1), mv('2025-01-01', 1)];
  it('sedí', () => expect(buildHoldings(m, {}, TODAY, sat(2)).gap).toBe(0n));
  it('přebytek je nový, osvobozené mince nepřibudou', () => {
    const h = buildHoldings(m, {}, TODAY, sat(2.5));
    expect(h.gap).toBe(sat(0.5));
    expect(summarize(h.lots, TODAY)).toMatchObject({ total: sat(2.5), mature: sat(1) });
  });
  it('chybějící částka se odečte od nejstarších', () => expect(mature(m, {}, TODAY, sat(1.7))).toBeCloseTo(0.7));
  it('utraceno víc, než historie zná: součet vždy odpovídá zůstatku', () => {
    const h = buildHoldings([mv('2025-01-01', 1), mv('2025-02-01', -2), mv('2025-03-01', 1)], {}, TODAY, sat(0.4));
    expect(summarize(h.lots, TODAY).total).toBe(sat(0.4));
  });
});

describe('zobrazení částek', () => {
  const wei = 10n ** 18n;
  it('zaokrouhluje dolů a nic nezamlčí', () => {
    expect(format(1999999999999999999n, 'eth')).toBe('1,999999');
    expect(format(1n, 'eth')).toBe('< 0,000001');
    expect(format(0n, 'eth')).toBe('0');
    expect(format(sat(0.5), 'btc')).toBe('0,5');
    expect(format(1234n * wei, 'eth').replace(/\s/g, ' ')).toBe('1 234');
  });
});

describe('data z Trezoru', () => {
  const tx = (o: object) => ({ blockTime: at('2026-01-01'), blockHeight: 900000, targets: [], tokens: [], internalTransfers: [], details: {}, ...o }) as unknown as RawAccount['transactions'][number];
  const own = (value?: string) => ({ value, isAccountOwned: true });
  const other = (value?: string) => ({ value });
  const deltas = (...transactions: RawAccount['transactions']) => mergeAccounts([{ path: 'a', balance: '0', transactions }], 0).map(m => m.delta);

  it('přesun mezi připojenými účty nemění stáří a stojí jen poplatek', () => {
    const a: RawAccount = { path: 'a', balance: '0', transactions: [tx({ txid: 't', type: 'sent', amount: '5000', fee: '100' })] };
    const b: RawAccount = { path: 'b', balance: '5000', transactions: [tx({ txid: 't', type: 'recv', amount: '5000', fee: '100' })] };
    for (const order of [[a, b], [b, a]]) {
      const moved = mergeAccounts(order, 0);
      expect(moved).toEqual([{ txid: 't', time: at('2026-01-01'), delta: -100n }]);
      expect(mature([mv('2020-01-01', 1), ...moved])).toBe(0.999999);
    }
  });
  it('vlastní vstupy a výstupy mají přednost před polem amount', () => {
    // Zcash na stíněnou adresu: žádný veřejný výstup, amount je 0, ale z účtu odešlo všechno.
    expect(deltas(tx({ txid: 's', type: 'sent', amount: '0', fee: '10', details: { vin: [own('5000')], vout: [] } }))).toEqual([-5000n]);
    expect(deltas(tx({ txid: 'n', type: 'sent', amount: '1000', fee: '10', details: { vin: [own('5000')], vout: [other('1000'), own('3990')] } }))).toEqual([-1010n]);
  });
  it('čekající transakce: zůstatek se neporovnává', () => {
    expect(totalBalance([{ path: 'a', balance: '5', transactions: [tx({})] }, { path: 'b', balance: '7', transactions: [] }])).toBe(12n);
    expect(totalBalance([{ path: 'a', balance: '5', transactions: [tx({ blockHeight: -1 })] }])).toBeUndefined();
  });

  describe('EVM', () => {
    const evm = (o: object) => tx({ txid: 'e', ethereumSpecific: { status: 1 }, fee: '21', ...o });
    const E = '3000000000000000001'; // víc, než se přesně vejde do běžného čísla
    it('příjem', () => expect(deltas(evm({ type: 'recv', details: { vin: [other()], vout: [own(E)] } }))).toEqual([BigInt(E)]));
    it('odeslání stojí i poplatek', () => expect(deltas(evm({ type: 'sent', details: { vin: [own()], vout: [other(E)] } }))).toEqual([-BigInt(E) - 21n]));
    it('sobě: jen poplatek', () => expect(deltas(evm({ type: 'self', details: { vin: [own()], vout: [own(E)] } }))).toEqual([-21n]));
    it('neúspěšná transakce: jen poplatek', () => expect(deltas(evm({ type: 'failed', details: { vin: [own()], vout: [other(E)] } }))).toEqual([-21n]));
    it('převod tokenu: jen poplatek za odeslání, příjem nic', () => {
      expect(deltas(evm({ type: 'sent', tokens: [{ type: 'sent', amount: '999' }], details: { vin: [own()], vout: [other('0')] } }))).toEqual([-21n]);
      expect(deltas(evm({ type: 'recv', tokens: [{ type: 'recv', amount: '999' }], details: { vin: [other()], vout: [other('0')] } }))).toEqual([]);
    });
    it('výnos z kontraktu přijde vnitřním převodem', () => {
      const swap = evm({ type: 'sent', details: { vin: [own()], vout: [other('0')] }, internalTransfers: [{ type: 'recv', amount: '500' }, { type: 'external', amount: '777' }] });
      expect(deltas(swap)).toEqual([479n]);
    });
    it('cizí volání kontraktu neplatíme', () => expect(deltas(evm({ type: 'recv', details: { vin: [other()], vout: [other('9')] }, internalTransfers: [{ type: 'recv', amount: '500' }] }))).toEqual([500n]));
  });
});
