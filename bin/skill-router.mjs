// Offline keyword routing over skill descriptions, no dependencies.
//
// Used by `install.mjs --recommend` (pick the smallest profile set for a
// workload) and by `scripts/eval-routing-offline.mjs` (compare what text a
// router sees). It ranks with BM25, a text-ranking formula; it is not a model
// and says nothing about how a model routes. Its value is that it is cheap,
// repeatable, and moves when the description text moves.

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const STOPWORDS = new Set(('a an and are as at be but by can do does for from has have how i if in into is it its '
  + 'me my no not of on or our so than that the their them then there these this to up us use used uses using was '
  + 'we what when where which while who why will with you your').split(' '));

/** Light English suffix folding so "fails", "failing" and "failed" meet. */
function fold(word) {
  if (word.length <= 4) return word;
  for (const suffix of ['ing', 'ed', 'es', 's']) {
    if (word.endsWith(suffix) && word.length - suffix.length >= 3) return word.slice(0, -suffix.length);
  }
  return word;
}

/**
 * Words for ranking. Latin text: lowercased, stopwords out, suffixes folded.
 * Japanese and Chinese have no spaces, so a run of those characters becomes
 * overlapping two-character pieces.
 */
function tokenize(text) {
  const out = [];
  for (const run of String(text).toLowerCase().match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]+|[\p{L}\p{N}]+/gu) ?? []) {
    if (/^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(run)) {
      if (run.length === 1) out.push(run);
      for (let i = 0; i + 1 < run.length; i++) out.push(run.slice(i, i + 2));
    } else if (!STOPWORDS.has(run)) {
      out.push(fold(run));
    }
  }
  return out;
}

/** BM25 over `docs` ([{ id, text }]); returns query => [{ id, score }] best first. */
export function bm25(docs, { k1 = 1.2, b = 0.75 } = {}) {
  const rows = docs.map((d) => {
    const tf = new Map();
    const words = tokenize(d.text);
    for (const w of words) tf.set(w, (tf.get(w) ?? 0) + 1);
    return { id: d.id, tf, len: words.length };
  });
  const avg = rows.reduce((n, r) => n + r.len, 0) / Math.max(1, rows.length);
  const df = new Map();
  for (const r of rows) for (const w of r.tf.keys()) df.set(w, (df.get(w) ?? 0) + 1);
  const idf = (w) => Math.log(1 + (rows.length - (df.get(w) ?? 0) + 0.5) / ((df.get(w) ?? 0) + 0.5));
  return (query) => {
    const words = [...new Set(tokenize(query))];
    return rows
      .map((r) => {
        let score = 0;
        for (const w of words) {
          const f = r.tf.get(w);
          if (f) score += idf(w) * ((f * (k1 + 1)) / (f + k1 * (1 - b + (b * r.len) / avg)));
        }
        return { id: r.id, score };
      })
      .sort((x, y) => y.score - x.score || x.id.localeCompare(y.id));
  };
}

/** name, description and roster flags of every skills/<name>/SKILL.md. */
export function readSkills(skillsDir) {
  if (!existsSync(skillsDir)) return [];
  const out = [];
  for (const name of readdirSync(skillsDir).sort()) {
    const file = join(skillsDir, name, 'SKILL.md');
    if (!existsSync(file)) continue;
    const raw = readFileSync(file, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
    const fm = raw.match(/^---\n([\s\S]*?)\n---/);
    if (!fm) continue;
    const lines = fm[1].split('\n');
    const at = lines.findIndex((l) => /^description:/.test(l));
    let description = at === -1 ? '' : lines[at].replace(/^description:[ \t]*/, '').trim();
    if (at !== -1 && (/^[>|][+-]?$/.test(description) || description === '')) {
      const parts = [];
      for (let i = at + 1; i < lines.length && !/^[A-Za-z_][\w-]*:/.test(lines[i]); i++) parts.push(lines[i].trim());
      description = parts.join(' ');
    }
    description = description.replace(/^["']|["']$/g, '').replace(/\s+/g, ' ').trim();
    out.push({
      name,
      description,
      userOnly: /^disable-model-invocation:\s*true\s*$/m.test(fm[1]),
      refOnly: /^user-invocable:\s*false\s*$/m.test(fm[1]),
    });
  }
  return out;
}

const TRIGGER_START = /\s(?:Use when|Use for|Use this|Use to|Use PROACTIVELY|Triggers?:|Auto-detects|Detects the user)/i;

/** First sentence of the description, before the trigger clause; at most 140 chars. */
export function summarize(desc) {
  if (!desc) return '';
  let s = desc;
  const cut = s.search(TRIGGER_START);
  if (cut > 0) s = s.slice(0, cut);
  // Keep only the first sentence, unless it is 40 chars or less; then the
  // following sentence stays too.
  const period = s.indexOf('. ');
  if (period > 40) s = s.slice(0, period);
  s = s.replace(/[.\s—-]+$/, '').trim();
  if (s.length > 140) s = s.slice(0, 140).replace(/\s+\S*$/, '') + '…';
  return s;
}

/** The quoted phrases a user might type, from the trigger clause. */
function triggerPhrases(desc) {
  const at = desc.search(TRIGGER_START);
  const clause = at === -1 ? desc : desc.slice(at);
  return [...clause.matchAll(/["“]([^"”]{2,80})["”]/g)].map((m) => m[1].trim());
}

/**
 * The description without its routing sentences: the ones that send the reader
 * to a neighbor ("Visual polish → enhance-web-ui.") or name another skill.
 * What is left says what the skill does and when a user would ask for it.
 */
function discoveryText(desc, otherNames = []) {
  const names = otherNames.filter((n) => n.includes('-'));
  return desc
    .split(/(?<=[.;])\s+/)
    .filter((sentence) => !sentence.includes('→') && !names.some((n) => sentence.includes(n)))
    .join(' ')
    .trim();
}

/** The text one router line carries for a skill, by representation. */
export function representation(kind, skill, allNames) {
  const name = skill.name.replace(/-/g, ' ');
  switch (kind) {
    case 'names': return name;
    case 'summary': return `${name} ${summarize(skill.description)}`;
    case 'triggers': return `${name} ${triggerPhrases(skill.description).join(' ')}`;
    case 'full': return `${name} ${skill.description}`;
    case 'discovery': return `${name} ${discoveryText(skill.description, allNames.filter((n) => n !== skill.name))}`;
    case 'index': return `${name} ${indexLine(skill)}`;
    default: throw new Error(`unknown representation: ${kind}`);
  }
}

/**
 * The one line the /kenji router index shows for a skill: what it does, then
 * the phrases a user would type to ask for it. Neighbor routing stays in the
 * skill's own description, where it disambiguates after a pick.
 */
export function indexLine(skill) {
  const summary = summarize(skill.description);
  const asks = triggerPhrases(skill.description);
  return asks.length ? `${summary}. Asked as: ${asks.map((a) => `"${a}"`).join(', ')}` : summary;
}
