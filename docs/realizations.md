# Dodawanie prawdziwych realizacji

Dane rzeczywistych zakupów i odbiorów są w `data/realizations.json`. Przy pustej liście nie widać sekcji ani linków do galerii. Trzy ilustracje oferty pozostają odrębnymi materiałami.

Właściciel może przekazać zdjęcia wraz z marką, modelem, miastem, rodzajem usługi i krótkim opisem odbioru. Nie musi samodzielnie edytować JSON. Na podstawie zatwierdzonych materiałów można przygotować kolejny przegląd na gałęzi roboczej.

## Dane jednego rzeczywistego wpisu

| Pole | Wymaganie |
| --- | --- |
| `id` | Unikalny identyfikator: małe litery, cyfry i pojedyncze łączniki. Bez numeru rejestracyjnego i danych klienta. |
| `brand`, `model` | Rzeczywiste dane samochodu. |
| `year` | Opcjonalna liczba całkowita; nie zgadywać rocznika. |
| `city` | Rzeczywista miejscowość; dla wyświetlenia lokalnego dokładnie taka sama nazwa jak w `data-page-city` danej strony. |
| `condition` | Potwierdzony stan dopasowany do nagłówka, np. „po kolizji”. |
| `engine` | Opcjonalna wersja silnikowa. |
| `teaser` | Krótka zapowiedź na główną. Link prowadzi do opisu w mieście, jeśli istnieje pasująca podstrona. |
| `tipTitle`, `tip` | Opcjonalne pytanie i praktyczna wskazówka związana z konkretnym przypadkiem. Wypełnij oba pola lub je pomiń. |
| `description` | Rzeczywisty przebieg odbioru, bez adresu klienta, numerów dokumentów i danych osobowych. |
| `service` | `skup` albo `demontaz`, zgodnie z wykonaną usługą. Osobny transport nie jest oferowaną usługą. `demontaz` jest opisany jako organizacja przekazania do stacji. |
| `photos` | Od 1 do 5 obiektów `src`, `alt`. Lokalne JPG/JPEG/PNG/WebP w `/assets/realizations/`. Wpisz wymiary oryginalnego pliku publicznego w `width` i `height`. Pole `webp` może wskazywać lżejszą kopię. |
| `approvedForPublication` | `true` dopiero po potwierdzeniu autentyczności i praw do publikacji. |
| `platesAndPersonalDataChecked` | `true` dopiero po rzeczywistym sprawdzeniu tablic, dokumentów, osób, oznaczeń i metadanych plików. Samo pole nie wykonuje anonimizacji. |

Walidator sprawdza wymagane dane, długości, zakres roku, identyfikatory, brak duplikatów, dozwolone ścieżki i istnienie lokalnych obrazów. Treści są escapowane przy generowaniu HTML. Nie potrafi ocenić praw do fotografii, autentyczności opisu ani odnaleźć tablic na zdjęciu — to wymaga sprawdzenia materiałów.

## Procedura przygotowania

1. Potwierdzić prawdziwą usługę, miejscowość, zgodę na publikację i prawa do zdjęć. Nie przejmować zdjęć klientów ani cudzych fotografii z Map Google bez właściwej podstawy.
2. Przygotować kopie zdjęć do strony. Usunąć/zanonimizować dane identyfikujące, sprawdzić metadane, zachować oryginały poza publicznym repozytorium. Nadać nazwy bez danych osobowych i tablic.
3. Dodać zatwierdzone pliki do `assets/realizations/` i dane wpisu do tablicy `items` w `data/realizations.json`, zachowując `version: 1`.
4. Uruchomić generowanie i kontrolę:

```sh
node scripts/render-realizations.mjs
node scripts/validate-site.mjs
node scripts/test-realizations.mjs
git diff --check
```

5. Sprawdzić obrazy, kadrowanie, opisy, kolejność i przewijanie galerii w podglądzie desktopowym oraz na telefonie. Sprawdzić również przejście do wyceny z odpowiednią usługą oraz adres z parametrami kampanii.
6. Przedstawić zmiany do akceptacji. Nie scalać z `main` i nie publikować bez zgody.

## Wyświetlanie

Najświeższe zgłoszenia dopisuj na początku listy. Strona główna pokazuje jedną kartę. W /realizacje/ są wszystkie zatwierdzone zakupy. Strona miasta zachowuje wszystkie lokalne wpisy, aby linki z wcześniejszych postów nadal działały. Jeśli w szablonie jest para znaczników `featured-realization:start/end`, pierwszy wpis pojawia się osobno. Pozostałe trafiają do sekcji `realizations:start/end`. Podstrony bez wyróżnienia pokazują wszystkie swoje karty w galerii.

Link z wizytówki prowadzi do kotwicy `#realizacja-<id>` na stronie miasta. Nie zmieniaj identyfikatora po publikacji. Parametry UTM umieść przed kotwicą. Do mapy witryny wpisuj wyłącznie adresy kanoniczne i aktualizuj `lastmod` tylko na zmienionych stronach.

Przed dodaniem wpisu w Google upewnij się, że strona, kotwica i publiczny JPG już działają. Zachowaj potwierdzenie treści, zdjęcia oraz miejsca zakupu. Post powstaje osobno od wdrożenia strony.
