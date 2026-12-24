// Lentera Rimba — shared data: island geography, campaign quests, upgrades.
// Everything the renderer and the simulation agree on lives here so a
// landmark moved once moves its road node, quest target and map pin together.

export const WORLD = { w: 3600, h: 2600 };

export const PALETTE = {
  seaDeep: '#146b7d', sea: '#1b8a9c', seaFoam: '#bfeef0',
  sand: '#f2d492', grass: '#69b455', grassDark: '#4c9440',
  meadow: '#8fce62', forest: '#2e7d46', pine: '#1f6b4a',
  field: '#e8c84a', fieldAlt: '#d9a93b', road: '#8a6f52',
  roadEdge: '#6e563e', town: '#d9c39a', roof: ['#c84b3c', '#e07b39', '#3c7dc8', '#7d4fc8', '#c83c7d'],
  ink: '#17242e', paper: '#fff6e3', gold: '#ffc93c', coral: '#ff6b4a',
  teal: '#12b5a5', violet: '#7d4fc8', sky: '#ffe3b3',
};

// Landmarks are the skeleton of the open world: every quest, road and
// map label hangs off one of these ten places.
export const LANDMARKS = [
  { id: 'pelabuhan', name: 'Pelabuhan Senja', x: 430, y: 2080, icon: '⚓', kind: 'port', color: '#3c7dc8', blurb: 'Kapal nelayan & gudang rempah' },
  { id: 'pasar', name: 'Pasar Lentera', x: 1080, y: 1760, icon: '🏮', kind: 'market', color: '#e07b39', blurb: 'Lentera, kain, dan kopi tubruk' },
  { id: 'kota', name: 'Kota Kala', x: 1780, y: 1520, icon: '🏛', kind: 'town', color: '#c84b3c', blurb: 'Alun-alun dan menara jam' },
  { id: 'sawah', name: 'Sawah Emas', x: 2560, y: 1920, icon: '🌾', kind: 'farm', color: '#d9a93b', blurb: 'Terasering padi menguning' },
  { id: 'pantai', name: 'Pantai Karang', x: 3220, y: 2140, icon: '🐚', kind: 'beach', color: '#12b5a5', blurb: 'Karang, perahu, dan warung kelapa' },
  { id: 'danau', name: 'Danau Cermin', x: 1180, y: 760, icon: '💧', kind: 'lake', color: '#3c9dc8', blurb: 'Air tenang memantulkan gunung' },
  { id: 'hutan', name: 'Hutan Pinus', x: 620, y: 620, icon: '🌲', kind: 'forest', color: '#1f6b4a', blurb: 'Pinus tua dan kabut pagi' },
  { id: 'bengkel', name: 'Bengkel Roda', x: 2080, y: 1040, icon: '🔧', kind: 'garage', color: '#7d4fc8', blurb: 'Upgrade sepatu & motor di sini' },
  { id: 'gunung', name: 'Gunung Arang', x: 2780, y: 640, icon: '🌋', kind: 'volcano', color: '#8a4a3c', blurb: 'Kawah berasap, jalur pendaki' },
  { id: 'mercusuar', name: 'Mercusuar Utara', x: 3180, y: 330, icon: '🗼', kind: 'lighthouse', color: '#c83c7d', blurb: 'Cahaya penuntun kapal malam' },
];

export const landmarkById = (id) => LANDMARKS.find((l) => l.id === id);

// Road graph: landmark nodes plus quiet junctions between them. The quest
// route is a real shortest path over this graph, drawn dashed on both maps.
export const JUNCTIONS = [
  { id: 'j1', x: 760, y: 1960 }, { id: 'j2', x: 1450, y: 1640 },
  { id: 'j3', x: 2180, y: 1720 }, { id: 'j4', x: 2920, y: 2060 },
  { id: 'j5', x: 900, y: 1220 }, { id: 'j6', x: 1520, y: 1120 },
  { id: 'j7', x: 2420, y: 820 }, { id: 'j8', x: 2980, y: 480 },
  { id: 'j9', x: 420, y: 1320 }, { id: 'j10', x: 3200, y: 1320 },
];

