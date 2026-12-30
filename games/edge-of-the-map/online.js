// The Edge of the Map: the line to everyone else who is playing.
// Child safety: the world everyone shares carries NUMBERS ONLY (where you are, what you ride, which ready-made phrase).
// database.rules.json turns away anything else, so no words, names or drawings can ever reach a stranger.
// Your real name and drawing go to saved friends only, through joinPublic (both must have saved each other).
//   games/edge-of-the-map/world/<cell>/<uid> = { s: "numbers", t }   only near you (the world is cut into squares)
//   games/edge-of-the-map/here/<uid>         = { s: "x,z,zone,colour", t }   for the dots on the map
import { firebaseCore, joinPublic, friendUids } from '../../js/engine/net.js';
import { BOUNDS, zoneAt } from './land.js';

const GAME = 'edge-of-the-map', SQ = 120, OK = /^[-0-9.,]{1,110}$/;
export const ZONE_IDS = ['', 'mine', 'sunken', 'sky', 'moon', 'source'];
const sq = v => Math.max(0, Math.floor(v / SQ));
export const cellOf = (x, z) => zoneAt(x) || `${sq(x - BOUNDS.x0)}_${sq(z - BOUNDS.z0)}`;
export function cellsNear(x, z, r = 62) {
  const id = zoneAt(x); if (id) return [id]; const out = new Set();
  for (const a of [-r, 0, r]) for (const b of [-r, 0, r]) out.add(cellOf(Math.min(BOUNDS.x1 - 1, Math.max(BOUNDS.x0, x + a)), Math.min(BOUNDS.z1 - 1, Math.max(BOUNDS.z0, z + b)))); return [...out];
}

// on: { seen(uid, s, t), gone(uid), here(uid, s, t), left(uid), friends({ uid: { n, l } }), lost() }
export async function openLine(on) {
  const { D, db, uid, now } = await firebaseCore(), R = p => D.ref(db, `games/${GAME}/${p}`), subs = new Map(), where = new Map(), offs = [];
  await D.get(R(`here/${uid}`)); // not allowed yet? then this throws, and you play alone
  let cell = null, last = null, lastHere = null, dead = false, pub = null, bad = 0, card = null;
  const rec = s => ({ s, t: D.serverTimestamp() }), nope = () => { if (!dead && ++bad > 3) { on.lost(); } };
  const put = (path, s) => D.set(R(path), rec(s)).then(() => { bad = 0; }, nope), arm = path => D.onDisconnect(R(path)).remove().catch(() => {});
  const good = v => v && typeof v.s === 'string' && OK.test(v.s) && Number.isFinite(v.t);
  // tell friends again when your friends list changes (they only see you if you both saved each other)
  let pals = friendUids().join(); const again = setInterval(() => { const l = friendUids().join(); if (l !== pals && pub && card) { pals = l; setTimeout(() => { if (!dead) pub.setLive(uid + '_e', card); }, 5500); } }, 4000);
  let first = true;
  offs.push(D.onValue(D.ref(db, '.info/connected'), s => { if (dead || !s.val()) return; if (first) { first = false; return; } if (cell && last) { arm(`world/${cell}/${uid}`); put(`world/${cell}/${uid}`, last); } if (lastHere) { arm(`here/${uid}`); put(`here/${uid}`, lastHere); } }));
  const hear = c => {
    const q = R(`world/${c}`), f = s => { const u = s.key, v = s.val(); if (u === uid || !good(v)) return; where.set(u, c); on.seen(u, v.s, v.t); };
    const a = [D.onChildAdded(q, f, nope), D.onChildChanged(q, f, () => {}), D.onChildRemoved(q, s => { if (where.get(s.key) === c) { where.delete(s.key); on.gone(s.key); } }, () => {})]; return () => { a.forEach(g => g()); for (const [u, w] of where) if (w === c) { where.delete(u); on.gone(u); } };
  };
  { const q = R('here'), f = s => { const v = s.val(); if (s.key !== uid && good(v)) on.here(s.key, v.s, v.t); }; offs.push(D.onChildAdded(q, f, nope), D.onChildChanged(q, f, () => {}), D.onChildRemoved(q, s => on.left(s.key), () => {})); }
  joinPublic(GAME, 'world').then(p => { if (dead) return p.leave(); pub = p; if (card) p.setLive(uid + '_e', card); p.onLive(l => { const out = {}; for (const [k, d] of Object.entries(l)) if (k.endsWith('_e') && d && typeof d.n === 'string' && typeof d.l === 'string') out[k.slice(0, -2)] = d; on.friends(out); }); }).catch(() => {});
  return {
    uid, now,
    send(s, x, z) {
      if (dead) return; const c = cellOf(x, z); last = s;
      if (c !== cell) { const old = cell; cell = c; arm(`world/${c}/${uid}`); if (old) { const p = `world/${old}/${uid}`; put(p, s); setTimeout(() => { if (cell !== old) { D.remove(R(p)).catch(() => {}); D.onDisconnect(R(p)).cancel().catch(() => {}); } }, 5000); } }
      put(`world/${c}/${uid}`, s);
    },
    here(s) { if (dead) return; if (!lastHere) arm(`here/${uid}`); lastHere = s; put(`here/${uid}`, s); },
    listen(cells) { if (dead) return; for (const c of cells) if (!subs.has(c)) subs.set(c, hear(c)); for (const [c, f] of subs) if (!cells.includes(c)) { subs.delete(c); f(); } },
    card(n, look) { card = { n: String(n).slice(0, 14), l: JSON.stringify(look) }; pub?.setLive(uid + '_e', card); },
    close() { if (dead) return; dead = true; clearInterval(again); for (const f of subs.values()) f(); subs.clear(); offs.forEach(f => f()); if (cell) D.remove(R(`world/${cell}/${uid}`)).catch(() => {}); D.remove(R(`here/${uid}`)).catch(() => {}); pub?.leave(); },
  };
}
