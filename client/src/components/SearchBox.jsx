import { useEffect, useRef } from 'react';
import { useDraft } from '../hooks/useDraft.js';
import { FormField } from './FormField.jsx';

const TYPING_PAUSE_MS = 300;

/** Searches once typing pauses, rather than on every key. */
export const SearchBox = ({ label, value, onSearch, ...input }) => {
  const { text, setText, send } = useDraft(value);
  const timer = useRef(null);
  const latestSearch = useRef(onSearch);

  // The pause can outlast a render, so the timer must call the current handler
  // or it would undo a filter changed in the meantime.
  useEffect(() => {
    latestSearch.current = onSearch;
  });
  useEffect(() => {
    // Nothing is waiting to be applied, for example after "Clear filters".
    if (text === value) clearTimeout(timer.current);
  }, [text, value]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const handleChange = ({ target }) => {
    const typed = target.value;
    setText(typed);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      send(typed);
      latestSearch.current(typed);
    }, TYPING_PAUSE_MS);
  };

  return <FormField label={label} type="search" value={text} onChange={handleChange} {...input} />;
};
