import '@fontsource-variable/instrument-sans';
import './style.css';
import { buildHoldings, maturesOn, summarize, toDay, type Day, type Lot, type Movement } from './holdings';
import { loadAccount, mergeAccounts, pickAccounts, totalBalance, type Account, type RawAccount } from './trezor';
import { COIN_LIST, COINS, format, MAIN_COINS, toNumber, type Coin } from './coins';
import { loadRates, type Rates } from './prices';
import { demo } from './demo';
import { forget, loadSaved, save } from './storage';
import { toCalendar } from './calendar';

// Vše žije jen v paměti stránky. Výjimkou jsou opravená data nákupu, pokud uživatel povolí jejich uložení.
const wallets = new Map<Coin, { movements: Movement[]; balance?: bigint }>();
let coin: Coin = 'btc';
let isDemo = false;
/** Účty vybrané v Suite, které se zatím nepodařilo načíst. */
let retry: { coin: Coin; accounts: Account[] } | undefined;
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
const units = (amount: bigint) => `${format(amount, coin)} ${COINS[coin].unit}`;
const date = (d: Day) => d.split('-').reverse().map(Number).join('. ');
const monthName = (m: string) => new Date(`${m}-15T12:00:00Z`).toLocaleDateString('cs-CZ', { month: 'long', year: 'numeric' });

/** Logo a název. Obrázek je jen ozdoba, čtečka obrazovky přečte název. */
const coinLabel = (c: Coin) => [h('img', { src: COINS[c].logo, alt: '', width: 20, height: 20 }), COINS[c].name];

const source = () => h('p', {}, 'Aplikace je open source. ',
  h('a', { href: 'https://github.com/cranycrane/dont-tax-bitcoin', target: '_blank', rel: 'noopener noreferrer' }, 'Zdrojový kód na GitHubu'));

