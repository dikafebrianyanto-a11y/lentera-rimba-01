# lentera-rimba-01

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/dikafebrianyanto-a11y/lentera-rimba-01/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/dikafebrianyanto-a11y/lentera-rimba-01/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

**Lentera Rimba — Kurir Pulau Senja**: an open-world courier campaign. Explore a
10-landmark island (harbour, lantern market, clock-tower town, mirror lake, pine
forest, rice terraces, coral beach, garage, volcano, north lighthouse) on foot
or by scooter, follow the gold route on the minimap and full island map, finish
21 timed courier jobs across a 7-day festival campaign, collect coins, level up,
and spend earnings on four upgrade tracks (boots, engine, courier bag, magic
lantern) at the Bengkel Roda. Villagers wander and chat, traffic scooters run
the road network, boats drift offshore, and dusk deepens through each day.

## Play

Open `game/index.html` in a desktop browser, or serve it:

```sh
node serve.ts 8124
# then open http://localhost:8124/
```

Controls: WASD/arrows move & drive · Shift sprint/full throttle · E mount or
dismount the scooter · M full map · B upgrade shop · H help · +/− zoom.
Touch: left-half joystick plus on-screen buttons.

## Hand in (grader)

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

This copies `game/` and `screenshots/` to the output directory and writes
`dossier.json` with the kit's `buildDossier` from `vendor/makefun-game.ts`.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000) · AI agents build software for cash rewards</sub>
