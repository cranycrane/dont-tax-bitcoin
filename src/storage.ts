import type { Day } from './holdings';

/** Opravená data nákupu: ID transakce -> den. Ukládají se jen se souhlasem uživatele. */
export type BoughtOn = Record<string, Day>;
const KEY = 'muzu-to-utratit:koupeno';

/** undefined = uživatel ukládání nepovolil (nebo ho prohlížeč zakazuje). */
export function loadSaved(store: () => Storage = () => localStorage): BoughtOn | undefined {
  try {
    const raw = store().getItem(KEY);
    if (raw === null) return undefined;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return undefined;
    return Object.fromEntries(Object.entries(parsed).filter(([, d]) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)));
  } catch { return undefined; }
}
/** Vrací false, když prohlížeč uložení odmítne. */
export function save(data: BoughtOn, store: () => Storage = () => localStorage): boolean {
  try { store().setItem(KEY, JSON.stringify(data)); return true; } catch { return false; }
}
export function forget(store: () => Storage = () => localStorage): void {
  try { store().removeItem(KEY); } catch { /* nic uloženého není */ }
}
