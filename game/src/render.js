// Canvas renderer: a bright top-down island with soft shadows, labelled
// landmarks, a dashed quest route and a living cast of villagers.
import { WORLD, LANDMARKS, ROAD_LINKS, nodePos, PALETTE } from './config.js';

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function islandPath(ctx) {
  const cx = WORLD.w / 2; const cy = WORLD.h / 2 + 60;
  ctx.beginPath();
  for (let i = 0; i <= 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const wobble = 1 - 0.04 * Math.sin(a * 5 + 1.3);
    const x = cx + Math.cos(a) * 1680 * wobble;
    const y = cy + Math.sin(a) * 1180 * wobble;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawSea(ctx, cam, vw, vh, t) {
  const g = ctx.createLinearGradient(0, 0, 0, vh);
  g.addColorStop(0, PALETTE.seaDeep); g.addColorStop(1, PALETTE.sea);
  ctx.fillStyle = g;
  ctx.fillRect(cam.x - vw / 2 - 60, cam.y - vh / 2 - 60, vw + 120, vh + 120);
  ctx.strokeStyle = 'rgba(191,238,240,0.35)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  const step = 190;
  const x0 = Math.floor((cam.x - vw / 2) / step) * step;
  const y0 = Math.floor((cam.y - vh / 2) / step) * step;
  for (let x = x0; x < cam.x + vw / 2 + step; x += step) {
    for (let y = y0; y < cam.y + vh / 2 + step; y += step) {
      const ph = Math.sin(t * 0.9 + x * 0.01 + y * 0.013) * 14;
      ctx.beginPath();
      ctx.moveTo(x + ph, y);
      ctx.quadraticCurveTo(x + 26 + ph, y - 9, x + 52 + ph, y);
      ctx.stroke();
    }
  }
}

function drawLand(ctx, t) {
  // Sand rim, then grass.
  islandPath(ctx);
  ctx.fillStyle = PALETTE.sand;
  ctx.fill();
  ctx.save();
  ctx.translate(WORLD.w / 2, WORLD.h / 2 + 60);
  ctx.scale(0.965, 0.95);
  ctx.translate(-WORLD.w / 2, -(WORLD.h / 2 + 60));
  islandPath(ctx);
  ctx.fillStyle = PALETTE.grass;
  ctx.fill();
  ctx.restore();
  // Northern arm + beach spit.
  for (const [x, y, rx, ry] of [[3120, 430, 330, 520], [3220, 2140, 420, 300]]) {
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.sand; ctx.fill();
    ctx.beginPath(); ctx.ellipse(x, y, rx * 0.9, ry * 0.9, 0, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.grass; ctx.fill();
  }
  // Meadow patches.
  ctx.fillStyle = 'rgba(143,206,98,0.55)';
  for (const [x, y, r] of [[1500, 900, 420], [900, 1500, 380], [2300, 1400, 460], [700, 1100, 300], [2900, 1200, 360]]) {
    ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.62, 0.4, 0, Math.PI * 2); ctx.fill();
  }
  // Forest shade + town plaza ground.
  ctx.fillStyle = 'rgba(31,107,74,0.35)';
  ctx.beginPath(); ctx.ellipse(620, 620, 470, 380, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.town;
  ctx.beginPath(); ctx.ellipse(1780, 1520, 360, 270, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(1080, 1760, 300, 225, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(430, 2080, 280, 210, 0, 0, Math.PI * 2); ctx.fill();

  // Lake Cermin with a shimmering rim.
  const lg = ctx.createRadialGradient(1180, 760, 40, 1180, 760, 300);
  lg.addColorStop(0, '#7fd4e8'); lg.addColorStop(1, '#2e8fb8');
  ctx.beginPath(); ctx.ellipse(1180, 760, 310, 215, -0.15, 0, Math.PI * 2);
  ctx.fillStyle = lg; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 5; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 3;
  for (let i = 0; i < 5; i++) {
    const y = 660 + i * 48; const ph = Math.sin(t * 1.4 + i * 2) * 22;
    ctx.beginPath(); ctx.moveTo(980 + ph, y); ctx.lineTo(1130 + ph, y); ctx.stroke();
  }
}

function drawRoads(ctx, game) {
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const pass of [[46, PALETTE.roadEdge], [36, PALETTE.road], [4, 'rgba(255,246,227,0.65)']]) {
    ctx.lineWidth = pass[0];
    ctx.strokeStyle = pass[1];
    if (pass[0] === 4) ctx.setLineDash([26, 30]); else ctx.setLineDash([]);
    for (const [a, b] of ROAD_LINKS) {
      const p = nodePos(a); const q = nodePos(b);
      const mx = (p.x + q.x) / 2 + Math.sin(p.x * 0.01 + q.y * 0.01) * 46;
      const my = (p.y + q.y) / 2 + Math.cos(p.y * 0.01 + q.x * 0.01) * 46;
      ctx.beginPath(); ctx.moveTo(p.x, p.y);
      ctx.quadraticCurveTo(mx, my, q.x, q.y); ctx.stroke();
    }
  }
  ctx.setLineDash([]);
  // Quest route: animated gold dashes from the player to the objective.
  const route = game.route;
  if (route && route.length > 1 && game.screen === 'play') {
    ctx.lineWidth = 9; ctx.strokeStyle = 'rgba(23,36,46,0.55)';
    ctx.setLineDash([4, 26]); ctx.lineDashOffset = -game.time * 90;
    ctx.beginPath();
    ctx.moveTo(game.player.x, game.player.y);
    for (const p of route) ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ctx.lineWidth = 6; ctx.strokeStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.moveTo(game.player.x, game.player.y);
    for (const p of route) ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawFields(ctx, world) {
  for (const f of world.fields) {
    ctx.fillStyle = f.alt ? PALETTE.field : PALETTE.fieldAlt;
    roundRect(ctx, f.x, f.y, f.w, f.h, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(140,100,20,0.5)'; ctx.lineWidth = 3; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2;
    for (let i = 1; i < 5; i++) {
      ctx.beginPath(); ctx.moveTo(f.x + 8, f.y + (f.h / 5) * i);
      ctx.lineTo(f.x + f.w - 8, f.y + (f.h / 5) * i); ctx.stroke();
    }
  }
}

function drawHouse(ctx, h) {
  ctx.save(); ctx.translate(h.x, h.y); ctx.rotate(h.rot);
  ctx.fillStyle = 'rgba(23,36,46,0.22)';
  roundRect(ctx, -h.w / 2 + 7, -h.h / 2 + 12, h.w, h.h, 8); ctx.fill();
  ctx.fillStyle = h.wall;
  roundRect(ctx, -h.w / 2, -h.h / 2, h.w, h.h, 8); ctx.fill();
  ctx.fillStyle = h.roof;
  ctx.beginPath();
  ctx.moveTo(-h.w / 2 - 5, -h.h * 0.08);
  ctx.lineTo(0, -h.h / 2 - 16);
  ctx.lineTo(h.w / 2 + 5, -h.h * 0.08);
  ctx.lineTo(h.w / 2 - 6, h.h * 0.3);
  ctx.lineTo(-h.w / 2 + 6, h.h * 0.3);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(-h.w * 0.3, h.h * 0.02, 11, 13);
  ctx.fillRect(h.w * 0.18, h.h * 0.02, 11, 13);
  ctx.fillStyle = '#7a4a2b';
  ctx.fillRect(-6, h.h * 0.08, 12, h.h * 0.42);
  ctx.restore();
}

function drawTree(ctx, t, time) {
  ctx.fillStyle = 'rgba(23,36,46,0.2)';
  ctx.beginPath(); ctx.ellipse(t.x + 8, t.y + t.r * 0.55, t.r * 0.85, t.r * 0.34, 0, 0, Math.PI * 2); ctx.fill();
  const sway = Math.sin(time * 1.1 + t.x * 0.02) * 2;
  if (t.pine) {
    ctx.fillStyle = '#6e4a2b'; ctx.fillRect(t.x - 4, t.y + t.r * 0.3, 8, t.r * 0.5);
    for (let i = 0; i < 3; i++) {
      const w = t.r * (1.05 - i * 0.26); const y = t.y + t.r * 0.45 - i * t.r * 0.52;
      ctx.fillStyle = i % 2 ? PALETTE.pine : PALETTE.forest;
      ctx.beginPath();
      ctx.moveTo(t.x - w + sway, y); ctx.lineTo(t.x + sway, y - t.r * 0.95); ctx.lineTo(t.x + w + sway, y);
      ctx.closePath(); ctx.fill();
    }
  } else {
    ctx.fillStyle = '#7a4a2b'; ctx.fillRect(t.x - 4, t.y, 8, t.r * 0.55);
    const greens = ['#3f9e4d', '#57b24a', '#2e8b57', '#74c365'];
    ctx.fillStyle = greens[Math.floor(t.hue * greens.length)];
    for (const [ox, oy, rr] of [[0, -t.r * 0.45, t.r * 0.78], [-t.r * 0.5, -t.r * 0.1, t.r * 0.55], [t.r * 0.5, -t.r * 0.1, t.r * 0.55]]) {
      ctx.beginPath(); ctx.arc(t.x + ox + sway, t.y + oy, rr, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath(); ctx.arc(t.x - t.r * 0.25 + sway, t.y - t.r * 0.65, t.r * 0.34, 0, Math.PI * 2); ctx.fill();
  }
}

function drawLandmark(ctx, l, time, isTarget) {
  const { x, y } = l;
  // Plaza disc.
  ctx.beginPath(); ctx.ellipse(x, y + 26, 92, 52, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,246,227,0.75)'; ctx.fill();
  ctx.strokeStyle = l.color; ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = 'rgba(23,36,46,0.22)';
  ctx.beginPath(); ctx.ellipse(x + 10, y + 34, 66, 26, 0, 0, Math.PI * 2); ctx.fill();

  if (l.kind === 'lighthouse') {
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? '#ffffff' : '#e23c4a';
      const w = 46 - i * 5;
      ctx.fillRect(x - w / 2, y + 22 - (i + 1) * 34, w, 34);
    }
    ctx.fillStyle = '#17242e'; ctx.fillRect(x - 20, y - 168, 40, 24);
    const glow = 0.55 + Math.sin(time * 2.4) * 0.2;
    ctx.fillStyle = `rgba(255,220,90,${glow})`;
    ctx.beginPath(); ctx.arc(x, y - 156, 15, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.translate(x, y - 156); ctx.rotate(time * 0.55);
    const beam = ctx.createLinearGradient(0, 0, 340, 0);
    beam.addColorStop(0, 'rgba(255,230,130,0.4)'); beam.addColorStop(1, 'rgba(255,230,130,0)');
    ctx.fillStyle = beam;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(340, -42); ctx.lineTo(340, 42); ctx.closePath(); ctx.fill();
    ctx.restore();
  } else if (l.kind === 'volcano') {
    ctx.fillStyle = '#6e4a3c';
    ctx.beginPath(); ctx.moveTo(x - 150, y + 60); ctx.lineTo(x, y - 170); ctx.lineTo(x + 150, y + 60); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#8a5a44';
    ctx.beginPath(); ctx.moveTo(x - 90, y + 60); ctx.lineTo(x, y - 170); ctx.lineTo(x + 40, y + 60); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ff7a3c';
    ctx.beginPath(); ctx.ellipse(x, y - 166, 34, 13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffb03c'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x + 8, y - 156);
    ctx.quadraticCurveTo(x + 34, y - 90, x + 16, y - 20); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    for (let i = 0; i < 3; i++) {
      const sy = y - 205 - i * 30 - ((time * 14 + i * 30) % 30);
      ctx.beginPath(); ctx.arc(x + Math.sin(time + i * 2) * 14, sy, 16 + i * 7, 0, Math.PI * 2); ctx.fill();
    }
  } else if (l.kind === 'town') {
    ctx.fillStyle = '#fff3da'; ctx.fillRect(x - 26, y - 118, 52, 140);
    ctx.fillStyle = '#c84b3c';
    ctx.beginPath(); ctx.moveTo(x - 36, y - 118); ctx.lineTo(x, y - 168); ctx.lineTo(x + 36, y - 118); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x, y - 82, 21, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#17242e'; ctx.lineWidth = 3; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, y - 82); ctx.lineTo(x, y - 97);
    ctx.moveTo(x, y - 82); ctx.lineTo(x + 12, y - 76); ctx.stroke();
    ctx.fillStyle = '#7a4a2b'; ctx.fillRect(x - 10, y - 22, 20, 44);
  } else if (l.kind === 'market') {
    for (let i = 0; i < 3; i++) {
      const sx = x - 78 + i * 78;
      ctx.fillStyle = '#fff3da'; ctx.fillRect(sx - 30, y - 26, 60, 52);
      ctx.fillStyle = ['#e07b39', '#c83c7d', '#12b5a5'][i];
      for (let s = 0; s < 4; s++) if (s % 2 === 0) ctx.fillRect(sx - 36 + s * 18, y - 52, 18, 28);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(sx - 36, y - 52, 72, 6);
      ctx.fillStyle = '#ffc93c';
      ctx.beginPath(); ctx.arc(sx, y + 4, 9, 0, Math.PI * 2); ctx.fill();
    }
    // Hanging lantern string.
    ctx.strokeStyle = 'rgba(23,36,46,0.6)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x - 110, y - 96);
    ctx.quadraticCurveTo(x, y - 62, x + 110, y - 96); ctx.stroke();
    for (let i = 0; i < 7; i++) {
      const lx = x - 96 + i * 32; const ly = y - 88 + Math.sin((i / 6) * Math.PI) * 20;
      ctx.fillStyle = ['#ff6b4a', '#ffc93c', '#ff8fab'][i % 3];
      ctx.beginPath(); ctx.ellipse(lx, ly, 9, 12, 0, 0, Math.PI * 2); ctx.fill();
    }
  } else if (l.kind === 'port') {
    ctx.fillStyle = '#8a6f52'; ctx.fillRect(x - 130, y + 30, 190, 26);
    ctx.fillStyle = '#6e563e';
    for (let i = 0; i < 6; i++) ctx.fillRect(x - 124 + i * 34, y + 30, 5, 26);
    for (const [ox, oy, c] of [[-52, -8, '#c8843c'], [-14, -8, '#a86a2e'], [-33, -38, '#e0a04c'], [38, -6, '#3c7dc8']]) {
      ctx.fillStyle = c; ctx.fillRect(x + ox, y + oy, 34, 30);
      ctx.strokeStyle = 'rgba(23,36,46,0.4)'; ctx.lineWidth = 2; ctx.strokeRect(x + ox, y + oy, 34, 30);
    }
    ctx.strokeStyle = '#17242e'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(x + 66, y + 26); ctx.lineTo(x + 66, y - 96); ctx.lineTo(x + 128, y - 96); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 118, y - 96); ctx.lineTo(x + 118, y - 58); ctx.stroke();
    ctx.fillStyle = '#e07b39'; ctx.fillRect(x + 102, y - 58, 32, 28);
  } else if (l.kind === 'garage') {
    ctx.fillStyle = '#e8e2ff'; ctx.fillRect(x - 66, y - 52, 132, 78);
    ctx.fillStyle = '#7d4fc8'; ctx.fillRect(x - 74, y - 74, 148, 26);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.fillText('BENGKEL RODA', x, y - 55);
    ctx.fillStyle = '#17242e'; ctx.fillRect(x - 44, y - 34, 88, 60);
    ctx.fillStyle = '#ffc93c'; ctx.beginPath(); ctx.arc(x + 46, y + 18, 15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#17242e'; ctx.beginPath(); ctx.arc(x + 46, y + 18, 7, 0, Math.PI * 2); ctx.fill();
  } else if (l.kind === 'farm') {
    ctx.fillStyle = '#b84a3c'; ctx.fillRect(x - 48, y - 44, 96, 70);
    ctx.fillStyle = '#7a2e24';
    ctx.beginPath(); ctx.moveTo(x - 58, y - 44); ctx.lineTo(x, y - 92); ctx.lineTo(x + 58, y - 44); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff3da'; ctx.fillRect(x - 17, y - 16, 34, 42);
    ctx.strokeStyle = '#b84a3c'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x - 17, y - 16); ctx.lineTo(x + 17, y + 26);
    ctx.moveTo(x + 17, y - 16); ctx.lineTo(x - 17, y + 26); ctx.stroke();
  } else if (l.kind === 'beach') {
    for (const [ox, c] of [[-64, '#ff6b4a'], [0, '#12b5a5'], [64, '#ffc93c']]) {
      ctx.strokeStyle = '#7a4a2b'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(x + ox, y + 26); ctx.lineTo(x + ox, y - 26); ctx.stroke();
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.arc(x + ox, y - 24, 40, Math.PI, 0); ctx.closePath(); ctx.fill();
    }
  } else if (l.kind === 'lake') {
    ctx.fillStyle = '#8a6f52'; ctx.fillRect(x - 14, y + 6, 120, 20);
    ctx.fillStyle = '#3c7dc8';
    ctx.beginPath(); ctx.moveTo(x + 92, y + 44); ctx.lineTo(x + 158, y + 44);
    ctx.lineTo(x + 142, y + 66); ctx.lineTo(x + 104, y + 66); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#7a4a2b'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x + 124, y + 44); ctx.lineTo(x + 124, y - 8); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(x + 124, y - 8); ctx.lineTo(x + 124, y + 36); ctx.lineTo(x + 152, y + 36); ctx.closePath(); ctx.fill();
  } else { // forest gate
    ctx.fillStyle = '#6e4a2b';
    ctx.fillRect(x - 58, y - 66, 14, 92); ctx.fillRect(x + 44, y - 66, 14, 92);
    ctx.fillRect(x - 70, y - 84, 140, 20);
    ctx.fillStyle = '#fff6e3'; ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.fillText('HUTAN PINUS', x, y - 69);
  }

  if (isTarget) {
    const bob = Math.sin(time * 4) * 8;
    ctx.fillStyle = PALETTE.coral;
    ctx.beginPath();
    ctx.arc(x, y - 196 + bob, 21, 0, Math.PI * 2);
    ctx.moveTo(x - 13, y - 182 + bob); ctx.lineTo(x, y - 152 + bob); ctx.lineTo(x + 13, y - 182 + bob);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.fillText('!', x, y - 188 + bob);
    ctx.strokeStyle = 'rgba(255,107,74,0.8)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(x, y + 26, 104 + Math.sin(time * 4) * 8, 60 + Math.sin(time * 4) * 5, 0, 0, Math.PI * 2); ctx.stroke();
  }
}

export function drawCharacter(ctx, c, time) {
  const bob = c.moving ? Math.abs(Math.sin(c.walkPhase)) * 4 : Math.sin(time * 2 + c.x * 0.01) * 1.2;
  const flip = Math.cos(c.angle) < 0 ? -1 : 1;
  ctx.fillStyle = 'rgba(23,36,46,0.28)';
  ctx.beginPath(); ctx.ellipse(c.x, c.y + 20, 17, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.translate(c.x, c.y - bob); ctx.scale(flip, 1);
  // Legs.
  const swing = c.moving ? Math.sin(c.walkPhase) * 11 : 0;
  ctx.strokeStyle = c.pants; ctx.lineWidth = 8; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 4); ctx.lineTo(swing, 20); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, 4); ctx.lineTo(-swing, 20); ctx.stroke();
  // Backpack + parcel.
  if (c.carrying) {
    ctx.fillStyle = '#c8843c'; roundRect(ctx, -19, -22, 15, 22, 4); ctx.fill();
    ctx.strokeStyle = '#8a5a24'; ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-19, -11); ctx.lineTo(-4, -11); ctx.stroke();
  }
  // Body jacket.
  ctx.fillStyle = c.jacket;
  roundRect(ctx, -12, -24, 24, 30, 9); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fillRect(-2, -24, 4, 30);
  // Arms.
  ctx.strokeStyle = c.jacket; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(8, -16); ctx.lineTo(8 - swing * 0.8, 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-8, -16); ctx.lineTo(-8 + swing * 0.8, 2); ctx.stroke();
  // Head + cap.
  ctx.fillStyle = c.skin; ctx.beginPath(); ctx.arc(1, -36, 12, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = c.cap;
  ctx.beginPath(); ctx.arc(1, -39, 12.5, Math.PI, 0); ctx.closePath(); ctx.fill();
  ctx.fillRect(4, -41, 15, 5);
  ctx.fillStyle = '#17242e'; ctx.beginPath(); ctx.arc(7, -35, 1.8, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (c.name) {
    ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'center';
    const w = ctx.measureText(c.name).width + 14;
    ctx.fillStyle = 'rgba(23,36,46,0.72)';
    roundRect(ctx, c.x - w / 2, c.y - 78 - bob, w, 20, 10); ctx.fill();
    ctx.fillStyle = '#fff6e3'; ctx.fillText(c.name, c.x, c.y - 64 - bob);
  }
}

export function drawScooter(ctx, v, rider, time) {
  ctx.fillStyle = 'rgba(23,36,46,0.3)';
  ctx.beginPath(); ctx.ellipse(v.x, v.y + 14, 34, 12, v.angle, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.translate(v.x, v.y); ctx.rotate(v.angle);
  // Wheels.
  ctx.fillStyle = '#17242e';
  ctx.beginPath(); ctx.arc(26, 0, 11, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(-26, 0, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d9e2e8';
  ctx.beginPath(); ctx.arc(26, 0, 5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(-26, 0, 5, 0, Math.PI * 2); ctx.fill();
  // Body.
  ctx.fillStyle = v.color || '#ff6b4a';
  roundRect(ctx, -30, -11, 58, 22, 11); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.5)'; roundRect(ctx, -26, -9, 40, 7, 4); ctx.fill();
  ctx.fillStyle = '#17242e'; roundRect(ctx, -24, -8, 26, 16, 7); ctx.fill(); // seat
  // Front shield + handlebar + lamp.
  ctx.fillStyle = v.color || '#ff6b4a';
  ctx.beginPath(); ctx.ellipse(28, 0, 10, 15, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#17242e'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(24, -16); ctx.lineTo(24, 16); ctx.stroke();
  ctx.fillStyle = '#ffe98a'; ctx.beginPath(); ctx.arc(36, 0, 6, 0, Math.PI * 2); ctx.fill();
  // Delivery box.
  ctx.fillStyle = '#12b5a5'; roundRect(ctx, -46, -14, 20, 28, 5); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('🏮', -36, 5);
  ctx.restore();
  if (rider) {
    const lean = Math.sin(time * 2) * 0.02;
    ctx.save(); ctx.translate(v.x, v.y - 6); ctx.rotate(lean);
    ctx.fillStyle = 'rgba(0,0,0,0)';
    ctx.restore();
    drawCharacter(ctx, { ...rider, x: v.x, y: v.y - 14, moving: false, walkPhase: 0 }, time);
  }
}

function drawCoin(ctx, c, time) {
  const squish = Math.abs(Math.cos(time * 3.2 + c.phase));
  ctx.fillStyle = 'rgba(23,36,46,0.2)';
  ctx.beginPath(); ctx.ellipse(c.x, c.y + 12, 11, 4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.translate(c.x, c.y + Math.sin(time * 2.6 + c.phase) * 3); ctx.scale(Math.max(0.18, squish), 1);
  ctx.fillStyle = PALETTE.gold; ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#d99a16'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#fff3c4'; ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('★', 0, 5);
  ctx.restore();
}

export function drawWorld(ctx, game, vw, vh) {
  const cam = game.camera;
  const t = game.time;
  ctx.save();
  ctx.translate(vw / 2, vh / 2);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
  const viewW = vw / cam.zoom; const viewH = vh / cam.zoom;
  const inView = (x, y, m = 160) => x > cam.x - viewW / 2 - m && x < cam.x + viewW / 2 + m
    && y > cam.y - viewH / 2 - m && y < cam.y + viewH / 2 + m;

  drawSea(ctx, cam, viewW, viewH, t);
  drawLand(ctx, t);
  drawFields(ctx, game.world);
  drawRoads(ctx, game);

  // Flowers, rocks, lamps, boats.
  for (const f of game.world.flowers) {
    if (!inView(f.x, f.y, 30)) continue;
    ctx.fillStyle = f.c; ctx.beginPath(); ctx.arc(f.x, f.y, 3.4, 0, Math.PI * 2); ctx.fill();
  }
  for (const r of game.world.rocks) {
    if (!inView(r.x, r.y)) continue;
    ctx.fillStyle = '#9aa5ad'; ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c3ccd2'; ctx.beginPath(); ctx.arc(r.x - r.r * 0.3, r.y - r.r * 0.3, r.r * 0.55, 0, Math.PI * 2); ctx.fill();
  }
  for (const b of game.world.boats) {
    const bx = b.x + Math.sin(t * 0.3 + b.drift) * 26;
    const by = b.y + Math.cos(t * 0.24 + b.drift) * 18;
    if (!inView(bx, by, 120)) continue;
    ctx.save(); ctx.translate(bx, by); ctx.rotate(b.rot + Math.sin(t * 0.4 + b.drift) * 0.12);
    ctx.fillStyle = '#a86a2e';
    ctx.beginPath(); ctx.moveTo(-34, 0); ctx.lineTo(34, 0); ctx.lineTo(22, 15); ctx.lineTo(-22, 15); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#6e4a2b'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -42); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(0, -42); ctx.lineTo(0, -4); ctx.lineTo(26, -4); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  for (const lamp of game.world.lamps) {
    if (!inView(lamp.x, lamp.y)) continue;
    ctx.strokeStyle = '#4a3a28'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(lamp.x, lamp.y); ctx.lineTo(lamp.x, lamp.y - 44); ctx.stroke();
    const glow = game.dusk > 0.25 ? 0.85 : 0.35;
    ctx.fillStyle = `rgba(255,201,60,${glow})`;
    ctx.beginPath(); ctx.ellipse(lamp.x, lamp.y - 54, 10, 13, 0, 0, Math.PI * 2); ctx.fill();
  }

  for (const c of game.world.coins) {
    if (!c.taken && inView(c.x, c.y, 60)) drawCoin(ctx, c, t);
  }
  // Quest shards / lampions waiting to be collected.
  if (game.job && game.job.shards) {
    for (const s of game.job.shards) {
      if (s.taken || !inView(s.x, s.y, 80)) continue;
      const bob = Math.sin(t * 3.4 + s.x) * 6;
      ctx.fillStyle = 'rgba(255,201,60,0.35)';
      ctx.beginPath(); ctx.arc(s.x, s.y - 18 + bob, 30, 0, Math.PI * 2); ctx.fill();
      ctx.font = '30px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('🏮', s.x, s.y - 6 + bob);
    }
  }

  // Y-sorted actors and scenery so the courier walks behind roofs and trees.
  const drawables = [];
  for (const h of game.world.houses) if (inView(h.x, h.y, 220)) drawables.push({ y: h.y + 26, fn: () => drawHouse(ctx, h) });
  for (const tr of game.world.trees) if (inView(tr.x, tr.y, 200)) drawables.push({ y: tr.y + tr.r * 0.5, fn: () => drawTree(ctx, tr, t) });
  for (const l of LANDMARKS) if (inView(l.x, l.y, 460)) {
    drawables.push({ y: l.y + 40, fn: () => drawLandmark(ctx, l, t, game.job && game.job.targetId === l.id) });
  }
  for (const npc of game.npcs) if (inView(npc.x, npc.y)) {
    drawables.push({ y: npc.y + 20, fn: () => {
      drawCharacter(ctx, npc, t);
      if (npc.bubble > 0) {
        ctx.font = '13px system-ui, sans-serif'; ctx.textAlign = 'center';
        const w = ctx.measureText(npc.line).width + 20;
        ctx.fillStyle = 'rgba(255,246,227,0.95)';
        roundRect(ctx, npc.x - w / 2, npc.y - 118, w, 26, 12); ctx.fill();
        ctx.fillStyle = PALETTE.ink; ctx.fillText(npc.line, npc.x, npc.y - 100);
      }
    } });
  }
  for (const tr of game.traffic) if (inView(tr.x, tr.y)) {
    drawables.push({ y: tr.y + 16, fn: () => drawScooter(ctx, tr, tr.rider, t) });
  }
  if (game.mode === 'foot') {
    drawables.push({ y: game.vehicle.y + 16, fn: () => drawScooter(ctx, game.vehicle, null, t) });
    drawables.push({ y: game.player.y + 20, fn: () => drawCharacter(ctx, game.player, t) });
  } else {
    drawables.push({ y: game.vehicle.y + 16, fn: () => drawScooter(ctx, game.vehicle, game.player, t) });
  }
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.fn();

  // Landmark name pills (always readable, the map-in-world promise).
  ctx.textAlign = 'center';
  for (const l of LANDMARKS) {
    if (!inView(l.x, l.y, 520)) continue;
    const label = `${l.icon} ${l.name}`;
    ctx.font = 'bold 19px system-ui, sans-serif';
    const w = ctx.measureText(label).width + 26;
    const ly = l.y - (l.kind === 'lighthouse' ? 252 : l.kind === 'volcano' ? 238 : 132);
    ctx.fillStyle = 'rgba(23,36,46,0.78)';
    roundRect(ctx, l.x - w / 2, ly - 22, w, 34, 17); ctx.fill();
    ctx.strokeStyle = l.color; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#fff6e3'; ctx.fillText(label, l.x, ly + 2);
  }

  // Particles (coin sparkles, delivery confetti, scooter dust).
  for (const p of game.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Cloud shadows drifting over the island.
  ctx.fillStyle = 'rgba(23,60,80,0.13)';
  for (const c of game.clouds) {
    if (!inView(c.x, c.y, 420)) continue;
    for (const [ox, oy, r] of [[0, 0, 130], [90, 22, 92], [-96, 18, 84]]) {
      ctx.beginPath(); ctx.ellipse(c.x + ox, c.y + oy, r, r * 0.42, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Birds.
  ctx.strokeStyle = 'rgba(23,36,46,0.75)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  for (const b of game.birds) {
    if (!inView(b.x, b.y, 80)) continue;
    const flap = Math.sin(t * 9 + b.phase) * 7;
    ctx.beginPath();
    ctx.moveTo(b.x - 13, b.y - flap); ctx.quadraticCurveTo(b.x, b.y + 4, b.x + 13, b.y - flap);
    ctx.stroke();
  }
  ctx.restore();

  // Dusk tint + vignette in screen space.
  if (game.dusk > 0.02) {
    ctx.fillStyle = `rgba(64,32,96,${game.dusk * 0.34})`;
    ctx.fillRect(0, 0, vw, vh);
    ctx.fillStyle = `rgba(255,140,60,${game.dusk * 0.12})`;
    ctx.fillRect(0, vh * 0.55, vw, vh * 0.45);
  }
  const vg = ctx.createRadialGradient(vw / 2, vh / 2, Math.min(vw, vh) * 0.42, vw / 2, vh / 2, Math.max(vw, vh) * 0.78);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(10,24,34,0.28)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, vw, vh);
}
