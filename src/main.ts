import '@fontsource-variable/instrument-sans';
import './style.css';
import { buildHoldings, maturesOn, SATS, summarize, toDay, type Day, type Lot, type Movement } from './holdings';
import { balanceMatches, loadAccount, mergeAccounts, pickAccounts, type RawAccount } from './trezor';
import { COIN_LIST, COINS, type Coin } from './coins';
import { loadRates, type Rates } from './prices';
import { demo } from './demo';
import { forget, loadSaved, save } from './storage';
import { toCalendar } from './calendar';

// Vše žije jen v paměti stránky. Výjimkou jsou opravená data nákupu, pokud uživatel povolí jejich uložení.
const wallets = new Map<Coin, { movements: Movement[]; suspicious: boolean }>();
let coin: Coin = 'btc';
let isDemo = false;
/** Účty vybrané v Suite, které se zatím nepodařilo načíst. */
let retry: { coin: Coin; accounts: { path: string }[] } | undefined;
let notice = '';
let rate: Rates | 'loading' | 'failed' = 'loading';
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
const units = (sats: number) => `${num(sats)} ${coin.toUpperCase()}`;
const date = (d: Day) => d.split('-').reverse().map(Number).join('. ');
const monthName = (m: string) => new Date(`${m}-15T12:00:00Z`).toLocaleDateString('cs-CZ', { month: 'long', year: 'numeric' });

/** Logo a název. Obrázek je jen ozdoba, čtečka obrazovky přečte název. */
const coinLabel = (c: Coin) => [h('img', { src: COINS[c].logo, alt: '', width: 20, height: 20 }), COINS[c].name];

const source = () => h('p', {}, 'Aplikace je open source. ',
  h('a', { href: 'https://github.com/cranycrane/dont-tax-bitcoin', target: '_blank', rel: 'noopener noreferrer' }, 'Zdrojový kód na GitHubu'));

// ---------- Úvod ----------
function intro(status?: string, error?: string) {
  app.className = 'intro';
  app.replaceChildren(...present([
    h('h1', {}, 'Můžu to utratit?'),
    h('p', { className: 'lead' }, 'Zjistěte, kolik kryptoměn držíte déle než tři roky. Ty v Česku prodáte i utratíte bez daně.'),
    !status && import.meta.env.MODE !== 'demo' && h('fieldset', { className: 'pick' }, h('legend', {}, 'Začít s mincí'),
      ...COIN_LIST.map(c => h('label', {}, h('input', { type: 'radio', name: 'coin', value: c, checked: c === coin, onchange: () => { coin = c; } }), h('span', {}, ...coinLabel(c))))),
    status ? h('p', { className: 'status', aria: { role: 'status' } }, status) : h('div', { className: 'actions' },
      import.meta.env.MODE !== 'demo' && h('button', { className: 'primary', onclick: () => connect(coin) }, 'Připojit Trezor'),
      h('button', { className: 'quiet', onclick: startDemo }, 'Vyzkoušet na ukázce')),
    !!error && h('div', { className: 'error', aria: { role: 'alert' } }, h('p', {}, error),
      retryButton()),
    h('div', { className: 'rows' }, h('details', {}, h('summary', {}, h('span', {}, 'Aplikace jen čte. Kdo co uvidí?')),
      h('div', { className: 'inside' },
        h('p', {}, h('strong', {}, 'Tato stránka'), ' vidí historii účtů, které vyberete. Počítá u vás v prohlížeči a po zavření vše zapomene. Uložit může jen data nákupu, která sami opravíte, a jen když to povolíte. Seed, PIN ani podpis transakce nikdy nechce.'),
        h('p', {}, h('strong', {}, 'Trezor Suite'), ' hledá historii účtu na serveru Trezoru, stejně jako při běžném používání. Pokud v ní máte vlastní uzel, ptá se jeho.'),
        h('p', {}, h('strong', {}, 'CoinGecko'), ' uvidí vaši IP adresu a dotaz na kurzy všech podporovaných mincí. Které z nich máte, nepozná.')))),
    h('footer', {}, source()),
  ]));
}

