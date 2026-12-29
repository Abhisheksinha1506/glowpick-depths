# Glowpick Depths

![Concept art: A lantern-lit miner raises his pickaxe in a cavern of violet ore as a stone golem wakes.](docs/concept-art.svg)

Descend three mine floors with a pickaxe, gather glowing ore and fight what lives below.

> Inspired by an older game. It is not affiliated with or endorsed by that game's creators or rights holders.

**Play it:** https://glowpick-depths.vercel.app

![glowpick-depths Architecture](docs/architecture.svg)

<details>
<summary>Technical Architecture &amp; Audit Flowchart (Mermaid)</summary>

```mermaid
flowchart TB
    subgraph Entry["1. Entry & Interface (JavaScript/HTML)"]
        UI["render.js, fx.js"]
    end
    subgraph Core["2. Audited Code Modules"]
        Logic["stageOf, wall, paintMine, mine"]
    end
    subgraph Data["3. State, Assets & Integrations"]
        Store["Local Runtime"]
        Audit["[AUDIT] No CI/CD workflow (.github/workflows)"]
    end
    UI -->|"Invokes / Events"| Logic
    Logic -->|"Reads / Writes"| Store
    Logic -.->|"Audit Finding"| Audit
```

</details>

## Features
- **3 descending floors** — UPPER SHAFT (−40m), IRON VEINS (−120m), and
  THE MAW (−300m), each denser and meaner than the last.
- **Melee pickaxe combat** — arc swing with cooldown, hit flashes, and
  directional aiming from movement input.
- **4 creature types** — Cave Crawler (swarm), Gloom Bat (erratic flight
  path), Ore Golem (slow tank), and THE MAW (500 HP boss with its own
  health bar).
- **Ore & progression** — glowing ore deposits grant score and XP;
  kills grant more; leveling adds max HP and heals. ORE is a visible
  currency counter.
- **Dynamic difficulty** — enemy speed/hp scale per floor; the boss
  floor mixes adds around the Maw.
- **Darkness rendering** — radial headlamp lighting with an exit-glow
  spotlight, so the mine feels like a mine.
- **Headless sim** — `sim.js` runs under Node; 15 smoke checks cover
  movement, collision, combat, XP, damage, death, floor flow, and win.

## How to play
Open `game/index.html` in any modern browser.

- **WASD / Arrow keys** — move (also aims your swing)
- **J / Z / Space / X** — swing the pickaxe
- **Enter** — start / return to title

Mine the blue ore glints, kill what attacks, and reach the golden **⬆ lift** to descend.

## Getting started

```bash
open game/index.html                 # macOS
python3 -m http.server -d game 8000  # or serve statically

node game/tests/smoke.js             # 15 headless checks
```

## Game content
Floors are generated deterministically: border rock, scattered ore veins
(2×2 clusters), interior rock obstacles, and guaranteed spawn-to-exit
connectivity. Enemies spawn on open cells away from the player. The lift
always works — even past the boss — keeping the trial's "descend and see"
spirit.

## Project structure

```
game/js/data.js     — floors, enemies, tuning, deterministic generator
game/js/sim.js      — pure sim: movement, melee arc, AI, XP, floors
game/js/render.js   — canvas renderer + headlamp darkness + HUD
game/js/game.js     — input + loop
game/tests/smoke.js — 15 headless checks
```

## Controls reference
| Input | Action |
|---|---|
| WASD / Arrows | Move (movement direction aims the swing) |
| J / Z / Space / X | Swing pickaxe (34 dmg, 0.35s cooldown, ~46px arc) |
| Enter | Start / title |

Player stats: 100 base HP (+20 max per level), 150 px/s speed. Enemy
contact triggers a 1.1s attack cooldown per foe. Ore gives +25 score and
+5 XP; kills give 80–2500 score and 15–300 XP by type.

## Enemy behavior notes
Cave Crawlers beeline for the player and bite on contact. Gloom Bats add
a sinusoidal weave to their approach so they are harder to hit with a
melee arc. Ore Golems lumber slowly but hit hard — their 22 damage punishes
trading blows. THE MAW combines boss health with add pressure; kiting it
around rock obstacles is the intended climax strategy.

## Roadmap / known issues
All gameplay is invented — only the installer filename survives. Ore is
currently a walk-over pickup rather than a mined vein (TODO). See
`docs/KNOWN_ISSUES.md` and `TODO.md`.

## Design notes
The melee arc was chosen over ranged weapons because a pickaxe is the fantasy's signature tool — every swing reads as mining, whether it hits rock or creature.

## Credits

- Code, art and text in this repository: the project author, with AI assistance.

## License

MIT, see [LICENSE](LICENSE). It covers this project's own code, art and text.