export const ROAD_LINKS = [
  ['pelabuhan', 'j1'], ['j1', 'pasar'], ['pasar', 'j2'], ['j2', 'kota'],
  ['kota', 'j3'], ['j3', 'sawah'], ['sawah', 'j4'], ['j4', 'pantai'],
  ['pelabuhan', 'j9'], ['j9', 'hutan'], ['j9', 'j5'], ['pasar', 'j5'],
  ['j5', 'danau'], ['danau', 'j6'], ['j5', 'j6'], ['j6', 'kota'],
  ['j6', 'bengkel'], ['kota', 'bengkel'], ['bengkel', 'j7'], ['j7', 'gunung'],
  ['gunung', 'j8'], ['j8', 'mercusuar'], ['j7', 'j10'], ['j10', 'pantai'],
  ['j3', 'j10'], ['hutan', 'danau'], ['sawah', 'j10'],
];

export const nodePos = (id) => {
  const l = landmarkById(id);
  if (l) return { x: l.x, y: l.y };
  const j = JUNCTIONS.find((n) => n.id === id);
  return { x: j.x, y: j.y };
};

// Shortest path over the road graph (Dijkstra; the graph is tiny).
export function routeBetween(fromId, toId) {
  const ids = [...LANDMARKS.map((l) => l.id), ...JUNCTIONS.map((j) => j.id)];
  const dist = new Map(ids.map((id) => [id, Infinity]));
  const prev = new Map();
  const done = new Set();
  dist.set(fromId, 0);
  while (done.size < ids.length) {
    let cur = null; let best = Infinity;
    for (const id of ids) if (!done.has(id) && dist.get(id) < best) { best = dist.get(id); cur = id; }
    if (cur === null) break;
    done.add(cur);
    if (cur === toId) break;
    for (const [a, b] of ROAD_LINKS) {
      const next = a === cur ? b : b === cur ? a : null;
      if (!next) continue;
      const p = nodePos(cur); const q = nodePos(next);
      const d = dist.get(cur) + Math.hypot(p.x - q.x, p.y - q.y);
      if (d < dist.get(next)) { dist.set(next, d); prev.set(next, cur); }
    }
  }
  const path = [];
  let cur = toId;
  while (cur) { path.unshift(nodePos(cur)); cur = prev.get(cur); }
  return path;
}

export function nearestNode(x, y) {
  let best = null; let bd = Infinity;
  for (const n of [...LANDMARKS, ...JUNCTIONS]) {
    const d = Math.hypot(n.x - x, n.y - y);
    if (d < bd) { bd = d; best = n.id; }
  }
  return best;
}

