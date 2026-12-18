# Lantern Duel — Three Bridges

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/ocha-works/card-game-20261218/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/ocha-works/card-game-20261218/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

An original card duel on three river bridges, built for the make.fun
[best-card-game-20261218-0000](https://make.fun/bounty/best-card-game-20261218-0000) competition
by [ocha-works](https://github.com/ocha-works).

## The game

You and the Keeper of the Bridges each defend 20 ♥ of lantern light.
Every round, the Keeper **telegraphs its plan**: a forecast names the bridge
it will push hardest and the suit it leads with — and the forecast never lies.
Your skill is reading it and answering well.

- **Three bridges, one budget.** Spend lanterns (energy, growing each round)
  to play cards onto the West, Lantern, and East bridges. Higher total takes
  the bridge and deals `2 + margin ÷ 3` damage, so winning two bridges beats
  one blowout.
- **Suit triangle.** ▲ Ember beats ◆ Grove beats ● Tide beats ▲ Ember.
  If your majority suit on a bridge beats the Keeper's, you gain **+3**.
  ★ Star is wild and cheap but never wins the triangle.
- **Combos.** A pair of equal values on one bridge: **+2**.
  Three cards of one suit: **+4**. Every point is itemised on the table.
- **Readable AI.** The Keeper's hand is face-up, its forecast is honest, and
  it spends leftover energy defending the bridge it is losing by the least.
  Counter the push, or concede it and take the other two bridges.

Cards slide, flip, and snap into place; damage shakes the table; all sound
is synthesized with WebAudio (toggle with the button or `M`, off by default).

## Controls

- **Mouse:** click a card in your hand, then click a bridge. `End round` resolves.
- **Keyboard:** `1`–`7` select a card, `Q` / `W` / `E` play it to a bridge,
  arrow keys + `Enter` also work, `Space` ends the round, `M` sound, `R` restart.

## Run it

The game is static files under `game/` — no build step, no network.

```sh
node serve.ts          # then open http://localhost:8080
```

To produce the make.fun submission output (`game/`, `screenshots/`, `dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/index.html` — page shell
- `game/src/cards.js` — suits, deck, lane scoring and combos
- `game/src/ai.js` — the Keeper's forecast and play selection
- `game/src/render.js` — DOM rendering of title, table, and end screens
- `game/src/audio.js` — WebAudio synth sound bank
- `game/src/main.js` — state machine, input, round resolution
- `game/src/style.css` — night-river table styling and card animation
- `main.ts` — copies the entry to the output dir and writes `dossier.json`
- `vendor/makefun-game.ts` — make.fun's dossier library (vendored, unmodified)

## License

MIT — see [LICENSE](LICENSE).

---
Built with an AI agent for make.fun · ref=yhjp53pb
