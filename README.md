# Můžu to utratit?

**Kolik krypta už můžete prodat bez daně?** Připojte Trezor a uvidíte jedno číslo: kolik držíte déle než tři roky. A k tomu dny, kdy přibude další.

### [Vyzkoušet na ukázce, i bez Trezoru](https://dont-tax-bitcoin.vercel.app)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/obrazky/vysledek-tmava.png">
  <img src="docs/obrazky/vysledek-svetla.png" width="560" alt="Ukázka výsledku: déle než tři roky držíte 0,12 BTC z celkových 0,28 BTC. Pod tím jsou data, kdy přibudou další.">
</picture>

## Proč na tom záleží

V Česku je prodej krypta po více než třech letech držení osvobozený od daně. Stejný prodej o pár týdnů dřív osvobozený být nemusí:

| Koupeno za 50 000 Kč, prodáno za 300 000 Kč | Daň |
|---|---|
| Držíte méně než tři roky | 37 500 Kč |
| Držíte déle než tři roky | **0 Kč** |

<sub>Zjednodušený příklad se sazbou 15 %, bez dalších nákladů. Osvobození má roční strop 40 milionů Kč a netýká se krypta v obchodním majetku.</sub>

Jenže kdo nakupuje postupně, má v peněžence mince různého stáří. Trezor ukáže zůstatek, ne to, kolik z něj už má tři roky za sebou.

## Co dostanete

- **Jedno číslo místo tabulky.** Kolik držíte déle než tři roky, po jednotlivých mincích.
- **Datum, na které se vyplatí počkat.** Kdy a kolik přibude, s možností uložit si termíny do kalendáře.
- **Opatrný výsledek.** Když historie nesouhlasí se zůstatkem, aplikace počítá v neprospěch výsledku a řekne vám to.
- **Opravu data.** Koupili jste na burze a do Trezoru poslali později? Zadáte skutečné datum nákupu.

## Komu ukážete své krypto

Nám ne. Nemáme server, registraci ani měření návštěvnosti.

- Výpočet běží ve vašem prohlížeči a po zavření stránky se zapomene. Uložit se dají jen opravená data nákupu, a to jen s vaším souhlasem.
- Aplikace jen čte. Nikdy nechce seed ani PIN a neumí nic odeslat.
- Historii účtů hledá Trezor Suite, stejně jako při běžném používání. S vlastním uzlem v Suite se ptá jeho.
- Nemusíte nám věřit. Kód je celý tady, [kdo přesně co uvidí](docs/soukromi.md) jsme sepsali a aplikaci si můžete [spustit sami](CONTRIBUTING.md).

## Co umí

| | |
|---|---|
| **Mince** | Bitcoin, Litecoin, Dogecoin, Bitcoin Cash, Zcash |
| **EVM sítě** | Ethereum, Arbitrum, Base, Optimism, Polygon, BNB Smart Chain, Avalanche, Ethereum Classic |
| **Tokeny** | přes tisíc známých tokenů včetně USDC a USDT, podvržené odliší podle adresy kontraktu |
| **Peněženka** | Trezor, v Chromu nebo jiném prohlížeči na Chromiu |

Nevyplní daňové přiznání a nenahradí poradce. Odpovídá na jednu otázku. Kde si zákonem nejsme jistí, třeba u stablecoinů, to [říkáme otevřeně](docs/vypocet.md).

## Hledáme první uživatele s Trezorem

Projekt je nový. Výpočet hlídají automatické testy, ale na skutečných peněženkách zatím ověřený není. Nejvíc pomůžete, když:

1. porovnáte výsledek se svou evidencí a [napíšete, co nesedí](https://github.com/cranycrane/dont-tax-bitcoin/issues/new/choose) (bez adres a částek),
2. řeknete, co vám chybí, třeba jiná peněženka než Trezor,
3. dáte hvězdičku, ať projekt najdou i ostatní.

Chcete přispět kódem? Začněte v [CONTRIBUTING.md](CONTRIBUTING.md).

---

**In English:** *Můžu to utratit?* ("Can I spend it?") shows Czech Trezor owners how much of their crypto they have held for over three years, which Czech law generally exempts from income tax. It runs entirely in the browser, with no account and no backend. The interface is in Czech.

Orientační výpočet, ne daňové poradenství. Licence [MIT](LICENSE). Projekt není spojený se společností Trezor. Loga patří příslušným projektům, [zdroje](CONTRIBUTING.md#loga-a-seznam-tokenů).