let allCoins = false;
// ---------- Úvod ----------
function intro(status?: string, error?: string) {
  app.className = 'intro';
  app.replaceChildren(...present([
    h('h1', {}, 'Můžu to utratit?'),
    h('p', { className: 'lead' }, 'Zjistěte, kolik kryptoměn držíte déle než tři roky. Ty v Česku prodáte i utratíte bez daně.'),
    !status && import.meta.env.MODE !== 'demo' && h('fieldset', { className: 'pick' }, h('legend', {}, 'Začít s mincí'),
      ...(allCoins || !MAIN_COINS.includes(coin) ? COIN_LIST : MAIN_COINS).map(c => h('label', {}, h('input', { type: 'radio', name: 'coin', value: c, checked: c === coin, onchange: () => { coin = c; } }), h('span', {}, ...coinLabel(c)))),
      !allCoins && MAIN_COINS.includes(coin) && h('button', { type: 'button', className: 'more-coins', onclick: () => { allCoins = true; intro(status, error); app.querySelector<HTMLElement>('input[name=coin]:checked')?.focus(); } }, 'Další')),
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
      loaded.push(await loadAccount(next, a, (d, t) => intro(`${label}: ${d} z ${t} transakcí.`)));
    }
    const wallet = { movements: mergeAccounts(loaded, Date.now() / 1000), balance: totalBalance(loaded) };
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
  for (const [c, movements] of demo(Date.now() / 1000)) wallets.set(c, { movements });
  coin = 'btc';
  start();
}
function start() { notice = ''; adding = false; render(); if (typeof rate === 'string') void refreshRate(); }
function reset() {
  wallets.clear(); isDemo = adding = false; retry = undefined; notice = ''; open.clear(); remember = saveFailed = false;
  for (const k of Object.keys(boughtOn)) delete boughtOn[k];
  intro();
}
const today = () => toDay(Date.now() / 1000);
function lotsOf(c: Coin) {
  const { movements, balance } = wallets.get(c)!;
  return buildHoldings(movements, boughtOn, today(), balance);
}

// ---------- Výsledek ----------
const worth = h('p', { className: 'worth' });
async function refreshRate() {
  rate = 'loading'; renderWorth();
  try { rate = await loadRates(); } catch { rate = 'failed'; }
  renderWorth();
}
function renderWorth() {
  if (!wallets.size) return;
  const { mature } = summarize(lotsOf(coin).lots, today());
  if (rate === 'loading' || !mature) return worth.replaceChildren();
  if (rate === 'failed') return worth.replaceChildren('Kurz se nepodařilo načíst. ', h('button', { className: 'link', onclick: refreshRate }, 'Zkusit znovu'));
  const czk = rate[coin];
  if (!czk) return worth.replaceChildren('Kurz není k dispozici.');
  worth.replaceChildren(`asi ${Math.round(toNumber(mature, coin) * czk).toLocaleString('cs-CZ')} Kč podle `,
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
function lotRow(l: Lot, now: Day) {
  const ready = maturesOn(l.acquired);
  const { txid } = l;
  const title = h('div', {}, units(l.amount), h('small', {}, ready <= now ? 'bez daně' : `bez daně od ${date(ready)}`));
  if (!txid) return h('div', { className: 'coin' }, title, h('p', {}, 'původ neznáme'));
  const input = h('input', { type: 'date', value: l.acquired, max: l.arrived, onchange: () => {
    if (input.value && input.value < l.arrived) boughtOn[txid] = input.value; else delete boughtOn[txid];
    if (remember) saveFailed = !save(boughtOn);
    // Až po přesunu fokusu, aby klávesnice nezůstala viset na smazaném poli.
    setTimeout(render);
  } });
  input.dataset['key'] = `date-${txid}`;
  return h('div', { className: 'coin' },
    title,
    h('label', { className: 'field' }, boughtOn[txid] ? 'Koupeno (upraveno)' : 'Koupeno', input));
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
/** Jeden kalendář za všechny načtené mince dohromady. Bez těch neznámého původu, jejich datum se každý den posouvá. */
function downloadCalendar() {
  const all = [...wallets.keys()].flatMap(c => lotsOf(c).lots).filter(l => l.txid).sort((a, b) => a.acquired.localeCompare(b.acquired));
  const { upcoming } = summarize(all, today());
  const url = URL.createObjectURL(new Blob([toCalendar(upcoming, new Date())], { type: 'text/calendar' }));
  h('a', { href: url, download: 'tri-roky.ics' }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

let adding = false;
const keyed = <T extends HTMLElement>(key: string, el: T): T => { el.dataset['key'] = key; return el; };
/** Rozdíl do 0,1 % u EVM jsou drobnosti jako poplatky druhých vrstev; u bitcoinu a spol. má sedět přesně. */
function gapNote(gap: bigint, total: bigint) {
  const size = gap < 0n ? -gap : gap;
  if (!size || (COINS[coin].evm && size * 1000n <= total)) return false;
  return h('p', { className: gap > 0n ? 'warning mild' : 'warning', aria: { role: 'status' } }, gap > 0n
    ? `Historie nevysvětluje ${units(size)} ze zůstatku${COINS[coin].evm ? ', třeba odměny ze stakingu' : ''}. Počítáme je jako nové, osvobozených mincí tak může být víc.`
    : `V historii chybí odchozí platby za ${units(size)}. Odečetli jsme je od nejstarších mincí.`);
}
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
  const now = today();
  const { lots, gap } = lotsOf(coin);
  const s = summarize(lots, now);
  const next = s.upcoming[0];
  const key = (document.activeElement as HTMLElement | null)?.dataset?.['key'];

  const fill = h('i', {});
  fill.style.width = `${s.total ? Number(s.mature * 10_000n / s.total) / 100 : 0}%`;
  const hint = h('p', {}, 'Datum je den, kdy mince přišly do peněženky. Koupili jste je dřív? Opravte ho a schovejte si doklad o nákupu.');

  app.className = 'work';
  app.replaceChildren(...present([
    h('header', {}, h('span', {}, isDemo ? 'Ukázka se smyšlenými mincemi' : 'Můžu to utratit?'),
      h('button', { className: 'link', onclick: reset }, isDemo ? 'Ukončit' : remember ? 'Odpojit' : 'Odpojit a smazat')),
    coinNav(),
    !!notice && h('div', { className: 'error', aria: { role: 'alert' } }, h('p', {}, notice), retryButton()),
    h('section', { className: 'hero', aria: { 'aria-live': 'polite' } },
      h('h1', {}, 'Déle než tři roky držíte'),
      h('p', { className: `figure${s.mature ? '' : ' none'}${format(s.mature, coin).length > 10 ? ' long' : ''}` }, format(s.mature, coin), ' ', h('span', {}, COINS[coin].unit)),
      worth,
      h('div', { className: 'track', aria: { 'aria-hidden': 'true' } }, fill),
      h('p', { className: 'whole' }, !s.total ? `Na vybraných účtech teď žádné ${COINS[coin].unit} není.`
        : s.mature === s.total ? 'To je všechno, co na účtech máte.' : `z celkových ${units(s.total)}`)),
    gapNote(gap, s.total),
    rememberRow(),
    !!next && h('section', { className: 'next' }, h('div', { className: 'heading' }, h('h2', {}, 'Kdy přibudou další'),
        h('button', { className: 'link', onclick: () => downloadCalendar() }, 'Přidat do kalendáře')),
      h('div', { className: 'rows' }, ...s.upcoming.map(g =>
        fold(`month-${g.month}`, '', g.lots.length === 1 ? date(g.from) : monthName(g.month), `+ ${units(g.amount)}`, hint.cloneNode(true), ...g.lots.map(l => lotRow(l, now)))))),
    h('section', { className: 'more' }, h('div', { className: 'rows' },
      s.matureLots.length > 0 && fold('mature', '', 'Mince starší tří let', units(s.mature), hint, ...s.matureLots.map(l => lotRow(l, now))),
      fold('how', '', 'Jak to počítáme', '',
        h('p', {}, 'U každé příchozí platby hlídáme, jestli od ní uplynuly víc než tři roky. Co jste z účtů odeslali, odečítáme vždy od nejstarších mincí.'),
        h('p', {}, 'Přesun mezi vybranými účty stáří nemění. Mince poslané z účtu, který jste nevybrali, vypadají jako nové, proto vyberte všechny.'),
        h('p', {}, COINS[coin].evm ? 'Každá síť se počítá zvlášť, i když je na obou ETH. Směna za jinou kryptoměnu je prodej, u nově získané běží tři roky od začátku.' : 'Každá kryptoměna se počítá zvlášť. Směna jedné za druhou je prodej, u nově získané běží tři roky od začátku.'),
        COINS[coin].evm && h('p', {}, `Počítáme jen samotné ${COINS[coin].unit}, ne tokeny. Staking, most do jiné sítě a zabalení (WETH) vypadají jako odeslání. Když se mince vrátí, vypadají jako nové a datum nákupu si opravte.`),
        coin === 'zec' && h('p', {}, 'Stíněné (shielded) zůstatky aplikace nevidí. Zcash, který se z nich vrátí, vypadá jako nový.'),
        coin === 'ltc' && h('p', {}, 'Zůstatky v rozšíření MWEB aplikace nevidí. Litecoin, který se z nich vrátí, vypadá jako nový.'),
        h('p', {}, 'Osvobození po třech letech platí pro příjmy do 40 milionů Kč ročně a ne pro krypto v obchodním majetku.')))),
    h('footer', {}, COINS[coin].evm && h('p', {}, 'Tokeny, stablecoiny a mince ve stakingu tu nejsou.'), h('p', {}, 'Pokud jste stejnou kryptoměnu prodávali i odjinud, může být osvobozených mincí méně. Orientační výpočet podle § 4 odst. 1 písm. zk zákona o daních z příjmů, ne daňové poradenství.'), source()),
  ]));
  renderWorth();
  if (key) app.querySelector<HTMLElement>(`[data-key="${CSS.escape(key)}"]`)?.focus();
}

if (import.meta.env.MODE === 'demo') startDemo(); else intro();
