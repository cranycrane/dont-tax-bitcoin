import '@fontsource-variable/instrument-sans';
import './style.css';
import { buildHoldings, maturesOn, SATS, summarize, toDay, type Day, type Group, type Lot, type Movement } from './holdings';
import { balanceMatches, loadAccount, mergeAccounts, pickAccounts, type RawAccount } from './trezor';
import { loadRate, type Rate } from './prices';
import { demo } from './demo';
import { forget, loadSaved, save } from './storage';
import { toCalendar } from './calendar';

// Vše žije jen v paměti stránky. Výjimkou jsou opravená data nákupu, pokud uživatel povolí jejich uložení.
let data: { movements: Movement[]; demo: boolean; suspicious: boolean } | undefined;
let picked: { path: string }[] = [];
let rate: Rate | 'loading' | 'failed' = 'loading';
const boughtOn: Record<string, Day> = {};
let remember = false;
let saveFailed = false;
const open = new Set<string>();

const app = document.getElementById('app')!;
type Child = Node | string | false | undefined | null;
const present = (kids: Child[]) => kids.filter((k): k is Node | string => k !== false && k != null);
function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> & { aria?: Record<string, string> } = {}, ...kids: Child[]): HTMLElementTagNameMap[K] {
  const { aria, ...rest } = props;
  const el = Object.assign(document.createElement(tag), rest) as HTMLElementTagNameMap[K];
  for (const [k, v] of Object.entries(aria ?? {})) el.setAttribute(k, v);
  el.append(...present(kids));
  return el;
}
const num = (sats: number) => (sats / SATS).toLocaleString('cs-CZ', { maximumFractionDigits: 8 });
const btc = (sats: number) => `${num(sats)} BTC`;
const date = (d: Day) => d.split('-').reverse().map(Number).join('. ');
const monthName = (m: string) => new Date(`${m}-15T12:00:00Z`).toLocaleDateString('cs-CZ', { month: 'long', year: 'numeric' });

const source = () => h('p', {}, 'Aplikace je open source. ',
  h('a', { href: 'https://github.com/cranycrane/dont-tax-bitcoin', target: '_blank', rel: 'noopener noreferrer' }, 'Zdrojový kód na GitHubu'));

// ---------- Úvod ----------
function intro(status?: string, error?: string) {
  app.className = 'intro';
  app.replaceChildren(...present([
    h('h1', {}, 'Můžu to utratit?'),
    h('p', { className: 'lead' }, 'Zjistěte, kolik bitcoinu držíte déle než tři roky. Takový v Česku prodáte i utratíte bez daně.'),
    status ? h('p', { className: 'status', aria: { role: 'status' } }, status) : h('div', { className: 'actions' },
      import.meta.env.MODE !== 'demo' && h('button', { className: 'primary', onclick: () => connect(false) }, 'Připojit Trezor'),
      h('button', { className: 'quiet', onclick: startDemo }, 'Vyzkoušet na ukázce')),
    !!error && h('div', { className: 'error', aria: { role: 'alert' } }, h('p', {}, error),
      picked.length > 0 && h('button', { className: 'quiet', onclick: () => connect(true) }, 'Načíst vybrané účty znovu')),
    h('div', { className: 'rows' }, h('details', {}, h('summary', {}, h('span', {}, 'Aplikace jen čte. Kdo co uvidí?')),
      h('div', { className: 'inside' },
        h('p', {}, h('strong', {}, 'Tato stránka'), ' vidí historii účtů, které vyberete. Počítá u vás v prohlížeči a po zavření vše zapomene. Uložit může jen data nákupu, která sami opravíte, a jen když to povolíte. Seed, PIN ani podpis transakce nikdy nechce.'),
        h('p', {}, h('strong', {}, 'Trezor Suite'), ' hledá historii účtu na serveru Trezoru, stejně jako při běžném používání. Pokud v ní máte vlastní uzel, ptá se jeho.'),
        h('p', {}, h('strong', {}, 'CoinGecko'), ' uvidí vaši IP adresu a dotaz na dnešní kurz. O vašich mincích se nic nedozví.')))),
    h('footer', {}, source()),
  ]));
}

