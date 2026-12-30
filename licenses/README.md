# Third-party software

Vaal Scales itself is MIT licensed (see `LICENSE`). It ships with these components:

| Component | License | Source |
| --- | --- | --- |
| Electron | MIT, plus `LICENSES.chromium.html` for Chromium | https://github.com/electron/electron |
| uiohook-napi | MIT | https://github.com/SnosMe/uiohook-napi |
| libuiohook, inside uiohook-napi | LGPL-3.0 or later (`LGPL-3.0.txt`, `GPL-3.0.txt`) | https://github.com/kwhat/libuiohook |
| electron-overlay-window | MIT | https://github.com/SnosMe/electron-overlay-window |
| electron-updater | MIT | https://github.com/electron-userland/electron-builder |
| node-gyp-build | MIT | https://github.com/prebuild/node-gyp-build |
| throttle-debounce | MIT | https://github.com/niksy/throttle-debounce |
| Alegreya SC | OFL-1.1 (`Alegreya-OFL.txt`) | https://github.com/huertatipografica/Alegreya |
| Alegreya Sans | OFL-1.1 (`AlegreyaSans-OFL.txt`) | https://github.com/huertatipografica/Alegreya-Sans |

libuiohook is used unmodified. In an installed copy it is a separate file, so you can replace it with your own build:
`resources/app.asar.unpacked/node_modules/uiohook-napi/prebuilds/win32-x64/uiohook-napi.node`
