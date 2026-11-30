// Finds misspelled words and duplicates in an assessment. Works offline.
import type { Assessment } from '../types/assessment';
import { fixWord } from './autocorrect';

export interface Issue {
  kind: 'spelling' | 'duplicate';
  item?: number; // item number as shown in the builder
  questionId?: string;
  where: string;
  message: string;
  word?: string;
}

const LETTERS = 'abcdefghijklmnopqrstuvwxyz';

const known = (word: string, words: Set<string>) =>
  words.has(word) || words.has(word.toLowerCase()) || words.has(word[0].toUpperCase() + word.slice(1).toLowerCase());

/** Words one typo away from `word`. */
export function suggest(word: string, words: Set<string>): string[] {
  const w = word.toLowerCase();
  const listed = fixWord(w);
  if (listed !== w) return [listed];
  const swaps: string[] = [];
  const others: string[] = [];
  for (let i = 0; i <= w.length; i++) {
    const head = w.slice(0, i);
    const tail = w.slice(i);
    if (tail.length > 1) swaps.push(head + tail[1] + tail[0] + tail.slice(2));
    for (const c of LETTERS) others.push(head + c + tail); // missing letter
    if (tail) others.push(head + tail.slice(1)); // extra letter
    if (tail) for (const c of LETTERS) others.push(head + c + tail.slice(1)); // wrong letter
  }
  return [...new Set([...swaps, ...others])].filter((c) => c !== w && words.has(c)).slice(0, 3);
}

export function misspelled(text: string, words: Set<string>): string[] {
  const found: string[] = [];
  const clean = text.replace(/\S+@\S+|https?:\S+/g, ' ').replace(/’/g, "'");
  for (const match of clean.matchAll(/[\p{L}\p{N}']+/gu)) {
    const word = match[0].replace(/^'+|'+$/g, '').replace(/'s$/i, '');
    // Skip single letters, numbers, acronyms and special spellings (pH, mRNA).
    if (word.length < 2 || /\p{N}/u.test(word) || /\p{Lu}/u.test(word.slice(1))) continue;
    const before = clean.slice(0, match.index).trimEnd();
    // A capital in the middle of a sentence is taken to be a name.
    if (/^\p{Lu}/u.test(word) && before && !/[.!?:]$/.test(before)) continue;
    if (!known(word, words)) found.push(word);
  }
  return [...new Set(found)];
}

const normalize = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

export function proofread(a: Assessment, words: Set<string> | null, ignored: Set<string>): Issue[] {
  const issues: Issue[] = [];
  const spell = (text: string, where: string, item?: number, questionId?: string) => {
    if (!words) return;
    for (const word of misspelled(text, words)) {
      if (ignored.has(word.toLowerCase())) continue;
      const options = suggest(word, words);
      const hint = options.length ? ` Did you mean: ${options.join(', ')}?` : '';
      issues.push({ kind: 'spelling', where, item, questionId, word, message: `"${word}" may be misspelled.${hint}` });
    }
  };

  spell(a.instructions, 'General instructions');
  const sections = [...a.sections].sort((x, y) => x.order - y.order);
  sections.forEach((s, i) => {
    spell(s.title, `Section ${i + 1} title`);
    spell(s.instructions, `Section ${i + 1} directions`);
  });

  const seen = new Map<string, { item: number; choices: string }>();
  [...a.questions]
    .sort((x, y) => x.order - y.order)
    .forEach((q, i) => {
      const item = i + 1;
      spell(q.prompt, `Item ${item} question`, item, q.id);
      q.options.forEach((o, n) => spell(o, `Item ${item} choice ${LETTERS[n].toUpperCase()}`, item, q.id));

      const options = q.options.map(normalize).filter(Boolean);
      if (new Set(options).size < options.length) {
        issues.push({ kind: 'duplicate', item, questionId: q.id, where: `Item ${item}`, message: 'Two choices are the same.' });
      }

      const key = normalize(q.prompt);
      if (!key) return;
      const choices = [...options].sort().join('|');
      const first = seen.get(key);
      if (!first) {
        seen.set(key, { item, choices });
        return;
      }
      issues.push({
        kind: 'duplicate', item, questionId: q.id, where: `Item ${item}`,
        message:
          first.choices === choices
            ? `Duplicate of item ${first.item}.`
            : `Same question text as item ${first.item}, with different choices.`,
      });
    });
  return issues;
}
