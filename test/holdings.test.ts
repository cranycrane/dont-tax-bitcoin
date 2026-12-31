import { describe, expect, it } from 'vitest';
import { buildHoldings, maturesOn, SATS, summarize, toDay, type Movement } from '../src/holdings';
import { balanceMatches, mergeAccounts, type RawAccount } from '../src/trezor';

const at = (d: string) => Date.parse(`${d}T12:00:00Z`) / 1000;
const mv = (d: string, btc: number, txid = d): Movement => ({ txid, time: at(d), delta: Math.round(btc * SATS) });
const TODAY = '2026-06-15';
const mature = (m: Movement[], bought = {}, today = TODAY) => summarize(buildHoldings(m, bought).lots, today).mature / SATS;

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
  it('datum nákupu po příchodu se ignoruje', () => expect(buildHoldings([mv('2025-01-01', 1, 'a')], { a: '2026-01-01' }).lots[0]!.acquired).toBe('2025-01-01'));
  it('dřívější datum nepředběhne platbu, která proběhla před příchodem', () => {
    const m = [mv('2024-01-01', 1, 'a'), mv('2024-02-01', -1, 'x'), mv('2025-01-01', 1, 'b')];
    expect(mature(m, { b: '2020-01-01' })).toBe(1);
  });
  it('utraceno víc, než přišlo', () => expect(buildHoldings([mv('2025-01-01', 1), mv('2025-02-01', -2)]).incomplete).toBe(true));
  it('dozrávání po měsících, součet sedí', () => {
    const s = summarize(buildHoldings([mv('2020-01-01', 1), mv('2024-03-20', 0.2), mv('2024-03-05', 0.1), mv('2025-07-01', 0.3)]).lots, TODAY);
    expect(s.upcoming.map(g => [g.month, g.from, g.by, g.sats])).toEqual([['2027-03', '2027-03-06', '2027-03-21', 0.3 * SATS], ['2028-07', '2028-07-02', '2028-07-02', 0.3 * SATS]]);
    expect(s.mature + s.upcoming.reduce((a, g) => a + g.sats, 0)).toBe(s.total);
  });
  it('prázdná peněženka', () => expect(summarize([], TODAY)).toEqual({ total: 0, mature: 0, matureLots: [], upcoming: [] }));
});

describe('data z Trezoru', () => {
  const tx = (o: object) => ({ blockTime: at('2026-01-01'), blockHeight: 900000, targets: [], tokens: [], internalTransfers: [], details: {}, ...o }) as unknown as RawAccount['transactions'][number];
  it('přesun mezi připojenými účty nemění stáří a stojí jen poplatek', () => {
    const a: RawAccount = { path: 'a', balance: '0', transactions: [tx({ txid: 't', type: 'sent', amount: '5000', fee: '100' })] };
    const b: RawAccount = { path: 'b', balance: '5000', transactions: [tx({ txid: 't', type: 'recv', amount: '5000', fee: '100' })] };
    for (const order of [[a, b], [b, a]]) {
      const moved = mergeAccounts(order, 0);
      expect(moved).toEqual([{ txid: 't', time: at('2026-01-01'), delta: -100 }]);
      expect(mature([mv('2020-01-01', 1), ...moved])).toBe(1 - 100 / SATS);
    }
  });
  it('vlastní vstupy a výstupy mají přednost před polem amount', () => {
    const own = (value: string) => ({ value, isAccountOwned: true });
    // Zcash na stíněnou adresu: žádný veřejný výstup, amount je 0, ale z účtu odešlo všechno.
    const shielded = tx({ txid: 's', type: 'sent', amount: '0', fee: '10', details: { vin: [own('5000')], vout: [] } });
    const normal = tx({ txid: 'n', type: 'sent', amount: '1000', fee: '10', details: { vin: [own('5000')], vout: [{ value: '1000' }, own('3990')] } });
    expect(mergeAccounts([{ path: 'a', balance: '0', transactions: [shielded, normal] }], 0).map(m => m.delta)).toEqual([-5000, -1010]);
  });
  it('zůstatek musí sedět s historií', () => {
    const t = [tx({ txid: '1', type: 'recv', amount: '9000', fee: '50' }), tx({ txid: '2', type: 'sent', amount: '1000', fee: '10' })];
    expect(balanceMatches([{ path: 'a', balance: '7990', transactions: t }])).toBe(true);
    expect(balanceMatches([{ path: 'a', balance: '9000', transactions: t }])).toBe(false);
  });
});
