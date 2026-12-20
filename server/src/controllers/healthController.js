import { isDatabaseReady } from '../config/db.js';
import { sendSuccess } from '../utils/apiResponse.js';

export const showHealth = (_req, res) => {
  const ready = isDatabaseReady();
  return sendSuccess(res, ready ? 200 : 503, {
    status: ready ? 'ok' : 'degraded',
    database: ready ? 'connected' : 'unavailable',
    uptimeSeconds: Math.round(process.uptime()),
  });
};
