import { describe, expect, it } from 'vitest';
import { toCalendar } from '../src/calendar';
import { forget, loadSaved, save } from '../src/storage';

const memory = () => {
  const m = new Map<string, string>();
  const s = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); } } as unknown as Storage;
  return { m, store: () => s };
};

describe('ukládání', () => {
  it('uloží, načte a smaže', () => {
    const { store } = memory();
    expect(loadSaved(store)).toBeUndefined();
    save({ a: '2021-05-05' }, store);
    expect(loadSaved(store)).toEqual({ a: '2021-05-05' });
    forget(store);
    expect(loadSaved(store)).toBeUndefined();
  });
  it('souhlas platí i bez jediné opravy', () => { const { store } = memory(); save({}, store); expect(loadSaved(store)).toEqual({}); });
  it('poškozená data nespadnou', () => {
    const { m, store } = memory();
    save({}, store);
    const key = [...m.keys()][0]!;
    m.set(key, '{nejson'); expect(loadSaved(store)).toBeUndefined();
    m.set(key, '{"a":"2021-05-05","b":5,"c":"včera"}'); expect(loadSaved(store)).toEqual({ a: '2021-05-05' });
  });
  it('zakázané úložiště', () => {
    const store = () => { throw new Error('zakázáno'); };
    expect(loadSaved(store)).toBeUndefined(); expect(save({}, store)).toBe(false); expect(() => forget(store)).not.toThrow();
  });
});

describe('kalendář', () => {
  const groups = [
    { month: '2027-03', from: '2027-03-06', by: '2027-03-31', amount: 12_345_678n, lots: [{ txid: 'tajne-id', arrived: '2024-03-05', acquired: '2024-03-05', amount: 12_345_678n }] },
    { month: '2028-07', from: '2028-07-02', by: '2028-07-02', amount: 5n, lots: [] },
  ];
  const ics = toCalendar(groups, new Date('2026-12-31T09:00:00Z'));
  it('událost za každý měsíc, celý den', () => {
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(ics).toContain('DTSTART;VALUE=DATE:20270331\r\nDTEND;VALUE=DATE:20270401\r\n');
    expect(ics).toContain('DTSTAMP:20261231T090000Z\r\n');
  });
  it('nevyzradí částku ani ID transakce', () => { expect(ics).not.toMatch(/tajne|12345678|0[.,]12|BTC|bitcoin/i); });
  it('řádky mají nejvýš 75 bajtů a končí CRLF', () => {
    expect(ics.replaceAll('\r\n', '')).not.toMatch(/[\r\n]/);
    for (const l of ics.split('\r\n')) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75);
  });
});
