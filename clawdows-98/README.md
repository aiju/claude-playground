# Clawdows 98

A Windows 95/98-style desktop that runs in the browser, starting at the BIOS memory test and ending at "It's now safe to turn off your computer". It is a parody with a crab on it, and has nothing to do with Microsoft.

![The desktop with Minesweeper, Solitaire, the media player and the Start menu open](screenshot.png)

## Run it

Open `index.html` in a browser. There is no build step, no server and no dependencies.

Add `#desktop` to the address to skip the boot sequence. Files, settings and high scores are kept in the browser's local storage; `FORMAT C:` at the DOS prompt puts everything back the way it was in the box.

## What's in it

- **The shell:** draggable and resizable windows, cascading Start menu, taskbar, tray, context menus, Explorer, Find, Run, Recycle Bin, Control Panel, 17 colour schemes and a set of tiled wallpapers
- **Accessories:** Notepad, Calculator, Paint, a media player with synthesised tunes, Disk Defragmenter
- **Games:** Minesweeper, Solitaire, and a ski slope with something living below 2000 m
- **For the command line:** MS-DOS Prompt, and a small BASIC interpreter with sample programs
- **The Internet:** a dial-up connection (with noise) and all seven pages of the Web
- **Screen savers:** 3D Maze, 3D Pipes, Flying Clawds, Mystify, Starfield, Marquee

Things worth trying: Alt+Shift+2 in Solitaire, `C:\CON\CON` in the Run box, and leaving the computer alone for five minutes.

## How it works

Everything is plain JavaScript in classic scripts. The whole screen is laid out at 1x and scaled up in whole device pixels, so the bitmap fonts and pixel art stay sharp on high-density displays. Every icon, cursor, playing card and wallpaper is drawn at run time on small canvases, and every sound is synthesised with Web Audio.

| File | What it does |
| --- | --- |
| `js/util.js`, `js/icons.js`, `js/sound.js`, `js/theme.js` | Helpers, pixel art, sounds and tunes, colour schemes and wallpapers |
| `js/vfs.js` | The pretend hard disk and the files on it |
| `js/wm.js` | Windows, menus, dialogs and controls |
| `js/shell.js`, `js/boot.js` | Desktop, taskbar and Start menu; power-on, shutdown and blue screen |
| `js/apps/` | The programs |
| `tools/build-fonts.py` | Rebuilds the UI font files (only needed to change the fonts) |

## Fonts

The bitmap fonts are not original to this project. Their authors and licences are in [`fonts/LICENSES.txt`](fonts/LICENSES.txt).
