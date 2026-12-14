# Auto Mikulski

Pliki HTML i skompresowane zasoby są gotowe do publikacji statycznej. Do wprowadzania zmian użyj Node.js 22 lub nowszego i npm.

- Wspólny formularz zmieniaj w `partials/valuation-form.html`, a potem uruchom `node scripts/sync-forms.mjs`.
- Po zmianie `assets/site.css`, `assets/site.js` lub `assets/valuation.js` uruchom `node scripts/build-assets.mjs`. Skrypt korzysta z esbuild 0.25.12 przez npx. Można wskazać lokalny program tej samej wersji przez `AUTO_MIKULSKI_ESBUILD`.
- Zapisz w tym samym commicie źródła, wygenerowane pliki `*.min.*` i nowe odnośniki w HTML. Walidator sprawdza ich wersje bez dostępu do sieci.

## Weryfikacja

```sh
node scripts/validate-site.mjs
for file in scripts/test-*.mjs; do node "$file" || exit 1; done
node scripts/test-contact-analytics.mjs --minified
```

W trybie domyślnym formularz przygotowuje treść lokalnie. Wiadomość wysyła klient w wybranej aplikacji. Przygotowanie treści lub kliknięcie kontaktu nie potwierdza doręczenia.
