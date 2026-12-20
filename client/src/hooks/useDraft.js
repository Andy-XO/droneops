import { useState } from 'react';

/**
 * The text in a filter box, which can be ahead of the filter in the address
 * while the user is still typing. `send` reports text that is now being applied,
 * so that when it arrives as the new value it does not undo anything typed since.
 */
export const useDraft = (value) => {
  const [text, setText] = useState(value);
  const [seen, setSeen] = useState(value);
  const [sent, send] = useState(null);

  if (value !== seen) {
    setSeen(value);
    send(null);
    // A change made elsewhere, such as "Clear filters", replaces the text.
    if (value !== sent) setText(value);
  }

  return { text, setText, send };
};
