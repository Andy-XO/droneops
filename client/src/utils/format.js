const number = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });
const day = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });
const moment = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export const formatNumber = (value) => number.format(value);
export const formatHours = (value) => `${number.format(value)} h`;
export const formatDate = (value) => day.format(new Date(value));
export const formatDateTime = (value) => moment.format(new Date(value));

export const plural = (count, singular, many = `${singular}s`) =>
  `${formatNumber(count)} ${count === 1 ? singular : many}`;
