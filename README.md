# Mote Runner

A 3D wave-survival runner. Fight endless waves of monsters, pick a new skill at each level, collect weapons, and defeat bosses in an open field.

## Run locally

The game is a plain HTML5/Three.js project with no build step.

```bash
bun serve.js
```

Then open http://127.0.0.1:4173 in your browser.

## Play online

The game is published on Builda as **Mote Runner**.

## Controls

- **WASD** / **arrow keys**: move
- **Space**: dash
- **Mouse click** / **J**: attack
- **Q / E / R** or number keys: use abilities and spells
- **Esc**: pause

## Project layout

- `index.html` - game entry page and HUD
- `src/` - game logic, rendering, weapons, enemies, and UI
- `assets/` - models, textures, and audio
- `vendor/` - bundled Three.js and helper libraries
- `serve.js` - small local static server
