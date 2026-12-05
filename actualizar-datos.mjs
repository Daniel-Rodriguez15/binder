// Descarga todas las colecciones y cartas de Pokémon TCG y genera data.js
// Uso:  node actualizar-datos.mjs
// Fuente: https://github.com/PokemonTCG/pokemon-tcg-data (datos públicos)
import { writeFile } from 'node:fs/promises';

const BASE = 'https://raw.githubusercontent.com/PokemonTCG/pokemon-tcg-data/master';
const IMG = 'https://images.pokemontcg.io/';

async function getJson(url, tries = 4) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url);
      if (r.ok) return await r.json();
      if (r.status === 404) return null;
    } catch {}
    await new Promise(r => setTimeout(r, 800 * (i + 1)));
  }
  throw new Error('No se pudo descargar ' + url);
}

const dict = () => { const list = [], map = new Map(); return { list, id(v) { if (v == null) return -1; if (!map.has(v)) { map.set(v, list.length); list.push(v); } return map.get(v); } }; };
const supertypes = dict(), types = dict(), rarities = dict(), subtypes = dict(), artists = dict();

const rawSets = await getJson(`${BASE}/sets/en.json`);
console.log(`${rawSets.length} colecciones encontradas`);

const sets = [];
let total = 0;
const queue = [...rawSets];
const results = new Map();
await Promise.all(Array.from({ length: 8 }, async () => {
  while (queue.length) {
    const s = queue.shift();
    results.set(s.id, await getJson(`${BASE}/cards/en/${s.id}.json`));
  }
}));

for (const s of rawSets) {
  const cards = results.get(s.id);
  if (!cards || !cards.length) { console.log(`  (sin cartas) ${s.id} ${s.name}`); continue; }
  const rows = cards.map(c => {
    const small = c.images?.small || '';
    const expected = `${IMG}${s.id}/${c.number}.png`;
    const row = [
      c.number,
      c.name,
      supertypes.id(c.supertype),
      (c.types || []).map(t => types.id(t)),
      rarities.id(c.rarity),
      (c.subtypes || []).map(t => subtypes.id(t)),
      c.hp ? Number(c.hp) || 0 : 0,
      artists.id(c.artist),
      c.nationalPokedexNumbers?.[0] || 0,
    ];
    // Solo guardamos la URL si no sigue el patrón normal
    if (small !== expected) row.push(small, c.images?.large || small);
    return row;
  });
  total += rows.length;
  sets.push({
    id: s.id, name: s.name, series: s.series, date: s.releaseDate,
    printed: s.printedTotal, total: s.total, code: s.ptcgoCode || '',
    logo: s.images?.logo || '', symbol: s.images?.symbol || '',
    cards: rows,
  });
}

const data = {
  updated: new Date().toISOString().slice(0, 10),
  supertypes: supertypes.list, types: types.list, rarities: rarities.list,
  subtypes: subtypes.list, artists: artists.list, sets,
};
await writeFile(new URL('./data.js', import.meta.url), 'window.BINDER_DATA=' + JSON.stringify(data) + ';\n');
console.log(`Listo: ${sets.length} colecciones, ${total} cartas -> data.js`);
