# Oware (Abapa): the seed game of Ghana

A realistic, browser-based Oware game. Two people play on one device, or one person plays the computer. It is plain HTML, CSS and JavaScript, with no frameworks, no build step and no downloads.

**Play it:** `https://YOUR-USERNAME.github.io/oware-abapa/` (replace after publishing, see below)

![Screenshot of the game](assets/screenshot.png)

## What's inside

- A carved-wood board with hinges, deep pits and river-pebble seeds on a stone floor, all drawn with CSS
- Six original African anime-style characters, drawn in code. They sit at the board and sow the seeds with their hands
- Seed-by-seed sowing animation, capture glow and fly-to-tray effects, wooden click sounds
- Two players on one device, or **vs Computer** (Easy / Normal)
- **Hint** button, **Undo**, and an interactive **tutorial**
- Scoreboard and last-10-match history, saved on the device (localStorage)
- Two board themes (Classic wood, Ebony), keyboard play (Tab, arrow keys, Enter), reduced-motion support

## How to play

Each player owns one row of six pits, starting with 4 seeds each.

1. Lift **all** the seeds from one of your pits and drop them one by one into the following pits, **counter-clockwise**.
2. If your **last** seed lands on your opponent's side and makes a pit hold exactly **2 or 3**, you capture it. Keep checking the pits behind it: every pit with 2 or 3 is captured too.
3. First to capture **25** seeds wins.

Special rules: 12+ seeds skip the starting pit. If your opponent has no seeds you must feed them. A move that would capture *everything* captures nothing (grand slam). If no one can move, each player keeps the seeds on their own side.

## Run it on your computer

Open `index.html` in a browser. That's it.

## Publish it with GitHub Pages

```bash
git init
git add .
git commit -m "Oware (Abapa) v1.0"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/oware-abapa.git
git push -u origin main
```

Then on GitHub: **Settings → Pages → Build and deployment → Deploy from a branch → `main` / `(root)` → Save.** After a minute your game is live at `https://YOUR-USERNAME.github.io/oware-abapa/`.

## Make it your own (for students)

| I want to… | Edit |
|---|---|
| Change colours, wood and floor | `css/style.css`: the `THEMES` blocks at the top |
| Add a new theme | Copy a `:root[data-theme="…"]` block, then add its name to `THEMES` in `js/app.js` |
| Add or redraw a character | `js/characters.js`: copy an object in `CHARACTERS` and change the colours or style |
| Change the sounds | `js/audio.js` |
| Change how clever the computer is | `js/ai.js` (search depth in `chooseMove`) |
| Change the rules | `js/engine.js` (only if you really mean to!) |

## How the code is organised

```
index.html          the page
css/style.css       themes, textures, layout, animations
js/engine.js        THE RULES. No drawing. Easy to test
js/ai.js            hints + computer opponent (look-ahead search)
js/characters.js    the six characters, drawn as SVG
js/audio.js         sound effects made with the Web Audio API
js/storage.js       settings + scoreboard in localStorage
js/app.js           the screens, board, animation, tutorial
tests/              open tests/engine.test.html, or run: node tests/tests.js
```

The key idea: **`engine.js` knows the rules but draws nothing; `app.js` draws everything but never decides the rules.** That is why you can restyle the whole game without breaking it.

## Tests

```bash
node tests/tests.js
```

Checks the opening move, captures, chains, grand slam, feeding, game endings, and plays 1,000 random games to make sure no seed is ever lost.
