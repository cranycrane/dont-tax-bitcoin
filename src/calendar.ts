import type { Group } from './holdings';

const nextDay = (d: string) => new Date(Date.parse(d) + 86_400_000).toISOString().slice(0, 10);
const compact = (d: string) => d.replaceAll('-', '');
const escape = (s: string) => s.replace(/[\\;,]/g, '\\$&');

/** Řádek smí mít nejvýš 75 bajtů, další pokračují mezerou (RFC 5545). */
function fold(line: string): string {
  const enc = new TextEncoder();
  let out = '', size = 0;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    if (size + n > 75) { out += '\r\n '; size = 1; }
    out += ch; size += n;
  }
  return out;
}

/**
 * Jedna celodenní událost za měsíc, v den, kdy tři roky překročí poslední mince toho měsíce.
 * Částky ani slovo bitcoin v nich nejsou záměrně: kalendář se obvykle synchronizuje do cloudu.
 * Stálé UID zajistí, že nový import události přepíše, ne zdvojí.
 */
export function toCalendar(upcoming: Group[], now: Date): string {
  const stamp = now.toISOString().replace(/[-:]|\.\d{3}/g, '');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Muzu to utratit//CS', 'CALSCALE:GREGORIAN',
    ...upcoming.flatMap(g => ['BEGIN:VEVENT', `UID:${g.month}@muzu-to-utratit`, `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${compact(g.by)}`, `DTEND;VALUE=DATE:${compact(nextDay(g.by))}`,
      `SUMMARY:${escape('Další mince jsou starší tří let')}`,
      `DESCRIPTION:${escape('Kolik jich je, zjistíte v aplikaci Můžu to utratit?')}`,
      'TRANSP:TRANSPARENT',
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escape('Další mince jsou starší tří let')}`, 'TRIGGER:PT9H', 'END:VALARM',
      'END:VEVENT']),
    'END:VCALENDAR'].map(l => fold(l) + '\r\n').join('');
}
