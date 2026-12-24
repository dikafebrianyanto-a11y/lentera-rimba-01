// Screen-space UI: quest card, minimap, full island map, upgrade shop,
// campaign summary and the title screen. All drawn on the same canvas.
import { WORLD, LANDMARKS, ROAD_LINKS, nodePos, PALETTE, UPGRADES, upgradeCost, CAMPAIGN } from './config.js';
import { roundRect } from './render.js';
import { islandContains } from './world.js';

function panel(ctx, x, y, w, h, fill = 'rgba(23,36,46,0.82)') {
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  roundRect(ctx, x + 4, y + 6, w, h, 18); ctx.fill();
  ctx.fillStyle = fill;
  roundRect(ctx, x, y, w, h, 18); ctx.fill();
  ctx.strokeStyle = 'rgba(255,246,227,0.35)'; ctx.lineWidth = 2; ctx.stroke();
}

function text(ctx, str, x, y, size, color = '#fff6e3', align = 'left', weight = 'bold') {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align; ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

// Shared island sketch used by both the minimap and the full map.
function sketchIsland(ctx, x, y, w, h) {
  const sx = w / WORLD.w; const sy = h / WORLD.h;
  const px = (wx) => x + wx * sx; const py = (wy) => y + wy * sy;
  ctx.save();
  roundRect(ctx, x, y, w, h, 16); ctx.clip();
  ctx.fillStyle = PALETTE.sea; ctx.fillRect(x, y, w, h);
  // Land sampled on a coarse grid keeps the silhouette honest.
  const cell = Math.max(6, w / 72);
  ctx.fillStyle = PALETTE.grass;
  for (let gy = 0; gy < h; gy += cell) {
    for (let gx = 0; gx < w; gx += cell) {
      if (islandContains(gx / sx, gy / sy)) ctx.fillRect(x + gx, y + gy, cell + 1, cell + 1);
    }
  }
  ctx.fillStyle = '#2e8fb8';
  ctx.beginPath(); ctx.ellipse(px(1180), py(760), 310 * sx, 215 * sy, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#8a5a44';
  ctx.beginPath();
  ctx.moveTo(px(2630), py(700)); ctx.lineTo(px(2780), py(470)); ctx.lineTo(px(2930), py(700));
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(110,86,62,0.9)'; ctx.lineWidth = Math.max(2, w / 190);
  ctx.lineCap = 'round';
  for (const [a, b] of ROAD_LINKS) {
    const p = nodePos(a); const q = nodePos(b);
    ctx.beginPath(); ctx.moveTo(px(p.x), py(p.y)); ctx.lineTo(px(q.x), py(q.y)); ctx.stroke();
  }
  ctx.restore();
  return { px, py, sx, sy };
}

export function drawMinimap(ctx, game, vw) {
  const compact = vw < 760;
  const w = compact ? 148 : 248; const h = w * (WORLD.h / WORLD.w);
  const x = vw - w - 16; const y = compact ? 158 : 16;
  panel(ctx, x - 6, y - 6, w + 12, h + 34);
  const { px, py } = sketchIsland(ctx, x, y, w, h);
  // Route on the minimap.
  if (game.route && game.route.length > 1) {
    ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = 3; ctx.setLineDash([5, 5]);
    ctx.lineDashOffset = -game.time * 26;
    ctx.beginPath(); ctx.moveTo(px(game.player.x), py(game.player.y));
    for (const p of game.route) ctx.lineTo(px(p.x), py(p.y));
    ctx.stroke(); ctx.setLineDash([]);
  }
  for (const l of LANDMARKS) {
    ctx.fillStyle = l.color;
    ctx.beginPath(); ctx.arc(px(l.x), py(l.y), 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fff6e3'; ctx.lineWidth = 1.6; ctx.stroke();
  }
  if (game.job) {
    const t = LANDMARKS.find((l) => l.id === game.job.targetId);
    if (t) {
      const pulse = 8 + Math.sin(game.time * 5) * 2.5;
      ctx.strokeStyle = PALETTE.coral; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(px(t.x), py(t.y), pulse, 0, Math.PI * 2); ctx.stroke();
      text(ctx, '!', px(t.x), py(t.y) - 13, 16, PALETTE.coral, 'center');
    }
  }
  // Player arrow.
  ctx.save(); ctx.translate(px(game.player.x), py(game.player.y));
  ctx.rotate(game.player.angle);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(-6, -6); ctx.lineTo(-3, 0); ctx.lineTo(-6, 6);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = PALETTE.ink; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.restore();
  text(ctx, '🗺 PETA PULAU  ·  M', x + 4, y + h + 22, 14, '#ffe3b3');
}

export function drawTopBar(ctx, game, vw) {
  const day = CAMPAIGN[game.dayIdx];
  const label = `☀ Hari ${day.day}/7 · ${day.title}`;
  ctx.font = 'bold 17px system-ui, sans-serif';
  const w = ctx.measureText(label).width + 236;
  const x = Math.max(16, vw / 2 - w / 2);
  if (vw > 900) {
    panel(ctx, x, 14, w, 44);
    text(ctx, label, x + 18, 43, 17);
    text(ctx, `⭐ Lv ${game.level}`, x + w - 196, 43, 16, '#8fe3ff');
    text(ctx, `🪙 ${game.coins}`, x + w - 108, 43, 18, PALETTE.gold);
  }
}

export function drawQuestCard(ctx, game, vw) {
  const job = game.job;
  const w = Math.min(392, vw - 32);
  panel(ctx, 16, 16, w, job ? 128 : 92);
  if (!job) {
    text(ctx, '🏆 Kampanye selesai!', 34, 52, 22, PALETTE.gold);
    text(ctx, 'Kamu kurir legendaris Pulau Senja.', 34, 82, 16, '#ffe3b3', 'left', 'normal');
    return;
  }
  const def = job.def;
  text(ctx, `📦 TUGAS ${game.jobIdx + 1}/3 · ${def.item}`, 34, 46, 15, '#8fe3ff');
  // Wrap the job text to two lines.
  ctx.font = 'bold 19px system-ui, sans-serif';
  const words = job.headline.split(' ');
  let line = ''; let ly = 76;
  for (const word of words) {
    if (ctx.measureText(`${line} ${word}`).width > w - 40 && line) {
      text(ctx, line, 34, ly, 19); line = word; ly += 24;
    } else line = line ? `${line} ${word}` : word;
  }
  text(ctx, line, 34, ly, 19);
  const dist = Math.round(Math.hypot(game.player.x - job.targetPos.x, game.player.y - job.targetPos.y) / 10);
  const mins = Math.floor(job.timeLeft / 60);
  const secs = Math.floor(job.timeLeft % 60).toString().padStart(2, '0');
  const urgent = job.timeLeft < 25;
  text(ctx, `🎯 ${dist} m`, 34, 132, 16, PALETTE.gold);
  text(ctx, `⏱ ${mins}:${secs}`, 130, 132, 16, urgent ? '#ff8a7a' : '#ffe3b3');
  text(ctx, `🪙 +${def.coins}  ⭐ +${def.xp}`, 216, 132, 16, '#b8f0c8');
  // Timer bar.
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, 34, 140 - 24, 0, 0, 0); ctx.fill();
}

export function drawBottomBar(ctx, game, vw, vh) {
  const compact = vw < 760;
  const w = compact ? vw - 32 : 512;
  const x = 16; const y = vh - (compact ? 118 : 96);
  panel(ctx, x, y, w, compact ? 102 : 80);
  const modeLabel = game.mode === 'ride' ? '🏍 Naik motor' : '🚶 Jalan kaki';
  text(ctx, modeLabel, x + 16, y + 28, 16, '#8fe3ff');
  if (game.mode === 'ride') {
    const kmh = Math.round(Math.abs(game.vehicle.speed) * 0.16);
    text(ctx, `${kmh} km/j`, x + 150, y + 28, 16, PALETTE.gold);
  }
  text(ctx, `🪙 ${game.coins}   ⭐ Lv ${game.level} (${game.xp} XP)`, x + (compact ? 168 : 300), y + 28, 16, '#ffe3b3');
  // Stamina bar.
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, x + 16, y + 40, w - 32, 13, 7); ctx.fill();
  ctx.fillStyle = game.player.stamina > 0.25 ? PALETTE.teal : PALETTE.coral;
  roundRect(ctx, x + 16, y + 40, (w - 32) * game.player.stamina, 13, 7); ctx.fill();
  text(ctx, 'STAMINA', x + 22, y + 51, 10, '#10222e');
  if (!compact) {
    text(ctx, 'WASD gerak · Shift sprint · E naik/turun motor · M peta · B bengkel · H bantuan',
      x + 16, y + 72, 13.5, 'rgba(255,246,227,0.85)', 'left', 'normal');
  } else {
    text(ctx, 'Joystick kiri · tombol kanan: E / sprint', x + 16, y + 76, 13, 'rgba(255,246,227,0.85)', 'left', 'normal');
    text(ctx, `Hari ${game.dayIdx + 1}/7 · Tugas ${game.jobIdx + 1}/3`, x + 16, y + 96, 13, '#ffe3b3');
  }
  if (game.prompt) {
    ctx.font = 'bold 18px system-ui, sans-serif';
    const pw = ctx.measureText(game.prompt).width + 36;
    panel(ctx, vw / 2 - pw / 2, vh - 168, pw, 46, 'rgba(255,201,60,0.94)');
    text(ctx, game.prompt, vw / 2, vh - 138, 18, PALETTE.ink, 'center');
  }
}

export function drawToast(ctx, game, vw, vh) {
  if (!game.toast || game.toast.life <= 0) return;
  const a = Math.min(1, game.toast.life);
  ctx.globalAlpha = a;
  ctx.font = 'bold 24px system-ui, sans-serif';
  const w = Math.min(vw - 40, ctx.measureText(game.toast.title).width + 70);
  const x = vw / 2 - w / 2; const y = vh * (vw < 760 ? 0.38 : 0.2);
  panel(ctx, x, y, w, game.toast.sub ? 92 : 62, 'rgba(18,90,70,0.92)');
  text(ctx, game.toast.title, vw / 2, y + 40, 24, '#ffffff', 'center');
  if (game.toast.sub) text(ctx, game.toast.sub, vw / 2, y + 70, 16, '#ffe3b3', 'center', 'normal');
  ctx.globalAlpha = 1;
}

export function drawFullMap(ctx, game, vw, vh) {
  ctx.fillStyle = 'rgba(10,24,34,0.72)'; ctx.fillRect(0, 0, vw, vh);
  const w = Math.min(vw - 48, 1060); const h = Math.min(vh - 130, w * (WORLD.h / WORLD.w));
  const x = vw / 2 - w / 2; const y = 64;
  panel(ctx, x - 14, y - 46, w + 28, h + 104, 'rgba(23,36,46,0.94)');
  text(ctx, '🗺  PETA PULAU SENJA — 10 landmark, rute tugas emas', vw / 2, y - 14, 23, '#fff6e3', 'center');
  const { px, py } = sketchIsland(ctx, x, y, w, h);
  if (game.route && game.route.length > 1) {
    ctx.strokeStyle = 'rgba(23,36,46,0.6)'; ctx.lineWidth = 7; ctx.setLineDash([3, 15]);
    ctx.lineDashOffset = -game.time * 70;
    ctx.beginPath(); ctx.moveTo(px(game.player.x), py(game.player.y));
    for (const p of game.route) ctx.lineTo(px(p.x), py(p.y));
    ctx.stroke();
    ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = 4.5;
    ctx.beginPath(); ctx.moveTo(px(game.player.x), py(game.player.y));
    for (const p of game.route) ctx.lineTo(px(p.x), py(p.y));
    ctx.stroke(); ctx.setLineDash([]);
  }
  for (const l of LANDMARKS) {
    const isTarget = game.job && game.job.targetId === l.id;
    ctx.fillStyle = l.color;
    ctx.beginPath(); ctx.arc(px(l.x), py(l.y), isTarget ? 13 : 9, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fff6e3'; ctx.lineWidth = 2.5; ctx.stroke();
    text(ctx, l.icon, px(l.x), py(l.y) + 5, 14, '#fff', 'center');
    ctx.font = 'bold 15px system-ui, sans-serif';
    const label = l.name;
    const lw = ctx.measureText(label).width + 16;
    const lx = Math.max(x + 4, Math.min(x + w - lw - 4, px(l.x) - lw / 2));
    ctx.fillStyle = 'rgba(23,36,46,0.82)';
    roundRect(ctx, lx, py(l.y) + 14, lw, 24, 12); ctx.fill();
    text(ctx, label, lx + lw / 2, py(l.y) + 31, 15, isTarget ? PALETTE.gold : '#fff6e3', 'center');
    if (isTarget) text(ctx, '🎯 TUGAS DI SINI', px(l.x), py(l.y) - 22, 15, PALETTE.coral, 'center');
  }
  ctx.save(); ctx.translate(px(game.player.x), py(game.player.y)); ctx.rotate(game.player.angle);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-9, -9); ctx.lineTo(-4, 0); ctx.lineTo(-9, 9);
  ctx.closePath(); ctx.fill(); ctx.strokeStyle = PALETTE.ink; ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();
  text(ctx, '▲ kamu', px(game.player.x), py(game.player.y) - 18, 14, '#ffffff', 'center');
  const job = game.job;
  const foot = job
    ? `Tugas: ${job.headline} · hadiah 🪙 ${job.def.coins} + ⭐ ${job.def.xp} XP · tekan M / Esc untuk kembali`
    : 'Tekan M / Esc untuk kembali';
  text(ctx, foot, vw / 2, y + h + 40, 16, '#ffe3b3', 'center', 'normal');
}

export function drawShop(ctx, game, vw, vh) {
  ctx.fillStyle = 'rgba(10,24,34,0.72)'; ctx.fillRect(0, 0, vw, vh);
  const w = Math.min(vw - 40, 860); const h = Math.min(vh - 60, 560);
  const x = vw / 2 - w / 2; const y = vh / 2 - h / 2;
  panel(ctx, x, y, w, h, 'rgba(23,36,46,0.96)');
  text(ctx, '🔧 BENGKEL RODA — upgrade kurir', vw / 2, y + 48, 27, '#fff6e3', 'center');
  text(ctx, `🪙 Koin kamu: ${game.coins}   ·   ⭐ Level ${game.level}   ·   klik kartu / tekan 1-4 untuk membeli`,
    vw / 2, y + 80, 16, '#ffe3b3', 'center', 'normal');
  const cardW = (w - 70) / 2; const cardH = 168;
  game.shopRects = [];
  UPGRADES.forEach((def, i) => {
    const cx = x + 24 + (i % 2) * (cardW + 22);
    const cy = y + 104 + Math.floor(i / 2) * (cardH + 20);
    const level = game.upgrades[def.id];
    const maxed = level >= def.max;
    const cost = maxed ? null : upgradeCost(def, level);
    const afford = !maxed && game.coins >= cost;
    ctx.fillStyle = afford ? 'rgba(18,181,165,0.2)' : 'rgba(255,255,255,0.07)';
    roundRect(ctx, cx, cy, cardW, cardH, 16); ctx.fill();
    ctx.strokeStyle = afford ? PALETTE.teal : 'rgba(255,246,227,0.3)';
    ctx.lineWidth = 2.5; ctx.stroke();
    text(ctx, `${def.icon} ${def.name}`, cx + 18, cy + 38, 21);
    text(ctx, def.desc, cx + 18, cy + 66, 14.5, 'rgba(255,246,227,0.88)', 'left', 'normal');
    for (let s = 0; s < def.max; s++) {
      ctx.fillStyle = s < level ? PALETTE.gold : 'rgba(255,255,255,0.22)';
      roundRect(ctx, cx + 18 + s * 34, cy + 82, 27, 13, 6); ctx.fill();
    }
    text(ctx, `Level ${level}/${def.max}`, cx + 18, cy + 122, 15, '#8fe3ff');
    if (maxed) text(ctx, 'MAKSIMAL ✓', cx + cardW - 18, cy + 122, 17, PALETTE.gold, 'right');
    else text(ctx, `🪙 ${cost}`, cx + cardW - 18, cy + 122, 20, afford ? PALETTE.gold : '#ff8a7a', 'right');
    text(ctx, `[${i + 1}]`, cx + cardW - 18, cy + 38, 15, 'rgba(255,246,227,0.6)', 'right');
    game.shopRects.push({ x: cx, y: cy, w: cardW, h: cardH, id: def.id });
  });
  text(ctx, 'Tekan B / Esc untuk kembali ke jalanan', vw / 2, y + h - 24, 15, 'rgba(255,246,227,0.8)', 'center', 'normal');
}

export function drawMenu(ctx, game, vw, vh) {
  const g = ctx.createLinearGradient(0, 0, 0, vh);
  g.addColorStop(0, 'rgba(20,60,90,0.25)'); g.addColorStop(1, 'rgba(23,36,46,0.72)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, vw, vh);
  const w = Math.min(vw - 40, 780);
  const x = vw / 2 - w / 2; const y = Math.max(30, vh / 2 - 270);
  panel(ctx, x, y, w, 500, 'rgba(23,36,46,0.88)');
  text(ctx, '🏮 LENTERA RIMBA', vw / 2, y + 78, Math.min(58, w / 11), PALETTE.gold, 'center');
  text(ctx, 'Kurir Pulau Senja — open world 7 hari', vw / 2, y + 118, 22, '#8fe3ff', 'center');
  const lines = [
    'Jelajahi pulau seluas 10 landmark: pelabuhan, pasar lentera, kota,',
    'danau cermin, hutan pinus, gunung berapi sampai mercusuar utara.',
    'Jalan kaki atau naik motor, ikuti rute emas di peta, selesaikan',
    '21 pekerjaan kurir, kumpulkan koin, dan upgrade perlengkapanmu.',
  ];
  lines.forEach((line, i) => text(ctx, line, vw / 2, y + 162 + i * 27, 17, '#fff6e3', 'center', 'normal'));
  const feats = ['🗺 Peta + minimap + rute', '🏍 Motor & jalan kaki', '📦 21 tugas campaign', '🔧 4 jalur upgrade'];
  feats.forEach((f, i) => {
    const fx = x + 36 + (i % 2) * (w / 2 - 24);
    const fy = y + 292 + Math.floor(i / 2) * 52;
    ctx.fillStyle = 'rgba(18,181,165,0.18)';
    roundRect(ctx, fx, fy, w / 2 - 60, 42, 12); ctx.fill();
    text(ctx, f, fx + (w / 2 - 60) / 2, fy + 28, 16, '#ffe3b3', 'center');
  });
  const bw = 320; const bx = vw / 2 - bw / 2; const by = y + 404;
  ctx.fillStyle = PALETTE.coral;
  roundRect(ctx, bx, by, bw, 58, 29); ctx.fill();
  ctx.strokeStyle = '#fff6e3'; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, '▶  MULAI KERJA', vw / 2, by + 38, 24, '#ffffff', 'center');
  game.menuButton = { x: bx, y: by, w: bw, h: 58 };
  text(ctx, 'WASD / panah gerak · E naik motor · M peta · B bengkel', vw / 2, by + 88, 14.5, 'rgba(255,246,227,0.85)', 'center', 'normal');
}

export function drawSummary(ctx, game, vw, vh, isWin) {
  ctx.fillStyle = 'rgba(10,24,34,0.74)'; ctx.fillRect(0, 0, vw, vh);
  const w = Math.min(vw - 40, 640); const h = 470;
  const x = vw / 2 - w / 2; const y = vh / 2 - h / 2;
  panel(ctx, x, y, w, h, 'rgba(23,36,46,0.96)');
  const s = game.stats;
  if (isWin) {
    text(ctx, '🏆 KURIR LEGENDARIS!', vw / 2, y + 66, 36, PALETTE.gold, 'center');
    text(ctx, '7 hari, 21 pekerjaan, satu pulau ditaklukkan.', vw / 2, y + 102, 17, '#8fe3ff', 'center', 'normal');
  } else {
    text(ctx, `🌙 Hari ${game.dayIdx + 1} selesai!`, vw / 2, y + 66, 34, PALETTE.gold, 'center');
    text(ctx, CAMPAIGN[game.dayIdx].title, vw / 2, y + 102, 18, '#8fe3ff', 'center', 'normal');
  }
  const rows = [
    ['📦 Pekerjaan selesai', `${s.jobsDone}`],
    ['🪙 Koin terkumpul', `${s.coinsEarned}`],
    ['⭐ Level kurir', `${game.level} (${game.xp} XP)`],
    ['🏅 Grade S', `${s.grades.S}×`],
    ['🥈 Grade A / B / C', `${s.grades.A}× / ${s.grades.B}× / ${s.grades.C}×`],
    ['🗺 Landmark dikunjungi', `${s.visited.size}/10`],
  ];
  rows.forEach(([label, value], i) => {
    const ry = y + 152 + i * 42;
    ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.1)';
    roundRect(ctx, x + 36, ry - 28, w - 72, 38, 10); ctx.fill();
    text(ctx, label, x + 54, ry, 17);
    text(ctx, value, x + w - 54, ry, 17, PALETTE.gold, 'right');
  });
  const bw = 340; const bx = vw / 2 - bw / 2; const by = y + h - 78;
  ctx.fillStyle = PALETTE.coral; roundRect(ctx, bx, by, bw, 54, 27); ctx.fill();
  ctx.strokeStyle = '#fff6e3'; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, isWin ? '▶  MAIN LAGI (R)' : `▶  LANJUT HARI ${game.dayIdx + 2}`, vw / 2, by + 36, 21, '#ffffff', 'center');
  game.menuButton = { x: bx, y: by, w: bw, h: 54 };
}