// Seven-day courier campaign: three jobs a day, each with a clock, a coin
// purse and an XP award. Finishing fast earns grade S and a time bonus.
export const CAMPAIGN = [
  { day: 1, title: 'Hari Pertama di Pulau', jobs: [
    { kind: 'deliver', from: 'pelabuhan', to: 'pasar', item: 'peti rempah', time: 150, coins: 60, xp: 40, text: 'Antar peti rempah ke Pasar Lentera' },
    { kind: 'visit', to: 'kota', item: 'surat izin kurir', time: 140, coins: 55, xp: 40, text: 'Ambil surat izin kurir di Kota Kala' },
    { kind: 'deliver', from: 'kota', to: 'sawah', item: 'benih padi unggul', time: 170, coins: 75, xp: 50, text: 'Kirim benih padi ke Sawah Emas' },
  ] },
  { day: 2, title: 'Jalur Danau', jobs: [
    { kind: 'deliver', from: 'pasar', to: 'danau', item: 'lentera air', time: 160, coins: 80, xp: 55, text: 'Bawa lentera air ke Danau Cermin' },
    { kind: 'shards', to: 'hutan', count: 5, item: 'pecahan lentera', time: 180, coins: 90, xp: 60, text: 'Kumpulkan 5 pecahan lentera di Hutan Pinus' },
    { kind: 'deliver', from: 'hutan', to: 'bengkel', item: 'kayu pinus pilihan', time: 170, coins: 85, xp: 60, text: 'Antar kayu pinus ke Bengkel Roda' },
  ] },
  { day: 3, title: 'Pasar Malam', jobs: [
    { kind: 'deliver', from: 'sawah', to: 'pasar', item: 'beras panen raya', time: 170, coins: 95, xp: 65, text: 'Angkut beras panen ke Pasar Lentera' },
    { kind: 'checkpoint', to: 'pantai', via: ['kota', 'sawah'], item: 'bendera festival', time: 200, coins: 110, xp: 75, text: 'Balap checkpoint Kota → Sawah → Pantai' },
    { kind: 'deliver', from: 'pantai', to: 'pelabuhan', item: 'hasil tangkapan segar', time: 190, coins: 105, xp: 70, text: 'Kirim ikan segar ke Pelabuhan Senja' },
  ] },
  { day: 4, title: 'Naik ke Gunung', jobs: [
    { kind: 'deliver', from: 'bengkel', to: 'gunung', item: 'tali pendaki baru', time: 190, coins: 120, xp: 85, text: 'Antar tali pendaki ke Gunung Arang' },
    { kind: 'shards', to: 'gunung', count: 6, item: 'batu obsidian', time: 190, coins: 125, xp: 85, text: 'Kumpulkan 6 batu obsidian di lereng gunung' },
    { kind: 'visit', to: 'mercusuar', item: 'minyak lampu', time: 170, coins: 130, xp: 90, text: 'Isi minyak lampu Mercusuar Utara' },
  ] },
  { day: 5, title: 'Kurir Kilat', jobs: [
    { kind: 'checkpoint', to: 'mercusuar', via: ['danau', 'bengkel', 'gunung'], item: 'paket kilat', time: 230, coins: 150, xp: 100, text: 'Paket kilat: Danau → Bengkel → Gunung → Mercusuar' },
    { kind: 'deliver', from: 'mercusuar', to: 'pantai', item: 'peta karang baru', time: 180, coins: 140, xp: 95, text: 'Turunkan peta karang ke Pantai Karang' },
    { kind: 'deliver', from: 'pantai', to: 'pasar', item: 'kerang mutiara', time: 180, coins: 145, xp: 95, text: 'Antar kerang mutiara ke Pasar Lentera' },
  ] },
  { day: 6, title: 'Festival Lentera', jobs: [
    { kind: 'shards', to: 'kota', count: 7, item: 'lampion festival', time: 200, coins: 165, xp: 110, text: 'Pasang 7 lampion festival di Kota Kala' },
    { kind: 'deliver', from: 'pasar', to: 'pelabuhan', item: 'kembang api festival', time: 170, coins: 160, xp: 105, text: 'Bawa kembang api ke Pelabuhan Senja' },
    { kind: 'checkpoint', to: 'kota', via: ['pelabuhan', 'pasar'], item: 'obor festival', time: 210, coins: 175, xp: 115, text: 'Estafet obor Pelabuhan → Pasar → Kota' },
  ] },
  { day: 7, title: 'Lentera Terakhir', jobs: [
    { kind: 'deliver', from: 'kota', to: 'danau', item: 'lentera pusaka', time: 180, coins: 200, xp: 130, text: 'Bawa lentera pusaka ke Danau Cermin' },
    { kind: 'checkpoint', to: 'mercusuar', via: ['hutan', 'danau', 'gunung'], item: 'api abadi', time: 260, coins: 240, xp: 150, text: 'Api abadi: Hutan → Danau → Gunung → Mercusuar' },
    { kind: 'deliver', from: 'mercusuar', to: 'kota', item: 'mahkota kurir', time: 220, coins: 300, xp: 200, text: 'Pulang membawa mahkota kurir ke Kota Kala' },
  ] },
];

export const UPGRADES = [
  { id: 'boots', icon: '👟', name: 'Sepatu Rimba', desc: '+12% kecepatan jalan & sprint', max: 5, base: 70 },
  { id: 'engine', icon: '🏍', name: 'Mesin Senja', desc: '+14% tenaga & top speed motor', max: 5, base: 90 },
  { id: 'bag', icon: '🎒', name: 'Tas Kurir', desc: '+15% koin dari setiap pekerjaan', max: 5, base: 80 },
  { id: 'lantern', icon: '🏮', name: 'Lentera Ajaib', desc: '+20% XP & stamina lebih awet', max: 5, base: 75 },
];

export const upgradeCost = (def, level) => Math.round(def.base * Math.pow(1.65, level));

export const NPC_NAMES = ['Bu Sari', 'Pak Darto', 'Nia', 'Raka', 'Mbah Wiryo', 'Tini', 'Bimo', 'Laras', 'Joko', 'Sinta', 'Damar', 'Puspita'];
export const NPC_LINES = [
  'Jalan ke pasar lagi ramai!', 'Motor kamu kinclong, kurir!',
  'Lentera festival hampir siap.', 'Hati-hati di jalur gunung ya.',
  'Ikan hari ini segar-segar!', 'Sawahnya menguning, indah sekali.',
  'Sudah mampir ke danau?', 'Upgrade di bengkel, biar ngebut!',
];
