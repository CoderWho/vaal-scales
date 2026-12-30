<img src="assets/icon.png" width="96" align="right" alt="">

# Vaal Scales

A price check overlay for **Path of Exile 2**, written from scratch with a look that fits the game.

**[Download the installer](https://github.com/CoderWho/vaal-scales/releases/latest)** to play, or [build it yourself](#build) and [help out](#contributing).

| Price check | Item Codex | Exchange Rates |
| --- | --- | --- |
| ![Price check](docs/price-check.png) | ![Item Codex](docs/codex.png) | ![Exchange Rates](docs/rates.png) |

The listings in the first screenshot are sample data.

## Features

- **Price check** (`Ctrl+D` over an item): picks the important mods, searches the official trade site and shows a price range. Suspiciously cheap listings are marked and left out.
- **What does this do?** (`Ctrl+Shift+W` over an item): opens the item's wiki page in the Codex, with its effect, where it drops and a link to the full page.
- **Item Codex** (`Ctrl+Shift+F`): search by name, base type or mod text to see stats, where an item drops, and recipes.
- **Exchange Rates** (`Ctrl+Shift+E`): converter and price list for currency, runes, essences, omens and more.
- **Settings** (`Ctrl+Alt+Shift+D`): language (English, German, Turkish), league, hotkeys, listing type and mod tolerance.

`Esc` closes the panel. Hotkeys only work while the game is in front, and you can change all of them except the settings one.

While the game is closed, click the tray icon for the Codex, or right-click it for rates, settings and the About page.

## Install

1. Download `Vaal-Scales-Setup-x.y.z.exe` from the [latest release](https://github.com/CoderWho/vaal-scales/releases/latest) and run it.
2. The installer is not code signed, so Windows SmartScreen may warn about an unknown publisher. If you trust it, choose **More info**, then **Run anyway**. The release notes list the file's SHA-256 so you can check your download.
3. Start Vaal Scales. It waits in the system tray, next to the clock (Windows may hide it behind the `^` arrow).
4. In game, hover an item and press `Ctrl+D`.

From 0.4.0 on, the app looks for a new version when it starts and tells you about it. Choose **Update** in the tray menu or on the About page and it downloads, installs and restarts itself; your settings are kept. Nothing is installed until you choose to, and you can turn the check off in settings. If you have 0.3.1 or older, run the newer installer once.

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

## What it does and does not do

- It does not read game memory, and it does not automate buying or messaging.
- The only keys it sends to the game are the client's own copy shortcut (`Ctrl+Alt+C`).
- It needs no login. It contacts pathofexile.com, poe.ninja, poe2wiki.net and, for updates, github.com, and keeps settings and cached data on your computer.
- The trade site API is undocumented and may change. Prices are estimates from current listings, not sales.

## Contributing

Bug reports, ideas and pull requests are welcome in [Issues](https://github.com/CoderWho/vaal-scales/issues).

- If an item is read wrongly, hover it in game, press `Ctrl+Alt+C` and paste the text into the issue.
- Before a pull request, run `npm test` and `npm run typecheck`.
- `npx electron tools/e2e.cjs` (after `npm run build`) tests the overlay against a fake game window. It takes focus and presses keys, and refuses to run while the real game is open.
- Code comments are mostly in Turkish. English is just as welcome.

### Releasing

Raise `version` in `package.json`, run `npm run dist`, then attach the `.exe`, its `.blockmap` and `latest.yml` from `dist/` to a GitHub release tagged `v<version>`. The updater needs all three from the same build.

### Project layout

- `src/core`: item parser, mod matching, queries, price summary, rate limiter, wiki parser, translations (no Electron, tested)
- `src/main`: windows, hotkeys, clipboard, tray, API clients
- `src/renderer`: interface
- `tools`: build, icon, screenshots, and an overlay test against a fake game window

To add a language, add its code to `Lang` in `src/core/i18n.ts`, then a dictionary to `DICTS` and a name to `LANGS`.

## Data and license

The code is under the [MIT License](LICENSE). Bundled libraries and fonts keep their own licenses, listed in [licenses](licenses/README.md). Data from others is not covered either:

- Codex content comes from the [Path of Exile 2 Wiki](https://www.poe2wiki.net) under [CC BY-NC-SA 3.0](https://creativecommons.org/licenses/by-nc-sa/3.0/). This includes the pages in `tests/fixtures/wiki` and the text in the Codex screenshot.
- Exchange rates come from [poe.ninja](https://poe.ninja).
- Item and stat names, including those in `tests/fixtures`, belong to Grinding Gear Games.

This product isn't affiliated with or endorsed by Grinding Gear Games in any way.
