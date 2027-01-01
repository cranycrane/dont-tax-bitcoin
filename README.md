# Můžu to utratit?

Ukáže, kolik kryptoměn na Trezoru držíte déle než tři roky, a kdy dozraje zbytek. Umí Bitcoin, Litecoin, Dogecoin, Bitcoin Cash, Zcash a hlavní mince EVM sítí: Ethereum, Arbitrum, Base, Optimism, Polygon, BNB Smart Chain, Avalanche a Ethereum Classic. Na EVM sítích ukáže i tokeny a stablecoiny. Běží celé v prohlížeči, nemá vlastní server a bez souhlasu nic neukládá.

> Orientační výpočet, ne daňové poradenství. Pravidla a testy v `test/holdings.test.ts` nechte před zveřejněním zkontrolovat daňovým poradcem.

## Spuštění

```sh
npm install
npm run dev       # http://localhost:5173
npm test
npm run build     # statické soubory v dist/
```

Potřebujete Chrome nebo jiný prohlížeč založený na Chromiu, případně spuštěnou aplikaci Trezor Suite. Soubor `index.html` neotvírejte přímo z disku, Trezor Connect potřebuje webovou adresu.

Před zveřejněním nastavte v souboru `.env` údaje, které uživateli ukáže Trezor Suite:

```
VITE_CONTACT_EMAIL=vas@email.cz
VITE_APP_URL=https://vase-adresa.cz
```

Hostingu nenastavujte `Cross-Origin-Opener-Policy: same-origin`, jinak se přeruší spojení s oknem Trezor Suite. Použijte `same-origin-allow-popups`.

## Jak to funguje

1. `selectAccount`: uživatel vybere účty v Trezor Suite. Od Connect 10 už `getAccountInfo` účet samo nevybírá.
2. `getAccountInfo` s `details: 'txs'` po stránkách načte historii.
3. `src/trezor.ts` spojí účty podle txid, takže přesun mezi nimi stáří mincí nemění.
4. `src/holdings.ts` přehraje historii metodou FIFO a rozdělí mince podle toho, kdy uplynou víc než tři roky.

| Soubor | Co dělá |
|---|---|
| `src/holdings.ts` | výpočet stáří mincí, bez sítě a bez DOM |
| `src/coins.ts` | podporované mince |
| `src/tokens.ts` | rozpoznání tokenů podle kontraktu, stablecoiny |
| `src/generated/` | seznam kontraktů a loga, vytvoří `npm run tokens` |
| `src/trezor.ts` | Trezor Connect 10, jen čtení |
| `src/prices.ts` | aktuální kurzy z CoinGecko, jen pro přepočet na koruny |
| `src/storage.ts` | opravená data nákupu v localStorage, jen se souhlasem |
| `src/calendar.ts` | termíny do kalendáře (.ics), bez částek |
| `src/main.ts` | rozhraní |

## Soukromí

- **Trezor Suite** dostane dotaz na historii účtu a hledá ji na svém serveru, nebo ve vlastním uzlu, pokud ho uživatel v Suite pro počítač nastavil.
- **CoinGecko** uvidí IP adresu a dotaz na kurzy všech podporovaných mincí a 32 nejznámějších tokenů najednou, takže nepozná, které uživatel drží. Bezklíčové API má nízký sdílený limit a CoinGecko ho nedoporučuje pro produkci. Odkaz na zdroj v rozhraní ponechte.
- **Prohlížeč** uloží ID transakcí a opravená data nákupu, jen když to uživatel zapne. Vypnutím se smažou.
- **Kalendář** neobsahuje částky, protože se obvykle synchronizuje do cloudu.
- Sestavená verze má CSP, která jiná spojení ze skriptů blokuje.

## Předpoklady k ověření

- FIFO přes všechny připojené účty dohromady, každá kryptoměna zvlášť.
- Datum nabytí je den příchodu do peněženky, dokud ho uživatel neopraví.
- Prodeje mimo připojené účty aplikace nezná; mohly spotřebovat nejstarší mince.
- Stíněný Zcash a litecoin v MWEB aplikace nevidí. Po návratu na běžnou adresu vypadají jako nové.
- Výsledek se srovnává se skutečným zůstatkem, vždy v neprospěch uživatele: nevysvětlený přebytek je dnes nabytý, chybějící částka se odečte od nejstarších mincí.
- EVM: každá síť i každý token se počítá zvlášť, i když jde o stejný token na jiné síti. NFT se vynechávají. Staking, mosty a zabalení (WETH) vypadají jako odeslání a návrat jako nové nabytí.
- Tokeny se poznají jen podle adresy kontraktu. Co není v seznamu, aplikace označí jako neznámé, protože název si podvodný token může zvolit libovolně. U méně známých tokenů nezobrazuje kurz.
- Směna tokenu za jiný je nové nabytí.
- Stablecoiny: elektronické peněžní tokeny zákon vylučuje z limitu 100 000 Kč (§ 4 odst. 1 písm. zj), u tříletého testu (písm. zk) takovou výjimku nemá. Finanční správa to výslovně nepotvrdila.
- Neřeší limit 100 000 Kč ročně, strop 40 mil. Kč, obchodní majetek ani dědictví.

Loga mincí pocházejí z balíčku [cryptocurrency-icons](https://github.com/spothq/cryptocurrency-icons) (CC0) a z [web3icons](https://github.com/0xa3k5/web3icons) (MIT), odkud je i většina seznamu kontraktů. Patří příslušným projektům.

Licence MIT. Projekt není spojený se společností Trezor.
