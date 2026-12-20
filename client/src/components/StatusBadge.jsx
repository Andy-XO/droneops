import { STATUS_LABELS } from '../utils/airworthiness.js';

export const StatusBadge = ({ status }) => (
  <span className={`badge badge-${status}`}>{STATUS_LABELS[status]}</span>
);