async function connect(again: boolean) {
  try {
    if (!again) {
      intro('Vyberte účty v okně Trezor Suite.');
      picked = await pickAccounts();
      if (!picked.length) return intro(undefined, 'Nevybrali jste žádný účet.');
    }
    const accounts: RawAccount[] = [];
    for (const [i, a] of picked.entries()) {
      const label = picked.length > 1 ? `Načítám účet ${i + 1} z ${picked.length}` : 'Načítám účet';
      intro(`${label}.`);
      accounts.push(await loadAccount(a.path, (d, t) => intro(`${label}: ${d} z ${t} transakcí.`)));
    }
    const saved = loadSaved();
    remember = saved !== undefined;
    Object.assign(boughtOn, saved);
    data = { movements: mergeAccounts(accounts, Date.now() / 1000), demo: false, suspicious: !balanceMatches(accounts) };
    start();
  } catch (e) {
    intro(undefined, `Připojení se nepovedlo: ${e instanceof Error ? e.message : String(e)}`);
  }
}
function startDemo() {
  data = { movements: demo(Date.now() / 1000), demo: true, suspicious: false };
  start();
}
function start() { render(); void refreshRate(); }
function reset() {
  data = undefined; picked = []; open.clear(); remember = saveFailed = false;
  for (const k of Object.keys(boughtOn)) delete boughtOn[k];
  intro();
}

// ---------- Výsledek ----------
const worth = h('p', { className: 'worth' });
async function refreshRate() {
  rate = 'loading'; renderWorth();
  try { rate = await loadRate(); } catch { rate = 'failed'; }
  renderWorth();
}
function renderWorth() {
  if (!data) return;
  const { mature } = summarize(buildHoldings(data.movements, boughtOn).lots, toDay(Date.now() / 1000));
  if (rate === 'loading' || !mature) return worth.replaceChildren();
  if (rate === 'failed') return worth.replaceChildren('Kurz se nepodařilo načíst. ', h('button', { className: 'link', onclick: refreshRate }, 'Zkusit znovu'));
  worth.replaceChildren(`asi ${Math.round(mature / SATS * rate.czk).toLocaleString('cs-CZ')} Kč podle `,
    h('a', { href: 'https://www.coingecko.com', target: '_blank', rel: 'noopener noreferrer' }, 'CoinGecko'));
}

/** Rozbalovací řádek, který si pamatuje stav i po překreslení. */
function fold(key: string, className: string, title: string, value: string, ...inside: Child[]) {
  const summary = h('summary', {}, h('span', {}, title), !!value && h('span', { className: 'value' }, value));
  summary.dataset['key'] = key;
  const el = h('details', { className, open: open.has(key) }, summary, h('div', { className: 'inside' }, ...inside));
  el.addEventListener('toggle', () => { el.open ? open.add(key) : open.delete(key); });
  return el;
}
function coin(l: Lot, today: Day) {
  const ready = maturesOn(l.acquired);
  const input = h('input', { type: 'date', value: l.acquired, max: l.arrived, onchange: () => {
    if (input.value && input.value < l.arrived) boughtOn[l.txid] = input.value; else delete boughtOn[l.txid];
    if (remember) saveFailed = !save(boughtOn);
    // Až po přesunu fokusu, aby klávesnice nezůstala viset na smazaném poli.
    setTimeout(render);
  } });
  input.dataset['key'] = `date-${l.txid}`;
  return h('div', { className: 'coin' },
    h('div', {}, btc(l.sats), h('small', {}, ready <= today ? 'bez daně' : `bez daně od ${date(ready)}`)),
    h('label', { className: 'field' }, boughtOn[l.txid] ? 'Koupeno (upraveno)' : 'Koupeno', input));
}

