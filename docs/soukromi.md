# Kdo co uvidí

| Kdo | Co vidí |
|---|---|
| **Tato aplikace** | Historii účtů, které vyberete. Jen v paměti vašeho prohlížeče, po zavření stránky zmizí. |
| **Trezor Suite** | Dotaz na historii účtu. Hledá ji na serveru Trezoru, nebo ve vašem vlastním uzlu, pokud ho máte v Suite pro počítač nastavený. |
| **CoinGecko** | Vaši IP adresu a dotaz na kurzy. Ptáme se vždy na všechny podporované mince a 32 nejznámějších tokenů najednou, takže nepozná, co držíte. |
| **Hosting (Vercel)** | Vaši IP adresu a to, že jste stránku otevřeli, jako u každého webu. Seznam tokenů se stahuje vždy celý. |
| **Kalendář** | Jen termíny, bez částek, protože se obvykle synchronizuje do cloudu. |

- Do prohlížeče se uloží jen ID transakcí a opravená data nákupu, a to až po vašem souhlasu. Vypnutím se smažou.
- Aplikace nikdy nechce seed, PIN ani podpis transakce.
- Sestavená verze má pravidla CSP, která skriptům dovolí spojení jen s Trezorem a CoinGecko. Najdete je ve [vite.config.ts](../vite.config.ts).
