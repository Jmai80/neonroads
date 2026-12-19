// Kör: node verktyg/losare.js index.html   (eller lägg till t.ex. 4,5 för vissa banor)
// Lösare för Neonroads: samma fysik som spelet (GameScene.update), sökning
// bredden först i tidssteg om 6 bildrutor (0,1 s) med alla kombinationer av
// styrning, hopp och fartknappar. Säger om banan går att klara och snabbaste tid.
const fs = require('fs');
const src = fs.readFileSync(process.argv[2], 'utf8');
const levSrc = src.slice(src.indexOf('const r = (s, n)'), src.indexOf('const TOTAL_PLANNED'));
const LEVELS = eval(levSrc + '; LEVELS');
const TILE_TOP = { '#':0, 'S':0, 'B':0.85, 'T':2.3 };
const GRAVITY=34, JUMP_V=11.5, STEER_V=6.5, SHIP_HALF=0.28, DT=1/60;
let FR=6, SPS=[-1,0,1];

function solve(lvl, preroll = 0) {
  const rows = lvl.rows, L = rows.length;
  const rowAt = r => r < 0 ? '#######' : r < L ? rows[r] : r < L + 10 ? '#######' : null;
  const supportAt = (z, x) => { const s = rowAt(Math.floor(z)); if (!s) return -Infinity; let b = -Infinity;
    for (const dx of [-SHIP_HALF, SHIP_HALF]) { const c = Math.round(x + dx + 3); if (c < 0 || c > 6) continue;
      const t = TILE_TOP[s[c]]; if (t !== undefined && t > b) b = t; } return b; };
  const tileUnder = (z, x) => { const s = rowAt(Math.floor(z)); if (!s) return '.'; const c = Math.round(x + 3); return (c < 0 || c > 6) ? '.' : s[c]; };
  const step = (s0, a) => {
    const s = { ...s0 };
    for (let f = 0; f < FR; f++) {
      s.t += DT;
      const tvx = a.steer * STEER_V; s.vx += (tvx - s.vx) * Math.min(1, 12 * DT);
      s.x = Math.max(-3.4, Math.min(3.4, s.x + s.vx * DT));
      const minSp = lvl.speed * .55, maxSp = lvl.speed * 1.35;
      if (a.sp > 0) s.ts = Math.min(maxSp, s.ts + 7 * DT);
      if (a.sp < 0) s.ts = Math.max(minSp, s.ts - 9 * DT);
      const boost = s.g && tileUnder(s.z, s.x) === 'S';
      if (boost) s.v = Math.min(lvl.speed * 1.8, s.v + 16 * DT);
      else if (s.v > s.ts) s.v = Math.max(s.ts, s.v - 3 * DT);
      else s.v = Math.min(s.ts, s.v + 8 * DT);
      s.z += s.v * DT;
      // hoppknappen trycks i första bildrutan av steget (jumpBuffer 0,14 s)
      if (f === 0 && a.j) s.jb = 0.14;
      s.jb -= DT; s.co = s.g ? 0.09 : s.co - DT;
      if (s.jb > 0 && s.co > 0) { s.vy = JUMP_V; s.g = false; s.co = 0; s.jb = 0; }
      const hf = supportAt(s.z + .45, s.x);
      if (hf !== -Infinity && hf - s.y > .4) return null;
      const h = supportAt(s.z + .15, s.x);
      if (s.g) { if (h === -Infinity || h < s.y - .05) { s.g = false; s.vy = 0; } else s.y = h; }
      else { s.vy -= GRAVITY * DT; s.y += s.vy * DT; if (s.vy <= 0 && h !== -Infinity && s.y <= h) { s.y = h; s.vy = 0; s.g = true; }
        if (s.y < -3.2) return null; }
      if (s.z >= L + 1.2) { s.done = true; return s; }
    }
    return s;
  };
  const acts = [];
  for (const steer of [-1, 0, 1]) for (const j of [0, 1]) for (const sp of SPS) acts.push({ steer, j, sp });
  let start = { x:0, vx:0, y:0, vy:0, z:1, v:0, ts:lvl.speed, g:true, co:0, jb:0, t:0 };
  if (preroll) { const keep = FR; FR = preroll; start = step(start, { steer:0, j:0, sp:0 }); FR = keep; }
  let layer = [start];
  let maxZ = 1, steps = 0;
  while (layer.length && steps < 900) {
    steps++;
    const seen = new Map(), next = [];
    for (const s of layer) for (const a of acts) {
      const n = step(s, a); if (!n) continue;
      if (n.done) return { ok: true, time: n.t, maxZ: L };
      const k = [Math.round(n.z*3), Math.round(n.x*4), Math.round(n.y*3), n.g?1:0, Math.round(n.vy/2), Math.round(n.v), Math.round(n.ts), Math.round(n.vx/2)].join(',');
      if (seen.has(k)) continue; seen.set(k, 1); next.push(n); if (n.z > maxZ) maxZ = n.z;
    }
    // håll sökningen hanterbar: behåll de som kommit längst
    next.sort((p, q) => q.z - p.z);
    layer = next.slice(0, 6000);
  }
  return { ok: false, maxZ, L };
}

const only = process.argv[3] ? process.argv[3].split(',').map(Number) : null;
LEVELS.forEach((lvl, i) => {
  if (only && !only.includes(i + 1)) return;
  const t0 = Date.now(); FR=6; SPS=[-1,0,1]; const r = solve(lvl);
  FR=12; SPS=[0]; let okc = 0;
  for (let k = 0; k < 12; k++) if (solve(lvl, k).ok) okc++;
  const easy = `förlåtande ${okc}/12`;
  console.log(`Bana ${i+1} ${lvl.name.padEnd(14)} ${lvl.rows.length} rader  ` +
    (r.ok ? `KLARBAR  snabbast ${r.time.toFixed(1)} s` : `FASTNAR vid rad ${Math.floor(r.maxZ)} av ${r.L}: '${lvl.rows[Math.floor(r.maxZ)] || ''}'`) + '  ·  ' + easy + `  (${Date.now()-t0} ms)`);
});
