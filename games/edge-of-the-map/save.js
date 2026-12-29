// The Edge of the Map: saved explorers (on this device).
import { cleanLook } from './explorer.js';
const KEY = 'eotm-v1';
export const MAX = 8;
export function load() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY)) || {};
    const list = (Array.isArray(d.list) ? d.list : []).filter(e => e && typeof e.id === 'string').map(e => ({ ...fresh(), ...e, look: cleanLook(e.look), F: e.F || {} }));
    return { list, prefs: { music: true, ...(d.prefs || {}) } };
  } catch (e) { return { list: [], prefs: { music: true } }; }
}
export function store(db) { try { localStorage.setItem(KEY, JSON.stringify(db)); return true; } catch (e) { return false; } }
export const fresh = () => ({ id: Math.random().toString(36).slice(2, 10), name: '', look: cleanLook(), pos: null, balloon: null, fuel: 0, F: {}, got: [], seen: '', log: [], todo: [], flags: [], at: Date.now() });
