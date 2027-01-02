# The Earth and its time: what is known, and from where

## Maps
| Time | Source | How sure |
|---|---|---|
| 0-540 million years, every 5 | PALEOMAP PaleoDEMs, Scotese & Wright 2018, doi 10.5281/zenodo.5460860, CC BY 4.0 | published reconstructions; heights are estimates |
| 20 thousand years ago | the map of today with the sea 120 m lower; the sheets of ice are ellipses laid by hand after their known borders | rounded |
| 550-1800 million years | pieces of crust from the model of Cao et al. 2024 (GPlates Web Service, `cao2024`), CC BY 4.0. Heights and shores are drawn by us from the distance to the edge | משוער |
| before 1800 | small lands around the oldest known cratons, placed by hand. An idea, not a map | משוער, said on the cards |
| Where places of today lay | `reconstruct/reconstruct_points` of the same service: `paleomap` (Scotese 2016) to 540, `cao2024` before | the two models do not agree exactly at 540-550 |

Deserts, forests and ice are not in those maps. They are worked out from latitude, height, and the winds over the land (`src/planet/winds.ts`), so they are **משוער**. Compared by eye with today: Sahara, Arabia, Gobi, Australia, Kalahari, Amazon, taiga and tundra fall in their places; the far north of Canada gets a little too much ice.

## Warmth of the whole Earth (`climate.ts`)
Scotese, Song, Mills & van der Meer 2021, Earth-Science Reviews 215, 103503 (their text gives: today 14.5; Cenomanian-Turonian 28; late Maastrichtian 21; 128-118 million years ago 22 and then 19; Jurassic and Early Cretaceous 17.5 on the average; Devonian 18.7 and 21.2; Permo-Carboniferous low 13; polar ice below 18). Other points are read between these, rounded. Last glacial maximum about 6 degrees colder than today (Tierney et al. 2020). Before 540 million years ago: guesses, marked so.

## Oxygen
Mills, Krause, Jarvis & Cramer 2023, Annual Review of Earth and Planetary Sciences 51: Cambrian 5-10 %, Devonian 15-20 %, above 25 % in the Permo-Carboniferous. Great Oxidation about 2.45-2.3 billion years ago. Between: estimates.

## Dates
International Chronostratigraphic Chart (ICS, 2024), rounded to whole million years. Snowball Earth 717-660 and about 650-635 million years ago: whether the sea at the equator froze over is still argued, and said so.
Moments with an argument about them are marked `sure: false` in `src/planet/time.ts` and get a line "משוער" on the card.
