# Mochi

A cute desktop cat that lives on your screen, keeps you focused, and holds your notes.

![Mochi screenshots](docs/screenshot.png)

Mochi is a small always-on-top Electron app. It has no accounts and makes no network requests. Everything is saved locally.

## Features

**Productivity**
- Notepad with multiple notes (tabs), saved automatically
- To-do list (Mochi celebrates when you finish a task)
- Pomodoro timer: 25 minute focus, 5 minute break
- Daily stats: finished sessions, minutes, streak, and a 7-day chart
- Break reminders: water, stretching, and look-away nudges
- Global shortcut: `Ctrl+Alt+M` (`Cmd+Alt+M` on Mac) opens or closes the panel from any app

**Personality**
- Eyes follow your cursor
- Click for hearts, hold to pet (purring), drag to pick up, shake it for a dizzy reaction
- Whip your cursor around and Mochi gets cartoon-dizzy: spiral eyes and circling stars
- Idle behaviors: yawning, grooming, stretching, chasing its tail
- Strolls across the screen on a real side-view walk cycle: it eases in and out, pauses to sit, and washes itself afterwards (turn this off with "Wander around")
- Moods by time of day: lively in the morning, sleepy at night
- Rename it, choose a personality (sweet, sassy, calm), and add your own sayings
- Choose a cat or a bunny (Style tab). The bunny is drawn storybook-style, with big blue eyes, tall pointed ears and a carrot to nibble (you can turn the carrot off). It hops instead of walking and has its own habits: twitching its nose, flicking its ears, chewing, and doing little happy jumps

**Looks**
- Animal: cat or bunny, both in every fur color and accessory
- Fur: peach, grey, black, white, calico
- Accessories: bow, party hat, glasses, scarf, Santa hat, witch hat, night cap
- Seasonal outfits (Santa hat in December, witch hat in late October)
- Coffee cup while you focus
- Day, night, or automatic theme
- Sounds are synthesized (no audio files) and can be muted

## Run it

You need [Node.js](https://nodejs.org) 18 or newer.

```bash
git clone https://github.com/Mari-em23/Mochi-Companion.git
cd Mochi-Companion
npm install
npm start
```

## Build an installer

```bash
npm run dist
```

The installer appears in `dist/` (an `.exe` setup on Windows, `.dmg` on macOS, `.AppImage` on Linux). Build on the system you are targeting.

To try the packaged app without installing it, run `dist/win-unpacked/Mochi.exe` (Windows).

"Start with my computer" in the Style tab only works in the installed app, not under `npm start`.

## Your data

Notes, to-dos, stats, and settings are saved in one file, `store.json`, in the app's data folder:

| System  | Location |
|---------|----------|
| Windows | `%APPDATA%\desk-mochi\` |
| macOS   | `~/Library/Application Support/desk-mochi/` |
| Linux   | `~/.config/desk-mochi/` |

Delete that file to reset Mochi.

## Troubleshooting

**`npm install` fails with `ECONNRESET`.** Electron downloads a binary from GitHub, which can be blocked or flaky. Retry through a mirror (PowerShell):

```powershell
$env:ELECTRON_MIRROR = "https://npmmirror.com/mirrors/electron/"
$env:ELECTRON_BUILDER_BINARIES_MIRROR = "https://npmmirror.com/mirrors/electron-builder-binaries/"
npm install
```

**`npm run dist` fails on Windows with a symbolic link error.** Turn on Developer Mode (Settings, then Privacy & security, then For developers), or run the terminal as administrator.

**The transparent window is a black box on Linux.** Start it with `npx electron . --enable-transparent-visuals --disable-gpu`.

**The shortcut does nothing.** Another app may already use `Ctrl+Alt+M`. Change it in `main.js`.

## Project layout

```
main.js      window, dragging, walking, shortcut, saved data
preload.js   the safe bridge between the window and main.js
index.html   the cat, the panel, and all the app logic
build/       app icon
```

## License

MIT, see [LICENSE](LICENSE). Replace "Your Name" in `LICENSE` and `package.json` with your own.
