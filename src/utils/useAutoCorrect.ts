import React, { useRef, useState } from 'react';
import { capitalizeSentences, finishText, fixWordBefore, TextKind } from './autocorrect';

const KEY = 'insighted.autocorrect';
type Field = HTMLInputElement | HTMLTextAreaElement;

/** Returns props for a text box that corrects itself while the teacher types. */
export function useAutoCorrect() {
  const [enabled, setEnabled] = useState(() => {
    try {
      return window.localStorage.getItem(KEY) !== 'off';
    } catch {
      return true;
    }
  });
  const typed = useRef(false);

  const toggle = () => {
    setEnabled(!enabled);
    try {
      window.localStorage.setItem(KEY, enabled ? 'off' : 'on');
    } catch {
      // Storage blocked: the switch still works until reload.
    }
  };

  /** `write(value, isCorrection)` stores the value in the draft. */
  const bind = (kind: TextKind, write: (value: string, isCorrection: boolean) => void) => ({
    spellCheck: true,
    lang: 'en',
    onFocus: () => {
      typed.current = false;
    },
    onChange: (event: React.ChangeEvent<Field>) => {
      const el = event.target;
      const value = el.value;
      const caret = el.selectionStart ?? value.length;
      typed.current = true;
      write(value, false);
      const inputType = (event.nativeEvent as InputEvent).inputType;
      // Correct only when a word was just finished by typing.
      if (!enabled || inputType !== 'insertText' && inputType !== 'insertLineBreak') return;
      if (!/[\s.,!?;:]/.test(value[caret - 1] || '')) return;
      const fixed = fixWordBefore(value, caret);
      if (fixed.text === value) return;
      write(fixed.text, true); // separate undo step, so Ctrl+Z reverts only the correction
      requestAnimationFrame(() => el.setSelectionRange(caret + fixed.shift, caret + fixed.shift));
    },
    onBlur: (event: React.FocusEvent<Field>) => {
      if (!enabled || !typed.current) return;
      typed.current = false;
      const value = event.target.value;
      const next = kind === 'title' ? capitalizeSentences(value) : finishText(value, kind);
      if (next !== value) write(next, true);
    },
  });

  /** Call after undo/redo so leaving the box does not redo the correction. */
  const forget = () => {
    typed.current = false;
  };

  return { enabled, toggle, bind, forget };
}
