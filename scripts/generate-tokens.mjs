/**
 * Vytvoří src/generated z metadat @web3icons (MIT): npm run tokens
 *  - contracts.json: známé kontrakty na našich sítích, adresa -> [symbol, název, id na CoinGecko], podle velikosti
 *  - top.ts: nejznámější tokeny s logem; jen na ně se ptáme na kurz, a to vždy na všechny najednou
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { tokens } from '@web3icons/common';

const NETWORKS = { eth: 'ethereum', arb: 'arbitrum-one', base: 'base', op: 'optimistic-ethereum', pol: 'polygon-pos', bsc: 'binance-smart-chain', avax: 'avalanche', etc: 'ethereum-classic' };
// Přemostěné verze, které v metadatech chybí. Ověřeno proti veřejným seznamům tokenů.
const EXTRA = JSON.parse(readFileSync(new URL('./extra-tokens.json', import.meta.url)));
const NATIVE = '0x0000000000000000000000000000000000001010'; // POL se na Polygonu hlásí i jako token

const ranked = [...tokens].filter(t => t.addresses && !Array.isArray(t.addresses)).sort((a, b) => (a.marketCapRank || 1e9) - (b.marketCapRank || 1e9));
const contracts = {};
for (const [coin, platform] of Object.entries(NETWORKS)) {
  contracts[coin] = {};
  for (const t of ranked) {
    const a = t.addresses[platform]?.toLowerCase();
    if (a && /^0x[0-9a-f]{40}$/.test(a) && a !== NATIVE) contracts[coin][a] ??= [t.symbol.toUpperCase(), t.name, t.id];
  }
  for (const [a, entry] of Object.entries(EXTRA[coin] ?? {})) contracts[coin][a.toLowerCase()] ??= entry;
}
writeFileSync(new URL('../src/generated/contracts.json', import.meta.url), JSON.stringify(contracts));

const onOurs = new Set(Object.values(contracts).flatMap(c => Object.values(c).map(e => e[2])));
const top = [];
for (const t of ranked) {
  if (top.length === 32) break;
  if (!onOurs.has(t.id) || !t.marketCapRank) continue;
  const symbol = t.filePath.split(':')[1];
  let svg;
  try { svg = (await import(`@web3icons/core/svgs/tokens/background/${symbol}.svg.js`)).default; } catch { continue; }
  if (typeof svg !== 'string' || svg.length > 4000 || /<script|href=|url\(http/i.test(svg)) continue;
  top.push([t.id, svg]);
}
writeFileSync(new URL('../src/generated/top.ts', import.meta.url),
  `// Generováno: npm run tokens\n/** id na CoinGecko -> logo (SVG) */\nexport const TOP: Record<string, string> = ${JSON.stringify(Object.fromEntries(top), null, 1)};\n`);
console.log(Object.fromEntries(Object.entries(contracts).map(([c, v]) => [c, Object.keys(v).length])), top.map(t => t[0]).join(' '));
