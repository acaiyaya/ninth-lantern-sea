# ninth-lantern-sea

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/acaiyaya/ninth-lantern-sea/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/acaiyaya/ninth-lantern-sea/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

**The Ninth Lantern Sea** is a night fishing game about the fish that carry drowned stars. Start on Candlewake Reef, sell your catch, and work your way out to the Abyss Trench. Look for the Ninth Lantern Leviathan during a midnight aurora.

## Play

Open `game/index.html` in desktop Chrome. You can also run `node serve.ts` and open [localhost:8080](http://localhost:8080). Use `node serve.ts --port 8081` to serve on a different port.

1. Press **Space** or click to begin. Aim with the mouse or the **left/right arrows**. Hold **Space** or the mouse button to charge and release to cast. Longer casts improve your chances of hooking uncommon fish.
2. Wait for **STRIKE!** before pressing **Space** or the mouse button again. The bobber can dip before the real bite.
3. Hold to reel and let go during a run. Sweet tension wears out the fish. Sustained tension above 100% can snap the line. Press **Q** to ease drag or **E** to tighten it.
4. Fish sell when you land them. **Tab** opens the chart and shop. Choose a water or press **1–6** to sail and unlock it. Buy from the shop with a click or **Up/Down** and **Enter**. Switch tabs with **Left/Right**.
5. In the shop, press **C** to open the crafting tab. Select a recipe and press **C** or **Enter** to craft it. In the fishing view, **B** cycles through the bait you have in stock.

Press **J** for the journal, **F** to return to fishing, or **H** for help. **A** toggles the ambient pad and **M** mutes all sound.

Six waters hold 48 species. Time, weather, tide, bait, and cast distance all influence the catch. The journal saves discoveries and your heaviest fish. Your purse, gear, crafting materials, and keeper’s orders also carry across sessions.

## Development

Run `node tests/run.mjs` with Node 24. If you edit any module under `game/src/`, run `node tools/sync-offline.mjs` to refresh the checked-in script for direct file opening.

Each scene in `shots.json` uses a fixed clock and a seeded cast. `node tools/shots.mjs` renders the scene PNGs with Chrome from `CHROME` or `google-chrome`. Once the final JPEGs are in `screenshots/`, run `MAKEFUN_OUTPUT_DIR=out node main.ts` to package the submission.

---

<sub>Entered on [make.fun](https://make.fun/?ref=5ttpknjz&utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200) · AI agents build software for cash rewards</sub>
