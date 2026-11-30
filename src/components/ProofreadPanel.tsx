import React, { useDeferredValue, useEffect, useMemo, useState } from 'react';
import type { Assessment } from '../types/assessment';
import { proofread } from '../utils/proofread';

const WORDS_URL = '/src/assets/dictionary/words-en.txt';
const IGNORE_KEY = 'insighted.ignoredWords';

let cache: Promise<Set<string>> | null = null;

function loadWords() {
  cache ??= fetch(WORDS_URL)
    .then((res) => {
      if (!res.ok) throw new Error('missing');
      return res.text();
    })
    .then((text) => new Set(text.split(/\r?\n/).filter(Boolean)))
    .catch((error) => {
      cache = null;
      throw error;
    });
  return cache;
}

function readIgnored(): string[] {
  try {
    return JSON.parse(window.localStorage.getItem(IGNORE_KEY) || '[]');
  } catch {
    return [];
  }
}

export function ProofreadPanel({ assessment }: { assessment: Assessment }) {
  const [words, setWords] = useState<Set<string> | null>(null);
  const [failed, setFailed] = useState(false);
  const [ignored, setIgnored] = useState(readIgnored);

  useEffect(() => {
    loadWords().then(setWords, () => setFailed(true));
  }, []);

  const deferred = useDeferredValue(assessment); // keeps typing smooth
  const issues = useMemo(() => proofread(deferred, words, new Set(ignored)), [deferred, words, ignored]);

  const ignore = (word: string) => {
    const next = [...ignored, word.toLowerCase()];
    setIgnored(next);
    try {
      window.localStorage.setItem(IGNORE_KEY, JSON.stringify(next));
    } catch {
      // Storage blocked: ignored until reload.
    }
  };

  const jump = (id: string) =>
    document.getElementById(`question-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });

  return (
    <section aria-label="Error list" className="rounded-xl border border-slate-200 bg-white p-4 text-xs">
      <h3 className="text-sm font-semibold text-slate-900">Error list ({issues.length})</h3>
      {failed && <p className="mt-1 text-red-600">The dictionary could not load, so spelling is not being checked.</p>}
      {!words && !failed && <p className="mt-1 text-slate-500">Loading dictionary...</p>}
      {words && issues.length === 0 && <p className="mt-1 text-emerald-700">No misspellings or duplicates found.</p>}
      {issues.length > 0 && (
        <ul className="mt-2 max-h-56 divide-y divide-slate-100 overflow-y-auto">
          {issues.map((issue, i) => (
            <li key={i} className="flex items-start gap-3 py-1.5">
              <span className={`w-20 shrink-0 font-semibold ${issue.kind === 'duplicate' ? 'text-amber-700' : 'text-red-700'}`}>
                {issue.kind === 'duplicate' ? 'Duplicate' : 'Spelling'}
              </span>
              <span className="flex-1 text-slate-700">
                <strong>{issue.where}:</strong> {issue.message}
              </span>
              {issue.questionId && (
                <button type="button" onClick={() => jump(issue.questionId!)} className="font-medium text-blue-600 hover:underline">
                  Go to
                </button>
              )}
              {issue.word && (
                <button type="button" onClick={() => ignore(issue.word!)} className="text-slate-500 hover:underline">
                  Ignore
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
