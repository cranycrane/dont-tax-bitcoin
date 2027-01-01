# Jak přispět

Nejcennější je zpráva od někoho, kdo aplikaci zkusil se skutečným Trezorem. Do issues prosím **nikdy nepište adresy, xpub, ID transakcí ani skutečné částky**, jsou veřejné.

## Spuštění

```sh
npm install
npm run dev       # http://localhost:5173
npm test
npm run build     # statické soubory v dist/
```

Potřebujete Chrome nebo jiný prohlížeč na Chromiu, případně spuštěnou aplikaci Trezor Suite. Soubor `index.html` neotvírejte přímo z disku, Trezor Connect potřebuje webovou adresu.

## Kde co je

| Soubor | Co dělá |
|---|---|
| `src/holdings.ts` | výpočet stáří mincí, bez sítě a bez DOM |
| `src/trezor.ts` | Trezor Connect 10, jen čtení |
| `src/coins.ts` | podporované mince |
| `src/tokens.ts` | rozpoznání tokenů podle kontraktu, stablecoiny |
| `src/generated/` | seznam kontraktů a loga, vytvoří `npm run tokens` |
| `src/prices.ts` | kurzy z CoinGecko, jen pro přepočet na koruny |
| `src/storage.ts` | opravená data nákupu v localStorage, jen se souhlasem |
| `src/calendar.ts` | termíny do kalendáře (.ics), bez částek |
| `src/main.ts` | rozhraní |

`selectAccount` nechá uživatele vybrat účty v Trezor Suite a `getAccountInfo` po stránkách načte historii. Od Connect 10 už `getAccountInfo` účet samo nevybírá.

## Zásady

- Aplikace odpovídá na jednu otázku: kolik držím déle než tři roky. Ostatní daňové výpočty sem nepatří.
- Žádný vlastní server, žádné měření, žádné podepisování transakcí.
- Nové spojení ven jen s dobrým důvodem a se zápisem do [docs/soukromi.md](docs/soukromi.md).
- Změna výpočtu potřebuje test a popis v [docs/vypocet.md](docs/vypocet.md).

## Vlastní nasazení

Údaje, které uživateli ukáže Trezor Suite, nastavte v souboru `.env`:

```
VITE_CONTACT_EMAIL=vas@email.cz
VITE_APP_URL=https://vase-adresa.cz
```

Hostingu nenastavujte `Cross-Origin-Opener-Policy: same-origin`, jinak se přeruší spojení s oknem Trezor Suite. Použijte `same-origin-allow-popups`. Bezklíčové API CoinGecko má nízký sdílený limit a není určené pro velký provoz. Odkaz na zdroj v rozhraní ponechte. V `index.html` změňte adresu pro náhled při sdílení.

## Loga a seznam tokenů

Loga mincí pocházejí z [cryptocurrency-icons](https://github.com/spothq/cryptocurrency-icons) (CC0) a z [web3icons](https://github.com/0xa3k5/web3icons) (MIT), odkud je i většina seznamu kontraktů. Patří příslušným projektům.