const retryButton = () => retry && h('button', { className: 'quiet', onclick: () => connect(retry!.coin, true) }, 'Načíst vybrané účty znovu');
/** Chyba nesmí smazat mince, které už jsou načtené. */
function fail(message: string) {
  if (!wallets.size) return intro(undefined, message);
  notice = message; adding = false;
  render();
}
async function connect(next: Coin, again = false) {
  const previous = coin;
  try {
    if (!again || !retry) {
      retry = undefined;
      intro(`Vyberte účty v okně Trezor Suite (${COINS[next].name}).`);
      const accounts = await pickAccounts(next);
      if (!accounts.length) return fail('Nevybrali jste žádný účet.');
      retry = { coin: next, accounts };
    }
    const chosen = retry.accounts;
    const loaded: RawAccount[] = [];
    for (const [i, a] of chosen.entries()) {
      const label = chosen.length > 1 ? `Načítám účet ${i + 1} z ${chosen.length}` : 'Načítám účet';
      intro(`${label}.`);
      loaded.push(await loadAccount(next, a.path, (d, t) => intro(`${label}: ${d} z ${t} transakcí.`)));
    }
    const wallet = { movements: mergeAccounts(loaded, Date.now() / 1000), suspicious: !balanceMatches(loaded) };
    if (!wallets.size) {
      const saved = loadSaved();
      remember = saved !== undefined;
      Object.assign(boughtOn, saved);
    }
    wallets.set(next, wallet);
    coin = next; retry = undefined;
    start();
  } catch (e) {
    coin = wallets.size ? previous : next;
    fail(`Připojení se nepovedlo (${COINS[next].name}): ${e instanceof Error ? e.message : String(e)}`);
  }
}
function startDemo() {
  isDemo = true;
  for (const [c, movements] of demo(Date.now() / 1000)) wallets.set(c, { movements, suspicious: false });
  coin = 'btc';
  start();
}
function start() { notice = ''; adding = false; render(); if (typeof rate === 'string') void refreshRate(); }
function reset() {
  wallets.clear(); isDemo = adding = false; retry = undefined; notice = ''; open.clear(); remember = saveFailed = false;
  for (const k of Object.keys(boughtOn)) delete boughtOn[k];
  intro();
}
const lotsOf = (c: Coin) => buildHoldings(wallets.get(c)!.movements, boughtOn);

