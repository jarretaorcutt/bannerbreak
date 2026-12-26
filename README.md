![Bannerbreak: a black brushstroke title over a misty ink valley and a red sun](docs/cover.jpg)

# Bannerbreak

A 3D action game for the browser. This world is a painted scroll, and its ink has
slipped the lines. Take one warrior and hold back the flood.

**[Play it now](https://jarretaorcutt.github.io/bannerbreak/play/)** ·
**[See the film and the warriors](https://jarretaorcutt.github.io/bannerbreak/)** ·
**[Download it](https://github.com/jarretaorcutt/bannerbreak/releases/latest/download/bannerbreak.zip)**

It is free, needs no install or account, and works with keyboard and mouse, a
controller or touch. The download plays offline: unzip it and open `index.html`.

| | |
|---|---|
| ![Sael in the middle of a crowd at the Inkstone Gate](docs/sael.jpg) | ![Ione on burning ground at the Broken Span](docs/ione.jpg) |

![Ione leaps over a street in the City of Lanterns, under a pale moon](docs/city.jpg)

## What is in it

- **Three warriors.** Sael Varrow (twin crescent blades), Brannoch Tull
  (anchor-glaive) and Ione Marrs (lantern flail), with 164 moves between them.
- **Two living battlefields.** Each has seven strongholds that change hands, every one
  with its own trick, plus rival officers and a final boss. The Salt Valley lies under a
  red sun. In the City of Lanterns it is night: light the street lanterns, because the
  enemy is strong in the dark. A battle usually takes 5 to 10 minutes.
- **Things to keep.** Fifteen weapons, forging, seals and training carry over between
  battles. Progress is saved in your browser.
- **Mounts**, a practice yard, and three difficulties.
- **No asset files.** Every model, move, sound and note of music is made in code.

## Controls

| Action | Keyboard and mouse | PS5 controller | Touch |
|---|---|---|---|
| Move, look | WASD, mouse | Left stick, right stick | Drag left side, drag right side |
| Light, heavy | Left, right mouse (or J, K) | Square, Triangle | Light, Heavy |
| Dash | Shift | Circle | Dash |
| Guard | F or Q | L1 or L2 | Guard |
| Jump | Space | Cross | Jump |
| Tempest, when the gauge is full | R | R2 | Tempest |
| Lock on | E or Tab | R1 or R3 | Tap an empty spot on the right |
| Mount, or use | G | D-pad up | Its button appears |
| Move list | M | Touchpad | From the pause menu |

A black glint means guard or dodge at the last moment. A red glint cannot be guarded,
so dodge it.

## Run it from source

You need [Node.js](https://nodejs.org) 22 or later.

```sh
npm ci
npm run build
```

Then open `index.html`, or run `npm start` and go to http://localhost:5188.

| Command | What it does |
|---|---|
| `npm run check` | Tests the battlefield and compares every combo, with no browser |
| `node tools/sim.mjs src veteran 3` | Plays three whole battles by itself and reports the results. Set `LEVEL=city` for the city |
| `npm run pack` | Builds the web page and the download into `dist/` |

## How it is made

[three.js](https://threejs.org) draws the scene and [esbuild](https://esbuild.github.io)
bundles it. There is no game engine.

| Where | What |
|---|---|
| `src/ink.js` | The painted look: every colour in the game becomes one of four pigments |
| `src/crowd.js` | Hundreds of soldiers in flat arrays, one draw call for each kind |
| `src/moves/` | Combos as button strings, such as `LLH` for light, light, heavy |
| `src/body.js`, `src/fx.js` | Warriors' bodies, cloth, brushstrokes and splashes |
| `src/levels.js` | The two maps, their officers and their words |
| `src/field.js`, `src/city.js` | Strongholds, events, morale and the final march; the city's lanterns |
| `src/score.js`, `src/timbre.js` | The music, and the instruments it is played on |
| `tools/blender/` | Sculpts the pines, rocks and pavilions stored in `src/art.js` |
| `site/` | The web page |

## Known limits

- There are two battlefields and no online play.
- Touch controls were tested in simulated phones only. If something is off on a real
  one, please [open an issue](https://github.com/jarretaorcutt/bannerbreak/issues).

## Credits

Made by [Jarret Orcutt](https://jarretaorcutt.github.io/) with Claude Opus 5.6
(Anthropic) and Codex, Astra 6.3 (OpenAI).

Bannerbreak uses [three.js](https://threejs.org), which is also under the MIT License.
See [THIRD_PARTY_NOTICES.txt](THIRD_PARTY_NOTICES.txt).

## Build your own prototype

Curious how to go from a game idea to one playable interaction? Try Jarret’s [prototype exercise and AI project coaching](https://jarretaorcutt.github.io/ai-tutoring/building-with-ai/).

## License

[MIT](LICENSE). Use it, change it and share it, and keep the license notice with it.
