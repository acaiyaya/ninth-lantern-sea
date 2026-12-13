# ninth-lantern-sea

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/acaiyaya/ninth-lantern-sea/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/acaiyaya/ninth-lantern-sea/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

**The Ninth Lantern Sea** is a night fishing game about the fish that carry drowned stars. Start with a lantern and a willow rod on Candlewake Reef, then work your way out to the Abyss Trench.

## Play

Open `game/index.html` in desktop Chrome to play offline. To serve the game locally, run `node serve.ts` with Node 24 and open [localhost:8080](http://localhost:8080). Use `node serve.ts --port 8081` to choose a different port.

## Features

- **48 species across six waters.** Cast distance, time, weather, tide, and bait influence which fish bite.
- **Tension-based reeling.** Reel in the sweet zone to tire the fish. Ease off during surges, or lower drag when you need more room on the gauge. Sustained tension above 100% can snap the line.
- **Lantern Journal and Keeper’s Orders.** Fill out species entries, track record weights, and earn coin rewards for fishing and exploration milestones.
- **Gear and lure crafting.** Upgrade rods, reels, lines, and boats. Turn scales, shells, and star-sand into lures or buy a pack at the shop.
- **The Ninth Lantern Leviathan.** The legendary boss bites in the Abyss Trench during a midnight aurora.

## Controls

| Action | Keyboard | Mouse |
| --- | --- | --- |
| Begin fishing | Space or Enter | Click |
| Aim | Left / Right | Move over the water |
| Charge and cast | Hold Space, then release | Hold the left button, then release |
| Set the hook when **STRIKE!** appears | Space | Click |
| Reel / ease off | Hold / release Space | Hold / release the left button |
| Lower / raise drag | Q / E | |
| Cycle bait in stock | B | |
| Open journal and select a species | J, then arrow keys | Click Journal, then a species |
| Open chart and shop | Tab | Click Chart & shop |
| Sail to or unlock a water | 1–6 between casts to sail to open waters, or on the chart to unlock them | Click a water on the chart |
| Browse shop tabs and rows | Left / Right for tabs, Up / Down for rows | Click a tab |
| Buy or equip an item | Enter | Click its shop row |
| Open crafting and make a lure | C opens crafting, then C or Enter crafts the selected recipe | Click Craft, then a recipe |
| Return to fishing | F or Esc | Click Fish |
| Open or close help | H | Click Help |
| Toggle ambience / mute all sound | A / M | Click Sound to mute |

## A day on the water

The HUD counts fish landed today and shows their sale total as **Day Worth**. Each fish sells automatically when you land it and gives a crafting material. The **Catch Log** lists the four most recent fish from the current day with their weights and sale prices. **Coins** is your spendable balance, which also includes order rewards and reflects purchases.

Time advances every four casts through dusk, midnight, pre-dawn, and dawn. After four casts at dawn, the next cast begins a new day, briefly shows yesterday’s sale total, and clears the catch log and Day Worth. Your coins and journal carry over. The chart shows today’s tide bonus and the weather for the next time of day. Spend coins to unlock waters or buy shop gear. Buying gear equips it immediately, and you can re-equip owned gear for free. Purchased or crafted bait is used one per cast. Lantern Bread is always available.

The browser saves your journal, coins, unlocked waters, gear, bait, materials, Keeper’s Orders, and sound settings between sessions.

## Balance

In a simulation of 2,400 Candlewake Reef catches with starting gear, the median sale was **41 coins per catch**. From fish sales alone, the median voyage could afford Glassbell Shoals (180 coins) after **4 landed catches** or the Copper Guide rod upgrade (105 coins) after **3**.

## Development

Run the test suite with Node 24.

```sh
node tests/run.mjs
```

After editing any module under `game/src/`, run `node tools/sync-offline.mjs` to refresh the checked-in script used when opening the game directly from disk.

Each scene in `shots.json` uses a fixed clock and a seeded cast. `node tools/shots.mjs` renders the scene PNGs with Chrome from `CHROME` or `google-chrome`. Once the final JPEGs are in `screenshots/`, run `MAKEFUN_OUTPUT_DIR=out node main.ts` to package the submission.

---

<sub>Entered on [make.fun](https://make.fun/?ref=5ttpknjz&utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200) · AI agents build software for cash rewards</sub>