/** Nabídne se až ve chvíli, kdy je co ukládat. */
function rememberRow() {
  if (data!.demo || (!remember && !Object.keys(boughtOn).length)) return false;
  const box = h('input', { type: 'checkbox', checked: remember, onchange: () => {
    remember = box.checked;
    if (remember) { saveFailed = !save(boughtOn); remember = !saveFailed; } else { forget(); saveFailed = false; }
    render();
  } });
  box.dataset['key'] = 'remember';
  return h('div', { className: 'remember' },
    h('label', {}, box, 'Pamatovat si opravená data nákupu'),
    h('p', { aria: { role: 'status' } }, saveFailed ? 'Prohlížeč uložení nepovolil. Data zůstanou jen do zavření stránky.'
      : remember ? 'Jsou uložená jen v tomto prohlížeči spolu s ID transakcí. Vypnutím je smažete.' : 'Jinak je po zavření stránky zapomeneme.'));
}
function downloadCalendar(upcoming: Group[]) {
  const url = URL.createObjectURL(new Blob([toCalendar(upcoming, new Date())], { type: 'text/calendar' }));
  h('a', { href: url, download: 'tri-roky.ics' }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

function render() {
  if (!data) return;
  const today = toDay(Date.now() / 1000);
  const { lots, incomplete } = buildHoldings(data.movements, boughtOn);
  const s = summarize(lots, today);
  const next = s.upcoming[0];
  const key = (document.activeElement as HTMLElement | null)?.dataset?.['key'];

  const fill = h('i', {});
  fill.style.width = `${s.total ? s.mature / s.total * 100 : 0}%`;
  const hint = h('p', {}, 'Datum je den, kdy mince přišly do peněženky. Koupili jste je dřív? Opravte ho a schovejte si doklad o nákupu.');

  app.className = 'work';
  app.replaceChildren(...present([
    h('header', {}, h('span', {}, data.demo ? 'Ukázka se smyšlenými mincemi' : 'Můžu to utratit?'),
      h('button', { className: 'link', onclick: reset }, data.demo ? 'Ukončit' : remember ? 'Odpojit' : 'Odpojit a smazat')),
    h('section', { className: 'hero', aria: { 'aria-live': 'polite' } },
      h('h1', {}, 'Déle než tři roky držíte'),
      h('p', { className: s.mature ? 'figure' : 'figure none' }, num(s.mature), ' ', h('span', {}, 'BTC')),
      worth,
      h('div', { className: 'track', aria: { 'aria-hidden': 'true' } }, fill),
      h('p', { className: 'whole' }, !s.total ? 'Na vybraných účtech teď žádný bitcoin není.'
        : s.mature === s.total ? 'To je všechno, co na účtech máte.' : `z celkových ${btc(s.total)}`)),
    (incomplete || data.suspicious) && h('p', { className: 'warning', aria: { role: 'alert' } }, 'Historie účtů nesedí se zůstatkem, výsledek proto nemusí platit. Zkuste účty odpojit a načíst znovu.'),
    rememberRow(),
    !!next && h('section', { className: 'next' }, h('div', { className: 'heading' }, h('h2', {}, 'Kdy přibudou další'),
        h('button', { className: 'link', onclick: () => downloadCalendar(s.upcoming) }, 'Přidat do kalendáře')),
      h('div', { className: 'rows' }, ...s.upcoming.map(g =>
        fold(`month-${g.month}`, '', g.lots.length === 1 ? date(g.from) : monthName(g.month), `+ ${btc(g.sats)}`, hint.cloneNode(true), ...g.lots.map(l => coin(l, today)))))),
    h('section', { className: 'more' }, h('div', { className: 'rows' },
      s.matureLots.length > 0 && fold('mature', '', 'Mince starší tří let', btc(s.mature), hint, ...s.matureLots.map(l => coin(l, today))),
      fold('how', '', 'Jak to počítáme', '',
        h('p', {}, 'U každé příchozí platby hlídáme, jestli od ní uplynuly víc než tři roky. Co jste z účtů odeslali, odečítáme vždy od nejstarších mincí.'),
        h('p', {}, 'Přesun mezi vybranými účty stáří nemění. Mince poslané z účtu, který jste nevybrali, vypadají jako nové, proto vyberte všechny.'),
        h('p', {}, 'Osvobození po třech letech platí pro příjmy do 40 milionů Kč ročně a ne pro krypto v obchodním majetku.')))),
    h('footer', {}, h('p', {}, 'Pokud jste prodávali bitcoin i odjinud, může být osvobozených mincí méně. Orientační výpočet podle § 4 odst. 1 písm. zk zákona o daních z příjmů, ne daňové poradenství.'), source()),
  ]));
  renderWorth();
  if (key) app.querySelector<HTMLElement>(`[data-key="${CSS.escape(key)}"]`)?.focus();
}

if (import.meta.env.MODE === 'demo') startDemo(); else intro();
