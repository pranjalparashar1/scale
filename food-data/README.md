# Food tables

Built by a script from the sources below; don't edit them by hand. Values are per 100 g. A new build gets a new number in its file name, here, in `food-table.js` and in `DATA_CACHE` in `sw.js`.

| File | Columns, separated by tabs | Source |
| :--- | :--- | :--- |
| `usda-2.txt` | name, kcal, protein, grams of a usual amount, a portion's word, grams of one portion where that is another | [USDA FoodData Central](https://fdc.nal.usda.gov/), public domain |
| `packets-2.txt` | barcode, name, kcal, protein, grams in a serving | [Open Food Facts](https://world.openfoodfacts.org/), products sold in India |

`packets-2.txt` is a database derived from Open Food Facts and is made available under the [Open Database Licence 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Its individual contents are under the [Database Contents Licence](https://opendatacommons.org/licenses/dbcl/1-0/). Entries whose calories don't fit their protein, carbohydrates and fat were left out, and in `packets-2.txt` also 139 whose calories are far too few for what their name says they are, such as jaggery with 20 kcal in 100 g.
