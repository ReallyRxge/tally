# Tally

Gym log, food diary and calorie plan in one web app. No account, no build step, works offline once opened.

## Run it

- **On this computer:** `python3 -m http.server 8000` in this folder, then open http://localhost:8000.
- **With GitHub Pages:** Settings > Pages > Deploy from a branch > `main`, `/ (root)` > Save. The address is https://reallyrxge.github.io/tally/ after a minute or two.
- **As an app on your phone:** put this folder on any static host with HTTPS (Netlify Drop, GitHub Pages, Cloudflare Pages), open the address on your phone, then Share > Add to Home Screen (iPhone) or Install app (Android). The camera needs HTTPS.

Records are kept in the browser on that device. Use Settings > Save a backup file to move them.

## AI coach

Hosted as a Claude artifact, the coach uses your own Claude account and needs no key. Anywhere else, open Coach > settings and paste an API key from the Claude Console (https://platform.claude.com/settings/keys). The key stays in that browser and is left out of backups. Set a monthly spending limit on it.

When you finish a workout the app sets the next load for each exercise with fixed rules (`nextTarget` in `js/calc.js`), then the coach writes short feedback. Turn the written part off under Settings > Coach feedback after each workout.

Each question, and each piece of feedback, sends a summary of recent workouts, plan, body weight and food diary to Claude. The default model needs 30-day data retention on the API account. If its safety filter declines a question, the request falls back to another Claude model automatically.

## Layout

| Path | What it holds |
|---|---|
| `js/data.js` | Exercises, training plans, everyday foods. Edit plans here. |
| `js/calc.js` | Calorie plan, strength maths, CSV imports. No page code. |
| `js/store.js` | Saving, and sync when hosted as a Claude artifact |
| `js/food.js` | Food search, barcode lookup, camera scanner |
| `js/coach.js` | AI coach: what it is told, how it asks Claude, chat screen |
| `js/train.js`, `js/eat.js`, `js/core.js`, `js/app.js` | Screens and shared interface |
| `data/` | Food tables. `uk/NN.csv` holds barcodes ending in NN. |
| `sw.js` | Offline support. Bump `V` after changing any file. |

Tests: `node --test tests/calc.test.js`

## Refresh the food data

```
curl -s https://openfoodfacts-ds.s3.eu-west-3.amazonaws.com/en.openfoodfacts.org.products.csv.gz | gzip -dc | python3 tools/filter_uk.py > uk.tsv
npm pack tempo-food-db && tar xzf tempo-food-db-*.tgz
python3 tools/build_foods.py uk.tsv package/data/tempolife-foods.json data
```

## Credits

- Product data: Open Food Facts contributors, Open Database Licence (ODbL) 1.0. The tables in `data/uk` and `data/popular.csv` are derived from it and stay under the same licence.
- Generic foods: Food nutrition data from TempoLife (tempolife.app), CC-BY-4.0, mostly USDA SR Legacy (public domain).
- Barcode reading: ZXing for JavaScript, Apache-2.0. Coach: Anthropic TypeScript SDK 1.25.0, Apache-2.0, bundled as `vendor/anthropic.min.js`. Typeface: Archivo, SIL Open Font Licence.

## Version and updates

For each release, raise `APP_VERSION` in `js/core.js` and `V` in `sw.js` together. The number shows at the bottom of Settings. Open copies check for a new version when opened, when brought back to the front and every minute, then switch by themselves once nothing would be interrupted (`Update` in `js/app.js`).

## Meal plan and shared foods

`js/shop.js` is the person's own shopping list. They type anything, tick it off, and can copy the meal plan's week into it.

`js/meals.js` holds the supermarket products and recipes. It is made by `tools/build_meals.py`, so edit that and run it again. Recipes are halal and leave out milk, soya and red meat; ready-made protein shakes and bars may contain milk protein, whey or soya, but never gelatine or collagen. Chicken comes only from halal brands; Aldi's meals use fish and eggs.

## Exercise demonstrations

Most are illustrations in `demo/`, fading between start and finish: [Exercise data by RepDB (repdb.co)](https://repdb.co), used under their free licence for this app only, so do not reuse them as a dataset. The seven they do not show are our own drawings: `js/demos.js` holds the positions and `js/demo.js` draws and moves them. Demonstrations show only when adding or replacing exercises in a plan.

"Share with everyone" on a new food sends it to Open Food Facts with the person's own free account. It needs a barcode, never overwrites a complete entry, and works in the hosted website version only. The sign-in is kept in that browser and is left out of backups.

## Calories from a photo

`js/snap.js` shrinks a photo on the device and asks Claude, with the person's own coach key, for the foods, weights and nutrition. The result is an estimate that they check and edit before it is logged. The photo is not kept. Hosted website version only.

The food form can also read a photo of a nutrition label the same way. It copies only the printed figures, takes them per 100 g, per 100 ml or for one portion as the label shows them, leaves unreadable ones blank and warns when they do not add up. Nothing is saved until the person presses Save. A food whose portion has no printed weight, such as a coffee size, is logged by the portion. Amounts can also be typed in ounces, spoons, cups and other units; for foods not sold by volume, 1 ml counts as 1 g.

## Takeaways

`data/takeaway.csv` holds portions from Nando's, Pepe's Piri Piri, KFC, Domino's, Greggs, Subway and Burger King in the UK, copied from the figures each chain publishes. `tools/takeaways.py` rebuilds it and lists its sources. Items with no published figures are left out, not estimated. The chains are not connected with Tally. Their names are used only to say whose food it is.
