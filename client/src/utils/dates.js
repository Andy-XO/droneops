const pad = (value) => String(value).padStart(2, '0');

/** The local time in the form <input type="datetime-local"> expects. */
export const toLocalInput = (date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
  `T${pad(date.getHours())}:${pad(date.getMinutes())}`;

/** No drone flew before this, so an earlier year is a typing mistake. */
export const EARLIEST_YEAR = 2000;

/** True for a real day from 2000 on, such as 2025-02-28. False for 2025-02-31. */
export const isDay = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00`);
  return (
    !Number.isNaN(date.getTime()) &&
    date.getFullYear() >= EARLIEST_YEAR &&
    toLocalInput(date).startsWith(value)
  );
};

// The API works in exact moments. These turn a day on the user's own calendar
// into the moments it starts and ends for them.
export const startOfDay = (day) => new Date(`${day}T00:00:00`).toISOString();
export const endOfDay = (day) => new Date(`${day}T23:59:59.999`).toISOString();