// ---------- Výsledek ----------
const worth = h('p', { className: 'worth' });
async function refreshRate() {
  rate = 'loading'; renderWorth();
  try { rate = await loadRates(); } catch { rate = 'failed'; }
  renderWorth();
}
function renderWorth() {
  if (!wallets.size) return;
  const { mature } = summarize(lotsOf(coin).lots, toDay(Date.now() / 1000));
  if (rate === 'loading' || !mature) return worth.replaceChildren();
  if (rate === 'failed') return worth.replaceChildren('Kurz se nepodařilo načíst. ', h('button', { className: 'link', onclick: refreshRate }, 'Zkusit znovu'));
  const czk = rate[coin];
  if (!czk) return worth.replaceChildren('Kurz není k dispozici.');
  worth.replaceChildren(`asi ${Math.round(mature / SATS * czk).toLocaleString('cs-CZ')} Kč podle `,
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
function lotRow(l: Lot, today: Day) {
  const ready = maturesOn(l.acquired);
  const input = h('input', { type: 'date', value: l.acquired, max: l.arrived, onchange: () => {
    if (input.value && input.value < l.arrived) boughtOn[l.txid] = input.value; else delete boughtOn[l.txid];
    if (remember) saveFailed = !save(boughtOn);
    // Až po přesunu fokusu, aby klávesnice nezůstala viset na smazaném poli.
    setTimeout(render);
  } });
  input.dataset['key'] = `date-${l.txid}`;
  return h('div', { className: 'coin' },
    h('div', {}, units(l.sats), h('small', {}, ready <= today ? 'bez daně' : `bez daně od ${date(ready)}`)),
    h('label', { className: 'field' }, boughtOn[l.txid] ? 'Koupeno (upraveno)' : 'Koupeno', input));
}

/** Nabídne se až ve chvíli, kdy je co ukládat. */
function rememberRow() {
  if (isDemo || (!remember && !Object.keys(boughtOn).length)) return false;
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
/** Jeden kalendář za všechny načtené mince dohromady. */
function downloadCalendar(today: Day) {
  const all = [...wallets.keys()].flatMap(c => lotsOf(c).lots).sort((a, b) => a.acquired.localeCompare(b.acquired));
  const { upcoming } = summarize(all, today);
  const url = URL.createObjectURL(new Blob([toCalendar(upcoming, new Date())], { type: 'text/calendar' }));
  h('a', { href: url, download: 'tri-roky.ics' }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

let adding = false;
const keyed = <T extends HTMLElement>(key: string, el: T): T => { el.dataset['key'] = key; return el; };
/** Přepínání načtených mincí a přidání další. */
function coinNav() {
  const rest = isDemo ? [] : COIN_LIST.filter(c => !wallets.has(c));
  const more = keyed('add', h('button', { className: 'add', onclick: () => { adding = !adding; render(); }, aria: { 'aria-expanded': String(adding) } }, adding ? 'Zavřít' : 'Přidat minci'));
  return h('nav', { className: 'coins', aria: { 'aria-label': 'Mince' } },
    ...COIN_LIST.filter(c => wallets.has(c)).map(c => {
      return keyed(`coin-${c}`, h('button', { onclick: () => { coin = c; notice = ''; open.clear(); render(); }, aria: c === coin ? { 'aria-current': 'true' } : {} }, ...coinLabel(c)));
    }), rest.length > 0 && more,
    adding && rest.length > 0 && h('div', { className: 'rest', aria: { role: 'group', 'aria-label': 'Kterou minci přidat' } },
      ...rest.map(c => h('button', { onclick: () => connect(c) }, ...coinLabel(c)))));
}

function render() {
  const wallet = wallets.get(coin);
  if (!wallet) return;
  const today = toDay(Date.now() / 1000);
  const { lots, incomplete } = lotsOf(coin);
  const s = summarize(lots, today);
  const next = s.upcoming[0];
  const key = (document.activeElement as HTMLElement | null)?.dataset?.['key'];

  const fill = h('i', {});
  fill.style.width = `${s.total ? s.mature / s.total * 100 : 0}%`;
  const hint = h('p', {}, 'Datum je den, kdy mince přišly do peněženky. Koupili jste je dřív? Opravte ho a schovejte si doklad o nákupu.');

  app.className = 'work';
  app.replaceChildren(...present([
    h('header', {}, h('span', {}, isDemo ? 'Ukázka se smyšlenými mincemi' : 'Můžu to utratit?'),
      h('button', { className: 'link', onclick: reset }, isDemo ? 'Ukončit' : remember ? 'Odpojit' : 'Odpojit a smazat')),
    coinNav(),
    !!notice && h('div', { className: 'error', aria: { role: 'alert' } }, h('p', {}, notice), retryButton()),
    h('section', { className: 'hero', aria: { 'aria-live': 'polite' } },
      h('h1', {}, 'Déle než tři roky držíte'),
      h('p', { className: `figure${s.mature ? '' : ' none'}${num(s.mature).length > 10 ? ' long' : ''}` }, num(s.mature), ' ', h('span', {}, coin.toUpperCase())),
      worth,
      h('div', { className: 'track', aria: { 'aria-hidden': 'true' } }, fill),
      h('p', { className: 'whole' }, !s.total ? `Na vybraných účtech teď žádný ${COINS[coin].name} není.`
        : s.mature === s.total ? 'To je všechno, co na účtech máte.' : `z celkových ${units(s.total)}`)),
    (incomplete || wallet.suspicious) && h('p', { className: 'warning', aria: { role: 'alert' } }, 'Historie účtů nesedí se zůstatkem, výsledek proto nemusí platit. Zkuste účty odpojit a načíst znovu.'),
    rememberRow(),
    !!next && h('section', { className: 'next' }, h('div', { className: 'heading' }, h('h2', {}, 'Kdy přibudou další'),
        h('button', { className: 'link', onclick: () => downloadCalendar(today) }, 'Přidat do kalendáře')),
      h('div', { className: 'rows' }, ...s.upcoming.map(g =>
        fold(`month-${g.month}`, '', g.lots.length === 1 ? date(g.from) : monthName(g.month), `+ ${units(g.sats)}`, hint.cloneNode(true), ...g.lots.map(l => lotRow(l, today)))))),
    h('section', { className: 'more' }, h('div', { className: 'rows' },
      s.matureLots.length > 0 && fold('mature', '', 'Mince starší tří let', units(s.mature), hint, ...s.matureLots.map(l => lotRow(l, today))),
      fold('how', '', 'Jak to počítáme', '',
        h('p', {}, 'U každé příchozí platby hlídáme, jestli od ní uplynuly víc než tři roky. Co jste z účtů odeslali, odečítáme vždy od nejstarších mincí.'),
        h('p', {}, 'Přesun mezi vybranými účty stáří nemění. Mince poslané z účtu, který jste nevybrali, vypadají jako nové, proto vyberte všechny.'),
        h('p', {}, 'Každá kryptoměna se počítá zvlášť. Směna jedné za druhou je prodej, u nově získané běží tři roky od začátku.'),
        (coin === 'zec' || coin === 'ltc') && h('p', {}, coin === 'zec' ? 'Stíněné (shielded) zůstatky aplikace nevidí. Zcash, který se z nich vrátí, vypadá jako nový.' : 'Zůstatky v rozšíření MWEB aplikace nevidí. Litecoin, který se z nich vrátí, vypadá jako nový.'),
        h('p', {}, 'Osvobození po třech letech platí pro příjmy do 40 milionů Kč ročně a ne pro krypto v obchodním majetku.')))),
    h('footer', {}, h('p', {}, 'Pokud jste stejnou kryptoměnu prodávali i odjinud, může být osvobozených mincí méně. Orientační výpočet podle § 4 odst. 1 písm. zk zákona o daních z příjmů, ne daňové poradenství.'), source()),
  ]));
  renderWorth();
  if (key) app.querySelector<HTMLElement>(`[data-key="${CSS.escape(key)}"]`)?.focus();
}

if (import.meta.env.MODE === 'demo') startDemo(); else intro();
