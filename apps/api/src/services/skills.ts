import { q } from '../lib/db';

export interface SkillRow {
  id: number;
  name: string;
  slug: string;
  synonyms: string[];
  is_popular: boolean;
  has_landing: boolean;
}

let cache: { at: number; rows: SkillRow[] } | null = null;

export async function allSkills(): Promise<SkillRow[]> {
  if (cache && Date.now() - cache.at < 60_000) return cache.rows;
  const rows = await q<SkillRow>('SELECT id, name, slug, synonyms, is_popular, has_landing FROM skills ORDER BY sort_order, name');
  cache = { at: Date.now(), rows };
  return rows;
}

export function invalidateSkills() {
  cache = null;
}

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();

/** Resolve a free-text skill name (or synonym) to a dictionary skill. */
export async function resolveSkill(name: string): Promise<SkillRow | null> {
  const n = norm(name);
  const skills = await allSkills();
  return skills.find((s) => norm(s.name) === n || s.synonyms.some((x) => norm(x) === n)) ?? null;
}

function escapeRe(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Builds a matcher for a term that may contain symbols, like "C#", ".NET" or "Node.js". */
function termRegex(term: string): RegExp {
  return new RegExp(`(^|[^a-z0-9+#.])${escapeRe(term.toLowerCase())}(?=$|[^a-z0-9+#]|\\.(?![a-z0-9]))`, 'i');
}

/** Finds every dictionary skill mentioned in a piece of text. */
export async function findSkillsInText(text: string): Promise<SkillRow[]> {
  const t = ` ${text.toLowerCase()} `;
  const termsOf = (s: SkillRow) => [s.name, ...s.synonyms].filter(Boolean);
  const matched = (await allSkills()).filter((s) => termsOf(s).some((term) => termRegex(term).test(t)));
  // "React Native" also contains "React". Keep the shorter skill only if it appears on its own.
  return matched.filter((s) => {
    const longer = matched.filter((o) => o !== s && termsOf(o).some((ot) => ot.length > s.name.length && ot.toLowerCase().includes(s.name.toLowerCase())));
    if (longer.length === 0) return true;
    let rest = t;
    for (const o of longer) for (const ot of termsOf(o)) rest = rest.split(ot.toLowerCase()).join(' ');
    return termsOf(s).some((term) => termRegex(term).test(rest));
  });
}
