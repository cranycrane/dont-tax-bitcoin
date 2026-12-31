import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Stránka smí mluvit jen s Trezor Suite a se zdrojem kurzu. Nikam jinam.
const CSP = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "font-src 'self'",
  "img-src 'self' data:",
  "connect-src https://api.coingecko.com ws://127.0.0.1:21335",
  'frame-src https://suite.trezor.io',
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

export default defineConfig(({ mode }) => ({
  base: './',
  // Písmo jako soubor; vložené přes data: by zakázala CSP. Ukázka je naopak jeden soubor.
  build: { assetsInlineLimit: mode === 'demo' ? 100_000_000 : 0 },
  plugins: mode === 'demo'
    ? [viteSingleFile()]
    : [{
        name: 'csp',
        apply: 'build' as const,
        transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' as const }],
      }],
  // Popup Trezor Suite potřebuje zachovaný window.opener.
  server: { port: 5173, headers: { 'Cross-Origin-Opener-Policy': 'same-origin-allow-popups' } },
  preview: { headers: { 'Cross-Origin-Opener-Policy': 'same-origin-allow-popups' } },
}));
