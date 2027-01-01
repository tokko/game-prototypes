// Which cataclysm a set of sigils makes (TECH.md 14.1).
import { data } from '../../data/index.js';

/** Naga and heron have their own rows; everybody else mixes elements. */
export const casterKind = (kind) => (kind === 'naga' || kind === 'heron' ? kind : 'any');

export function combine(sigils, kind) {
  const counts = {};
  for (const s of sigils) {
    const key = kind === 'heron' ? s.side : s.element;
    counts[key] = (counts[key] ?? 0) + 1;
  }
  // Keys keep the order they were first inscribed in, and the sort is stable: ties go to the first.
  const order = Object.keys(counts).sort((a, b) => counts[b] - counts[a]);
  const [first = null, second = null] = order;
  const made = (cataclysm, dominant = first, undertone = second) => ({ cataclysm, dominant, undertone, counts });
  if (!first) return made(null);
  if (kind === 'naga') return made('spring_tide', 'tide', null);
  if (kind === 'heron') {
    const life = counts.life ?? 0;
    const death = counts.death ?? 0;
    const cataclysm = Math.abs(life - death) <= 1 && sigils.length >= 2 ? 'the_turning'
      : life > death ? 'second_spring' : 'last_autumn';
    return made(cataclysm, 'lifedeath', null);
  }
  if (order.length >= 5) return made('confluence');
  const pair = second ? [first, second] : [first];
  const row = Object.values(data.cataclysms).find((c) => c.caster === 'any' && c.id !== 'confluence' &&
    c.pair.length === pair.length && pair.every((e) => c.pair.includes(e)));
  return made(row?.id ?? null);
}
