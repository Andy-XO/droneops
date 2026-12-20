import { useDraft } from '../hooks/useDraft.js';
import { isDay } from '../utils/dates.js';
import { FormField } from './FormField.jsx';

/**
 * A date that filters a list. Typing 2026 makes the browser report the years
 * 0002, 0020 and 0202 on the way, so a date is applied only once it is usable.
 */
export const DateFilter = ({ value, onDate, ...field }) => {
  const { text, setText, send } = useDraft(value);

  const handleChange = ({ target }) => {
    setText(target.value);
    if (target.value === '' || isDay(target.value)) {
      send(target.value);
      onDate(target.value);
    }
  };

  // Without a maximum, browsers let a year have six digits.
  return <FormField type="date" max="9999-12-31" value={text} onChange={handleChange} {...field} />;
};