export function drawHelp(ctx, vw, vh) {
  ctx.fillStyle = 'rgba(10,24,34,0.74)'; ctx.fillRect(0, 0, vw, vh);
  const w = Math.min(vw - 40, 620); const h = 440;
  const x = vw / 2 - w / 2; const y = vh / 2 - h / 2;
  panel(ctx, x, y, w, h, 'rgba(23,36,46,0.96)');
  text(ctx, '❓ Cara main', vw / 2, y + 52, 30, PALETTE.gold, 'center');
  const rows = [
    ['WASD / panah', 'Bergerak jalan kaki / mengemudi'],
    ['Shift', 'Sprint (stamina) / gas penuh'],
    ['E', 'Naik & turun motor'],
    ['M', 'Peta pulau penuh + rute tugas'],
    ['B', 'Bengkel upgrade (di mana saja)'],
    ['+ / −', 'Zoom kamera'],
    ['H / Esc', 'Bantuan / kembali'],
    ['R', 'Ulangi campaign'],
  ];
  rows.forEach(([key, desc], i) => {
    const ry = y + 104 + i * 40;
    ctx.fillStyle = 'rgba(255,201,60,0.16)';
    roundRect(ctx, x + 36, ry - 26, 150, 34, 9); ctx.fill();
    text(ctx, key, x + 111, ry, 15, PALETTE.gold, 'center');
    text(ctx, desc, x + 206, ry, 16, '#fff6e3', 'left', 'normal');
  });
}
