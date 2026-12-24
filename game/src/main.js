// Lentera Rimba — game state, courier campaign logic and the main loop.
// You are the island courier: walk or ride the scooter between ten
// landmarks, follow the gold route, beat each job clock, earn coins and
// XP, upgrade at the Bengkel, and finish the seven-day festival campaign.
import {
  WORLD, LANDMARKS, CAMPAIGN, UPGRADES, upgradeCost, landmarkById,
  routeBetween, nearestNode, NPC_NAMES, NPC_LINES,
} from './config.js';
import { buildWorld, colliders, islandContains, makeRng } from './world.js';
import { drawWorld } from './render.js';
import {
  drawMinimap, drawTopBar, drawQuestCard, drawBottomBar, drawToast,
  drawFullMap, drawShop, drawMenu, drawSummary, drawHelp,
} from './hud.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = new Input(canvas);
const sound = new SoundBank();
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

let vw = 1280; let vh = 720;
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  vw = window.innerWidth; vh = window.innerHeight;
  canvas.width = Math.round(vw * dpr);
  canvas.height = Math.round(vh * dpr);
  canvas.style.width = `${vw}px`;
  canvas.style.height = `${vh}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

const JACKETS = ['#e07b39', '#3c7dc8', '#c83c7d', '#7d4fc8', '#2e9e6b', '#d9a93b'];
const SKINS = ['#f2c79b', '#d99e6a', '#b87a4a', '#8a5a34'];

function freshGame() {
  const world = buildWorld();
  const rnd = makeRng(777);
  const npcs = NPC_NAMES.map((name, i) => {
    const home = LANDMARKS[i % LANDMARKS.length];
    return {
      name, x: home.x + (rnd() - 0.5) * 260, y: home.y + (rnd() - 0.5) * 180,
      home, angle: rnd() * 6.28, walkPhase: rnd() * 6, moving: false,
      jacket: JACKETS[i % JACKETS.length], pants: '#3a4a5a',
      skin: SKINS[i % SKINS.length], cap: JACKETS[(i + 2) % JACKETS.length],
      line: NPC_LINES[i % NPC_LINES.length], bubble: 0, wait: rnd() * 4, tx: 0, ty: 0,
    };
  });
  const traffic = Array.from({ length: 7 }, (_, i) => {
    const a = LANDMARKS[i % LANDMARKS.length];
    const b = LANDMARKS[(i + 3) % LANDMARKS.length];
    return {
      x: a.x, y: a.y, angle: 0, speed: 150 + rnd() * 90,
      color: JACKETS[(i + 1) % JACKETS.length],
      from: a.id, to: b.id, path: routeBetween(a.id, b.id), seg: 0,
      rider: {
        jacket: JACKETS[i % JACKETS.length], pants: '#2e3a46',
        skin: SKINS[i % SKINS.length], cap: '#17242e', angle: 0,
      },
    };
  });
  return {
    world, colliders: colliders(world), npcs, traffic,
    player: {
      x: 520, y: 1980, angle: -0.5, walkPhase: 0, moving: false, stamina: 1,
      jacket: '#12b5a5', pants: '#24425e', skin: '#d99e6a', cap: '#ff6b4a',
      carrying: false, name: 'Kamu · Kurir',
    },
    vehicle: { x: 610, y: 1930, angle: -0.5, speed: 0, color: '#ff6b4a' },
    mode: 'foot',
    camera: { x: 560, y: 1950, zoom: 0.82 },
    time: 0, dusk: 0.12,
    coins: 40, xp: 0, level: 1,
    upgrades: { boots: 0, engine: 0, bag: 0, lantern: 0 },
    dayIdx: 0, jobIdx: 0, job: null, route: [],
    screen: shot ? 'play' : 'menu',
    toast: null, prompt: null, particles: [],
    clouds: Array.from({ length: 12 }, () => ({ x: rnd() * WORLD.w, y: rnd() * WORLD.h, v: 12 + rnd() * 20 })),
    birds: Array.from({ length: 14 }, () => ({ x: rnd() * WORLD.w, y: rnd() * WORLD.h, phase: rnd() * 6, v: 40 + rnd() * 50 })),
    stats: { jobsDone: 0, coinsEarned: 0, grades: { S: 0, A: 0, B: 0, C: 0 }, visited: new Set(['pelabuhan']) },
    shopRects: [], menuButton: null, stepTimer: 0, routeTimer: 0,
  };
}

let game = freshGame();

function toast(title, sub = null, life = 3.2) {
  game.toast = { title, sub, life };
}

function burst(x, y, colors, n = 26, power = 190) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = 40 + Math.random() * power;
    game.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 70,
      r: 3 + Math.random() * 5, life: 0.9 + Math.random() * 0.7,
      maxLife: 1.4, color: colors[i % colors.length],
    });
  }
}

function startJob() {
  const day = CAMPAIGN[game.dayIdx];
  if (!day || game.jobIdx >= day.jobs.length) { game.job = null; game.route = []; return; }
  const def = day.jobs[game.jobIdx];
  const job = { def, timeLeft: def.time, shards: null, viaIdx: 0, phase: 'go' };
  if (def.kind === 'deliver') {
    job.phase = 'pickup';
    job.targetId = def.from;
    job.headline = `Ambil ${def.item} di ${landmarkById(def.from).name}`;
  } else if (def.kind === 'checkpoint') {
    job.targetId = def.via[0];
    job.headline = `${def.text} — checkpoint 1/${def.via.length + 1}`;
  } else if (def.kind === 'shards') {
    job.targetId = def.to;
    job.headline = def.text;
    const c = landmarkById(def.to);
    const rnd = makeRng(1000 + game.dayIdx * 37 + game.jobIdx * 101);
    job.shards = Array.from({ length: def.count }, (_, i) => {
      const a = (i / def.count) * Math.PI * 2 + rnd() * 0.5;
      const d = 190 + rnd() * 230;
      return { x: c.x + Math.cos(a) * d, y: c.y + Math.sin(a) * d * 0.75, taken: false };
    });
  } else {
    job.targetId = def.to;
    job.headline = def.text;
  }
  const t = landmarkById(job.targetId);
  job.targetPos = { x: t.x, y: t.y };
  game.job = job;
  refreshRoute();
}

function refreshRoute() {
  if (!game.job) { game.route = []; return; }
  const from = nearestNode(game.player.x, game.player.y);
  game.route = routeBetween(from, game.job.targetId);
  const t = landmarkById(game.job.targetId);
  game.job.targetPos = { x: t.x, y: t.y };
}

function gradeFor(ratio) {
  if (ratio >= 0.45) return 'S';
  if (ratio >= 0.3) return 'A';
  if (ratio >= 0.15) return 'B';
  return 'C';
}

function completeJob() {
  const job = game.job;
  const def = job.def;
  const ratio = Math.max(0, job.timeLeft / def.time);
  const grade = gradeFor(ratio);
  const coinBonus = Math.round(def.coins * ratio * 0.6);
  const coins = Math.round((def.coins + coinBonus) * (1 + game.upgrades.bag * 0.15));
  const xp = Math.round(def.xp * (1 + game.upgrades.lantern * 0.2));
  game.coins += coins;
  game.xp += xp;
  game.level = 1 + Math.floor(game.xp / 220);
  game.stats.jobsDone += 1;
  game.stats.coinsEarned += coins;
  game.stats.grades[grade] += 1;
  game.player.carrying = false;
  burst(game.player.x, game.player.y - 30, ['#ffc93c', '#ff6b4a', '#12b5a5', '#ffffff'], 42, 260);
  sound.deliver();
  toast(`✅ ${def.item} terkirim! Grade ${grade}`,
    `+🪙 ${coins} koin (bonus waktu ${coinBonus}) · +⭐ ${xp} XP`);
  game.jobIdx += 1;
  if (game.jobIdx >= CAMPAIGN[game.dayIdx].jobs.length) {
    game.job = null; game.route = [];
    if (game.dayIdx >= CAMPAIGN.length - 1) {
      game.screen = 'win'; sound.fanfare();
    } else {
      game.screen = 'dayend'; sound.fanfare();
    }
  } else {
    startJob();
  }
}

function failJob() {
  const def = game.job.def;
  sound.denied();
  toast('⏰ Waktu habis!', `Pekerjaan ${def.item} diulang — hadiah tetap menanti.`, 3.4);
  game.player.carrying = false;
  startJob();
}

function advanceJobTarget() {
  const job = game.job;
  const def = job.def;
  if (job.phase === 'pickup') {
    job.phase = 'go';
    job.targetId = def.to;
    job.headline = def.text;
    game.player.carrying = true;
    sound.pickup();
    toast(`📦 ${def.item} diambil!`, `Antar ke ${landmarkById(def.to).name} sebelum waktu habis.`, 2.6);
    refreshRoute();
    return;
  }
  if (def.kind === 'checkpoint') {
    const stops = [...def.via, def.to];
    job.viaIdx += 1;
    if (job.viaIdx >= stops.length) { completeJob(); return; }
    job.targetId = stops[job.viaIdx];
    job.headline = `${def.text} — checkpoint ${job.viaIdx + 1}/${stops.length}`;
    sound.pickup();
    toast(`🏁 Checkpoint ${job.viaIdx}/${stops.length}!`, `Lanjut ke ${landmarkById(job.targetId).name}.`, 2.2);
    refreshRoute();
    return;
  }
  completeJob();
}

function buyUpgrade(id) {
  const def = UPGRADES.find((u) => u.id === id);
  const level = game.upgrades[id];
  if (level >= def.max) { sound.denied(); return; }
  const cost = upgradeCost(def, level);
  if (game.coins < cost) {
    sound.denied();
    toast('🪙 Koin belum cukup', `${def.name} butuh ${cost} koin — selesaikan tugas dulu.`, 2.4);
    return;
  }
  game.coins -= cost;
  game.upgrades[id] += 1;
  sound.buy();
  toast(`${def.icon} ${def.name} level ${game.upgrades[id]}!`, def.desc, 2.6);
}

function collide(x, y, r) {
  if (!islandContains(x, y)) return true;
  const lakeD = Math.hypot((x - 1180) / 300, (y - 760) / 205);
  if (lakeD < 0.92) return true;
  for (const c of game.colliders) {
    if (Math.abs(c.x - x) > 90 || Math.abs(c.y - y) > 90) continue;
    if (Math.hypot(c.x - x, c.y - y) < c.r + r) return true;
  }
  return false;
}

function moveActor(actor, dx, dy, r) {
  if (!collide(actor.x + dx, actor.y, r)) actor.x += dx;
  if (!collide(actor.x, actor.y + dy, r)) actor.y += dy;
}

function updatePlayer(dt) {
  const axis = input.axis();
  const p = game.player;
  const boots = 1 + game.upgrades.boots * 0.12;
  if (game.mode === 'foot') {
    const sprinting = input.sprint && p.stamina > 0.02 && (axis.x || axis.y);
    const speed = (sprinting ? 330 : 205) * boots;
    if (sprinting) p.stamina = Math.max(0, p.stamina - dt * (0.32 - game.upgrades.lantern * 0.03));
    else p.stamina = Math.min(1, p.stamina + dt * 0.22);
    p.moving = Boolean(axis.x || axis.y);
    if (p.moving) {
      p.angle = Math.atan2(axis.y, axis.x);
      p.walkPhase += dt * (sprinting ? 13 : 9.5);
      moveActor(p, axis.x * speed * dt, axis.y * speed * dt, 16);
      game.stepTimer -= dt;
      if (game.stepTimer <= 0) { sound.step(); game.stepTimer = sprinting ? 0.24 : 0.34; }
    }
    game.vehicle.speed = 0;
  } else {
    const v = game.vehicle;
    const engine = 1 + game.upgrades.engine * 0.14;
    const throttle = -axis.y; // W drives forward, S brakes/reverses
    const steer = axis.x;
    const maxSpeed = (input.sprint ? 640 : 500) * engine;
    if (throttle > 0) v.speed += 430 * engine * dt;
    else if (throttle < 0) v.speed -= (v.speed > 10 ? 620 : 260) * dt;
    else v.speed -= v.speed * 0.9 * dt;
    v.speed = Math.max(-170, Math.min(maxSpeed, v.speed));
    if (Math.abs(v.speed) > 4) {
      v.angle += steer * dt * 2.15 * Math.sign(v.speed) * Math.min(1, Math.abs(v.speed) / 220);
    }
    const nx = v.x + Math.cos(v.angle) * v.speed * dt;
    const ny = v.y + Math.sin(v.angle) * v.speed * dt;
    if (!collide(nx, ny, 22)) { v.x = nx; v.y = ny; }
    else if (Math.abs(v.speed) > 120) { sound.bump(); v.speed *= -0.25; burst(v.x, v.y, ['#d9e2e8'], 8, 90); }
    else v.speed = 0;
    p.x = v.x; p.y = v.y; p.angle = v.angle; p.moving = Math.abs(v.speed) > 20;
    p.stamina = Math.min(1, p.stamina + dt * 0.3);
    if (Math.abs(v.speed) > 260 && Math.random() < 0.5) {
      game.particles.push({
        x: v.x - Math.cos(v.angle) * 34, y: v.y - Math.sin(v.angle) * 34 + 8,
        vx: -Math.cos(v.angle) * 40, vy: -20, r: 5 + Math.random() * 6,
        life: 0.55, maxLife: 0.55, color: 'rgba(230,220,200,0.8)',
      });
    }
    sound.setEngine(true, Math.abs(v.speed) / 640);
  }
  if (game.mode === 'foot') sound.setEngine(false);

  // Interact: mount / dismount the scooter.
  const nearVehicle = Math.hypot(p.x - game.vehicle.x, p.y - game.vehicle.y) < 86;
  game.prompt = null;
  if (game.mode === 'foot' && nearVehicle) game.prompt = 'Tekan E — naik motor 🏍';
  if (game.mode === 'ride' && Math.abs(game.vehicle.speed) < 60) game.prompt = 'Tekan E — turun motor';
  if (input.wasPressed('e')) {
    if (game.mode === 'foot' && nearVehicle) {
      game.mode = 'ride'; sound.horn();
      toast('🏍 Gas!', 'W maju · S rem/mundur · A/D belok · Shift gas penuh', 2.4);
    } else if (game.mode === 'ride') {
      game.mode = 'foot';
      p.x = game.vehicle.x + Math.cos(game.vehicle.angle + Math.PI / 2) * 44;
      p.y = game.vehicle.y + Math.sin(game.vehicle.angle + Math.PI / 2) * 44;
      game.vehicle.speed = 0; sound.click();
    }
  }

  // Coins.
  for (const c of game.world.coins) {
    if (c.taken) continue;
    if (Math.hypot(p.x - c.x, p.y - c.y) < 42) {
      c.taken = true; game.coins += 5; game.stats.coinsEarned += 5;
      sound.coin(); burst(c.x, c.y - 8, ['#ffc93c', '#fff3c4'], 10, 110);
    }
  }
  // Landmark discovery.
  for (const l of LANDMARKS) {
    if (Math.hypot(p.x - l.x, p.y - l.y) < 190 && !game.stats.visited.has(l.id)) {
      game.stats.visited.add(l.id);
      game.coins += 15;
      toast(`${l.icon} ${l.name}`, `${l.blurb} · +🪙 15 penemuan`, 2.8);
      sound.pickup();
    }
  }
}

function updateJob(dt) {
  const job = game.job;
  if (!job) return;
  job.timeLeft -= dt;
  if (job.timeLeft <= 0) { failJob(); return; }
  const p = game.player;
  if (job.shards) {
    let left = 0;
    for (const s of job.shards) {
      if (s.taken) continue;
      if (Math.hypot(p.x - s.x, p.y - s.y) < 58) {
        s.taken = true; sound.coin();
        burst(s.x, s.y - 16, ['#ffc93c', '#ff8fab'], 16, 150);
        const got = job.shards.filter((q) => q.taken).length;
        toast(`🏮 ${got}/${job.shards.length} terkumpul`, null, 1.4);
      } else left += 1;
    }
    if (left === 0) completeJob();
    return;
  }
  const t = landmarkById(job.targetId);
  if (Math.hypot(p.x - t.x, p.y - t.y) < 105) advanceJobTarget();
}

function updateWorld(dt) {
  for (const npc of game.npcs) {
    npc.bubble = Math.max(0, npc.bubble - dt);
    npc.wait -= dt;
    const dx = npc.tx - npc.x; const dy = npc.ty - npc.y;
    const d = Math.hypot(dx, dy);
    if (d < 24 || npc.wait < -14) {
      npc.moving = false;
      if (npc.wait <= 0) {
        npc.tx = npc.home.x + (Math.random() - 0.5) * 420;
        npc.ty = npc.home.y + (Math.random() - 0.5) * 300;
        npc.wait = 2 + Math.random() * 5;
        if (Math.hypot(npc.x - game.player.x, npc.y - game.player.y) < 330 && Math.random() < 0.6) {
          npc.line = NPC_LINES[Math.floor(Math.random() * NPC_LINES.length)];
          npc.bubble = 3;
        }
      }
    } else {
      npc.moving = true;
      npc.angle = Math.atan2(dy, dx);
      npc.walkPhase += dt * 8;
      npc.x += (dx / d) * 62 * dt;
      npc.y += (dy / d) * 62 * dt;
    }
  }
  for (const tr of game.traffic) {
    const target = tr.path[tr.seg + 1] || tr.path[tr.path.length - 1];
    if (!target) continue;
    const dx = target.x - tr.x; const dy = target.y - tr.y;
    const d = Math.hypot(dx, dy);
    if (d < 30) {
      tr.seg += 1;
      if (tr.seg >= tr.path.length - 1) {
        const back = tr.from; tr.from = tr.to; tr.to = back;
        tr.path = routeBetween(tr.from, tr.to); tr.seg = 0;
      }
    } else {
      tr.angle = Math.atan2(dy, dx);
      tr.rider.angle = tr.angle;
      tr.x += (dx / d) * tr.speed * dt;
      tr.y += (dy / d) * tr.speed * dt;
    }
  }
  for (const c of game.clouds) {
    c.x += c.v * dt;
    if (c.x > WORLD.w + 300) c.x = -300;
  }
  for (const b of game.birds) {
    b.x += b.v * dt; b.y += Math.sin(game.time * 0.7 + b.phase) * 14 * dt;
    if (b.x > WORLD.w + 80) { b.x = -80; b.y = Math.random() * WORLD.h; }
  }
  for (const p of game.particles) {
    p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt;
  }
  game.particles = game.particles.filter((p) => p.life > 0);
  if (game.toast) game.toast.life -= dt;
  // Golden-hour cycle: dusk deepens through each in-game day.
  const dayProgress = game.jobIdx / 3;
  game.dusk = 0.1 + dayProgress * 0.4 + Math.sin(game.time * 0.02) * 0.05;
}

function updateCamera(dt) {
  const targetZoom = game.mode === 'ride' ? 0.72 : 0.88;
  const zoomKey = input.keys.has('+') || input.keys.has('=') ? 1.25
    : input.keys.has('-') || input.keys.has('_') ? 0.72 : targetZoom;
  game.camera.zoom += (zoomKey - game.camera.zoom) * Math.min(1, dt * 3);
  const look = game.mode === 'ride' ? 90 : 30;
  const tx = game.player.x + Math.cos(game.player.angle) * look;
  const ty = game.player.y + Math.sin(game.player.angle) * look;
  game.camera.x += (tx - game.camera.x) * Math.min(1, dt * 4.5);
  game.camera.y += (ty - game.camera.y) * Math.min(1, dt * 4.5);
}

function clicked(rect) {
  if (!rect || !input.wasPressed('pointer')) return false;
  const { x, y } = input.mouse;
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

function restart() {
  const keepScreen = 'play';
  game = freshGame();
  game.screen = keepScreen;
  startJob();
  toast('🏮 Hari 1 — Pelabuhan Senja', 'Ambil peti rempah, lalu ikuti rute emas!', 3.4);
}

// Screenshot staging: deterministic, rich states for the dossier renders.
function stageShot(name) {
  game.screen = 'play';
  game.coins = 486; game.xp = 640; game.level = 3;
  game.upgrades = { boots: 2, engine: 3, bag: 2, lantern: 1 };
  game.dayIdx = 2; game.jobIdx = 1;
  game.stats.jobsDone = 7; game.stats.coinsEarned = 720;
  game.stats.grades = { S: 3, A: 3, B: 1, C: 0 };
  game.stats.visited = new Set(LANDMARKS.slice(0, 7).map((l) => l.id));
  startJob();
  if (name === 'world') {
    game.player.x = 1220; game.player.y = 1705; game.player.angle = -0.32;
    game.player.carrying = true; game.player.moving = true; game.player.walkPhase = 2.2;
    game.vehicle.x = 1120; game.vehicle.y = 1790; game.vehicle.angle = -0.4;
    game.camera.x = 1430; game.camera.y = 1570; game.camera.zoom = 0.72;
    game.job.timeLeft = 118;
    toast('🏁 Balap checkpoint dimulai!', 'Ikuti rute emas: Kota → Sawah → Pantai', 99);
  } else if (name === 'vehicle') {
    game.mode = 'ride';
    game.vehicle.x = 1960; game.vehicle.y = 1280; game.vehicle.angle = -0.62; game.vehicle.speed = 430;
    game.player.x = game.vehicle.x; game.player.y = game.vehicle.y; game.player.angle = -0.62;
    game.player.carrying = true;
    game.camera.x = 2020; game.camera.y = 1220; game.camera.zoom = 0.74;
    game.job.timeLeft = 96;
    toast('🏍 69 km/j di jalur Bengkel Roda', 'Checkpoint Kota Kala di ujung rute emas', 99);
  } else if (name === 'map') {
    game.player.x = 1220; game.player.y = 1705; game.player.angle = -0.32;
    game.camera.x = 1430; game.camera.y = 1570; game.camera.zoom = 0.72;
    game.screen = 'map';
  } else if (name === 'shop') {
    game.player.x = 2080; game.player.y = 1120;
    game.camera.x = 2080; game.camera.y = 1080; game.camera.zoom = 0.8;
    game.screen = 'shop';
  }
  refreshRoute();
}

startJob();
if (shot) stageShot(shot);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  game.time += dt;

  if (input.wasPressed('pointer')) sound.unlock();
  if (input.pressed.size) sound.unlock();

  if (game.screen === 'menu') {
    updateWorld(dt);
    game.camera.x = 1500 + Math.sin(game.time * 0.08) * 420;
    game.camera.y = 1450 + Math.cos(game.time * 0.06) * 260;
    game.camera.zoom = 0.62;
    if (input.wasPressed('enter') || input.wasPressed(' ') || clicked(game.menuButton)) {
      game.screen = 'play'; sound.fanfare();
      toast('🏮 Hari 1 — Pelabuhan Senja', 'Ambil peti rempah di pelabuhan, motor parkir di dekatmu!', 4);
    }
  } else if (game.screen === 'play') {
    if (!shot) {
      updatePlayer(dt);
      updateJob(dt);
      updateCamera(dt);
    }
    updateWorld(dt);
    game.routeTimer -= dt;
    if (game.routeTimer <= 0) { refreshRoute(); game.routeTimer = 0.8; }
    if (input.wasPressed('m')) { game.screen = 'map'; sound.click(); }
    if (input.wasPressed('b')) { game.screen = 'shop'; sound.click(); }
    if (input.wasPressed('h')) { game.screen = 'help'; sound.click(); }
    if (input.wasPressed('r')) restart();
    if (input.wasPressed('0')) toast(sound.toggleMute() ? '🔇 Suara mati' : '🔊 Suara nyala', null, 1.6);
  } else if (game.screen === 'map') {
    updateWorld(dt);
    if (input.wasPressed('m') || input.wasPressed('escape') || input.wasPressed('pointer')) game.screen = 'play';
  } else if (game.screen === 'shop') {
    updateWorld(dt);
    for (let i = 0; i < 4; i++) if (input.wasPressed(String(i + 1))) buyUpgrade(UPGRADES[i].id);
    if (input.pressed.has('pointer')) {
      for (const r of game.shopRects) if (clicked(r)) buyUpgrade(r.id);
    }
    if (input.wasPressed('b') || input.wasPressed('escape')) game.screen = 'play';
  } else if (game.screen === 'help') {
    if (input.wasPressed('h') || input.wasPressed('escape') || input.wasPressed('pointer')) game.screen = 'play';
  } else if (game.screen === 'dayend' || game.screen === 'win') {
    updateWorld(dt);
    const go = input.wasPressed('enter') || input.wasPressed(' ') || clicked(game.menuButton);
    if (game.screen === 'win' && (go || input.wasPressed('r'))) restart();
    else if (game.screen === 'dayend' && go) {
      game.dayIdx += 1; game.jobIdx = 0;
      const home = landmarkById('kota');
      game.player.x = home.x; game.player.y = home.y + 130;
      game.vehicle.x = home.x + 90; game.vehicle.y = home.y + 150;
      game.mode = 'foot';
      startJob();
      game.screen = 'play';
      toast(`☀ Hari ${game.dayIdx + 1} — ${CAMPAIGN[game.dayIdx].title}`, game.job.headline, 3.6);
    }
  }

  // Touch buttons (drawn as DOM-free canvas chips on small screens).
  drawWorld(ctx, game, vw, vh);
  if (game.screen !== 'menu') {
    drawQuestCard(ctx, game, vw);
    drawTopBar(ctx, game, vw);
    drawMinimap(ctx, game, vw);
    drawBottomBar(ctx, game, vw, vh);
  }
  drawToast(ctx, game, vw, vh);
  if (game.screen === 'menu') drawMenu(ctx, game, vw, vh);
  if (game.screen === 'map') drawFullMap(ctx, game, vw, vh);
  if (game.screen === 'shop') drawShop(ctx, game, vw, vh);
  if (game.screen === 'help') drawHelp(ctx, vw, vh);
  if (game.screen === 'dayend') drawSummary(ctx, game, vw, vh, false);
  if (game.screen === 'win') drawSummary(ctx, game, vw, vh, true);
  drawTouchChips();

  input.endFrame();
  requestAnimationFrame(frame);
}

function drawTouchChips() {
  if (vw >= 760 || game.screen !== 'play') return;
  const chips = [
    { label: 'E 🏍', x: vw - 92, y: vh - 240, key: 'e' },
    { label: 'SPRINT', x: vw - 92, y: vh - 172, key: 'sprint' },
    { label: '🗺', x: vw - 92, y: vh - 308, key: 'm' },
  ];
  for (const chip of chips) {
    ctx.fillStyle = 'rgba(23,36,46,0.78)';
    ctx.beginPath(); ctx.arc(chip.x + 34, chip.y + 28, 32, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,246,227,0.5)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.font = 'bold 14px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillStyle = '#fff6e3'; ctx.fillText(chip.label, chip.x + 34, chip.y + 33);
    if (input.mouse.down && Math.hypot(input.mouse.x - (chip.x + 34), input.mouse.y - (chip.y + 28)) < 34) {
      if (chip.key === 'sprint') input.touchButtons.sprint = true;
      else input.pressed.add(chip.key);
    } else if (chip.key === 'sprint') input.touchButtons.sprint = false;
  }
  if (input.joy.active) {
    ctx.strokeStyle = 'rgba(255,246,227,0.6)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(input.joy.ox, input.joy.oy, 52, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(255,201,60,0.85)';
    ctx.beginPath(); ctx.arc(input.joy.ox + input.joy.dx * 40, input.joy.oy + input.joy.dy * 40, 22, 0, Math.PI * 2); ctx.fill();
  }
}

requestAnimationFrame(frame);

// Test hook: lets a headless check read state without poking the DOM.
window.__lenteraRimba = { get game() { return game; }, startJob, buyUpgrade, restart };
