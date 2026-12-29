<img src="assets/icon.png" width="96" align="right" alt="">

# Vaal Scales

A price check overlay for **Path of Exile 2**, written from scratch with a look that fits the game.

| Price check | Item Codex | Exchange Rates |
| --- | --- | --- |
| ![Price check](docs/price-check.png) | ![Item Codex](docs/codex.png) | ![Exchange Rates](docs/rates.png) |

The listings in the first screenshot are sample data.

## Features

- **Price check** (`Ctrl+D` over an item): picks the important mods, searches the official trade site and shows a price range. Suspiciously cheap listings are marked and left out.
- **What does this do?** (`Ctrl+Shift+W` over an item): opens the item's wiki page in the Codex, with its effect, where it drops and a link to the full page.
- **Item Codex** (`Ctrl+Shift+F`): search by name, base type or mod text to see stats, where an item drops, and recipes.
- **Exchange Rates** (`Ctrl+Shift+E`): converter and price list for currency, runes, essences, omens and more.
- **Settings** (`Ctrl+Alt+Shift+D`): language (English, Turkish), league, hotkeys, listing type and mod tolerance.

The app waits in the system tray. Click its icon to use the Codex and rates while the game is closed.

## Requirements

- Windows 10 or 11, 64-bit
- The game client set to **English**, in **windowed fullscreen**
- If the game runs as administrator, this app has to as well

## Build

Needs [Node.js](https://nodejs.org) 22 or newer.

```sh
npm install
npm start          # run the overlay
npm run demo       # try it without the game
npm test
npm run typecheck
npm run dist       # build the installer into dist/
```

On Windows you can also double-click `Test.cmd` to build and start the app without installing it.

The installer is not code signed, so Windows SmartScreen may warn about an unknown publisher.

## What it does and does not do

- It does not read game memory, and it does not automate buying or messaging.
- The only keys it sends to the game are the client's own copy shortcut (`Ctrl+Alt+C`).
- It needs no login. It contacts pathofexile.com, poe.ninja and poe2wiki.net, and keeps settings and cached data on your computer.
- The trade site API is undocumented and may change. Prices are estimates from current listings, not sales.

## Project layout

- `src/core`: item parser, mod matching, queries, price summary, rate limiter, wiki parser, translations (no Electron, tested)
- `src/main`: windows, hotkeys, clipboard, tray, API clients
- `src/renderer`: interface
- `tools`: build, icon, screenshots, and an overlay test against a fake game window

To add a language, add a dictionary to `src/core/i18n.ts`.

## Data and license

The code is under the [MIT License](LICENSE). That does not cover data from others:

- Codex content comes from the [Path of Exile 2 Wiki](https://www.poe2wiki.net) under [CC BY-NC-SA 3.0](https://creativecommons.org/licenses/by-nc-sa/3.0/). This includes the pages in `tests/fixtures/wiki` and the text in the Codex screenshot.
- Exchange rates come from [poe.ninja](https://poe.ninja).
- Item and stat names, including those in `tests/fixtures`, belong to Grinding Gear Games.

This product isn't affiliated with or endorsed by Grinding Gear Games in any way.
