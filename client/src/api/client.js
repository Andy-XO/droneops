/** Every failure the app can show, whether it came from the API or the network. */
export class ApiError extends Error {
  constructor(message, { status = 0, code = 'UNKNOWN', details = [] } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.fieldErrors = Object.fromEntries(details.map(({ field, message }) => [field, message]));
  }
}

const SESSION_ENDED = new Set(['UNAUTHENTICATED', 'TOKEN_EXPIRED']);
let onSessionEnded = () => {};

/** Lets the auth context react when any request finds the session is over. */
export const setSessionEndedHandler = (handler) => {
  onSessionEnded = handler;
};

const READ_TIMEOUT_MS = 30_000;

const request = async (method, path, { body, signal } = {}) => {
  let response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      signal,
      ...(body && {
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
    });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new ApiError("Can't reach the server. Check your connection and try again.", {
      code: 'NETWORK_ERROR',
    });
  }

  if (response.status === 204) return null;

  // A proxy in front of a stopped API answers with an empty or HTML body.
  const payload = await response.json().catch(() => null);
  if (response.ok && payload) return payload;

  const error = new ApiError(
    payload?.error?.message ?? "The server isn't responding properly. Try again shortly.",
    { status: response.status, ...payload?.error },
  );
  if (SESSION_ENDED.has(error.code)) onSessionEnded();
  throw error;
};

/** Builds "?a=1&b=2", leaving out empty values. */
export const toQuery = (params) => {
  const used = Object.entries(params).filter(([, value]) => value !== undefined && value !== '');
  return used.length === 0 ? '' : `?${new URLSearchParams(used)}`;
};

/**
 * Gives up on a server that accepts the request but never answers, so the page
 * can offer "Try again". Only for reads: giving up on a save would not undo it.
 */
const get = (path, { signal } = {}) => {
  const timeout = AbortSignal.timeout(READ_TIMEOUT_MS);
  return request('GET', path, { signal: signal ? AbortSignal.any([signal, timeout]) : timeout });
};

export const api = {
  get,
  register: (account) => request('POST', '/auth/register', { body: account }),
  login: (credentials) => request('POST', '/auth/login', { body: credentials }),
  logout: () => request('POST', '/auth/logout'),
  createDrone: (drone) => request('POST', '/drones', { body: drone }),
  updateDrone: (id, changes) => request('PATCH', `/drones/${id}`, { body: changes }),
  deleteDrone: (id) => request('DELETE', `/drones/${id}`),
  createFlight: (flight) => request('POST', '/flights', { body: flight }),
  completeTask: (id, report) => request('PATCH', `/maintenance/${id}/complete`, { body: report }),
};
