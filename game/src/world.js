// Deterministic island generation: the same seed always grows the same
// trees, houses, fields and coins, so screenshots and play agree.
import { WORLD, LANDMARKS, PALETTE } from './config.js';

export function makeRng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Island silhouette: a big rounded blob with a northern arm for the
// lighthouse and a south-eastern beach spit.
export function islandContains(x, y) {
  const cx = WORLD.w / 2; const cy = WORLD.h / 2 + 60;
  const dx = (x - cx) / 1680; const dy = (y - cy) / 1180;
  const wobble = 0.08 * Math.sin(Math.atan2(y - cy, x - cx) * 5 + 1.3);
  if (dx * dx + dy * dy < 1 - wobble) return true;
  // northern arm
  const ax = (x - 3120) / 330; const ay = (y - 430) / 520;
  if (ax * ax + ay * ay < 1) return true;
  // beach spit
  const bx = (x - 3220) / 420; const by = (y - 2140) / 300;
  return bx * bx + by * by < 1;
}

export function buildWorld(seed = 20261224) {
  const rnd = makeRng(seed);
  const trees = []; const houses = []; const rocks = []; const flowers = [];
  const coins = []; const lamps = []; const boats = []; const fields = [];

  const nearLandmark = (x, y, r) => LANDMARKS.some((l) => Math.hypot(l.x - x, l.y - y) < r);

  // Forests cluster around the pine wood and the lake shore; elsewhere
  // trees sprinkle the grass but keep clear of town centres.
  for (let i = 0; i < 900 && trees.length < 520; i++) {
    const cluster = rnd();
    let x; let y;
    if (cluster < 0.45) { x = 620 + (rnd() - 0.5) * 900; y = 620 + (rnd() - 0.5) * 760; }
    else if (cluster < 0.65) { x = 1180 + (rnd() - 0.5) * 1100; y = 760 + (rnd() - 0.5) * 700; }
    else { x = 200 + rnd() * (WORLD.w - 400); y = 200 + rnd() * (WORLD.h - 400); }
    if (!islandContains(x, y) || nearLandmark(x, y, 150)) continue;
    if (Math.hypot(x - 1180, y - 760) < 300) continue; // keep the lake clear
    trees.push({ x, y, r: 20 + rnd() * 26, pine: cluster < 0.55, hue: rnd() });
  }

  // Houses gather in the town, market, port and farm village.
  const villages = [
    { x: 1780, y: 1520, n: 26, spread: 330 }, { x: 1080, y: 1760, n: 18, spread: 270 },
    { x: 430, y: 2080, n: 12, spread: 230 }, { x: 2560, y: 1920, n: 12, spread: 280 },
    { x: 3220, y: 2140, n: 8, spread: 210 }, { x: 2080, y: 1040, n: 7, spread: 200 },
  ];
  for (const v of villages) {
    for (let i = 0; i < v.n; i++) {
      const a = rnd() * Math.PI * 2; const d = 90 + rnd() * v.spread;
      const x = v.x + Math.cos(a) * d; const y = v.y + Math.sin(a) * d * 0.72;
      if (!islandContains(x, y)) continue;
      houses.push({
        x, y, w: 52 + rnd() * 44, h: 42 + rnd() * 30,
        roof: PALETTE.roof[Math.floor(rnd() * PALETTE.roof.length)],
        wall: ['#fff3da', '#ffe6c4', '#f7e8ff', '#e3f2ff'][Math.floor(rnd() * 4)],
        rot: (rnd() - 0.5) * 0.5,
      });
    }
  }

  // Rice terraces south-east, drawn as striped paddies.
  for (let i = 0; i < 14; i++) {
    fields.push({
      x: 2240 + (i % 5) * 170 + rnd() * 40, y: 1760 + Math.floor(i / 5) * 150 + rnd() * 30,
      w: 150, h: 118, alt: i % 2 === 0,
    });
  }

  for (let i = 0; i < 160; i++) {
    const x = 150 + rnd() * (WORLD.w - 300); const y = 150 + rnd() * (WORLD.h - 300);
    if (!islandContains(x, y)) continue;
    rocks.push({ x, y, r: 8 + rnd() * 20 });
  }
  for (let i = 0; i < 420; i++) {
    const x = 150 + rnd() * (WORLD.w - 300); const y = 150 + rnd() * (WORLD.h - 300);
    if (!islandContains(x, y) || nearLandmark(x, y, 90)) continue;
    flowers.push({ x, y, c: ['#ff8fab', '#ffd166', '#ffffff', '#c77dff'][Math.floor(rnd() * 4)] });
  }

  // Coins reward leaving the road: rings around landmarks, trails between.
  for (const l of LANDMARKS) {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + rnd() * 0.4;
      coins.push({ x: l.x + Math.cos(a) * (170 + rnd() * 90), y: l.y + Math.sin(a) * (140 + rnd() * 70), taken: false, phase: rnd() * 6 });
    }
  }
  for (let i = 0; i < 70; i++) {
    const x = 250 + rnd() * (WORLD.w - 500); const y = 250 + rnd() * (WORLD.h - 500);
    if (islandContains(x, y)) coins.push({ x, y, taken: false, phase: rnd() * 6 });
  }

  // Lantern posts line the main east-west road.
  for (let x = 500; x < 3300; x += 260) {
    const y = 1960 - (x - 500) * 0.11 + Math.sin(x * 0.004) * 60;
    if (islandContains(x, y)) lamps.push({ x, y });
  }

  for (let i = 0; i < 9; i++) {
    boats.push({ x: 120 + rnd() * 500, y: 1750 + rnd() * 750, rot: rnd() * 6.28, drift: rnd() * 6.28 });
  }

  return { trees, houses, rocks, flowers, coins, lamps, boats, fields };
}

// Solid circles the player and scooter bump into (houses, big trees, rocks).
export function colliders(world) {
  const list = [];
  for (const h of world.houses) list.push({ x: h.x, y: h.y, r: Math.max(h.w, h.h) * 0.42 });
  for (const t of world.trees) if (t.r > 34) list.push({ x: t.x, y: t.y, r: t.r * 0.34 });
  for (const r of world.rocks) if (r.r > 18) list.push({ x: r.x, y: r.y, r: r.r * 0.8 });
  return list;
}
