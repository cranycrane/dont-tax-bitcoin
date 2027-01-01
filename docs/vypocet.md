# Jak se to počítá a co nevíme

Orientační výpočet, ne daňové poradenství. Pravidla zatím nezkontroloval daňový poradce.

## Postup

1. Všechny připojené účty jedné mince se spojí. Přesun mezi nimi stáří mincí nemění.
2. Historie se přehraje metodou FIFO: nejdřív se utrácejí nejstarší mince.
3. Datum nabytí je den příchodu do peněženky, dokud ho neopravíte.
4. Mince se počítá jako osvobozená, až když uplyne víc než tři roky.
5. Výsledek se srovná se skutečným zůstatkem. Nevysvětlený přebytek bereme jako nabytý dnes, chybějící částku odečteme od nejstarších mincí.

Každá mince, síť i token se počítá zvlášť, i když jde o stejný token na jiné síti. Směna je nové nabytí.

## Co aplikace nevidí

- Prodeje mimo připojené účty. Mohly spotřebovat nejstarší mince.
- Mince ve stakingu, půjčkách a jiných kontraktech. Po návratu vypadají jako nové, stejně jako po mostu nebo zabalení (WETH).
- Stíněný Zcash a litecoin v MWEB.
- NFT vynechává. Tokeny mimo seznam označí jako neznámé, protože název si podvodný token může zvolit libovolně.

## Co neřeší

- Osvobození pro prodeje do 100 000 Kč ročně.
- Roční strop osvobození 40 milionů Kč.
- Obchodní majetek a dědictví.

## Kde je výklad nejistý

**Stablecoiny.** Elektronické peněžní tokeny zákon vylučuje z osvobození do 100 000 Kč (§ 4 odst. 1 písm. zj). U tříletého osvobození (písm. zk) jsme takovou výjimku v textu nenašli, některé zdroje ale uvádějí, že se na stablecoiny nevztahuje, a Finanční správa to výslovně nerozhodla. Aplikace je počítá a upozorňuje na to.

Našli jste chybu? [Napište nám](https://github.com/cranycrane/dont-tax-bitcoin/issues/new/choose), nejlépe s odkazem na zákon nebo výklad.
