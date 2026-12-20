import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router';
import { expect, onTestFinished, vi } from 'vitest';
import { App } from '../src/App.jsx';
import { AuthProvider } from '../src/context/AuthProvider.jsx';
import { NotifyProvider } from '../src/context/NotifyProvider.jsx';

export const USER = { id: 'a'.repeat(24), name: 'Asha Rao', email: 'asha@example.com' };
export const DRONE_ID = 'd'.repeat(24);

/** A drone as the API returns it. hoursUntilService follows from the other hours. */
export const makeDrone = (changes = {}) => {
  const drone = {
    id: DRONE_ID,
    name: 'Surveyor 1',
    serialNumber: 'SN-001',
    manufacturer: 'DJI',
    model: 'Matrice 300',
    batteryCount: 4,
    maintenanceIntervalHours: 50,
    totalFlightHours: 20,
    hoursSinceService: 20,
    status: 'airworthy',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...changes,
  };
  return {
    ...drone,
    hoursUntilService: drone.maintenanceIntervalHours - drone.hoursSinceService,
  };
};

export const listOf = (items, meta = {}) => ({
  data: items,
  meta: { page: 1, limit: 20, total: items.length, totalPages: items.length ? 1 : 0, ...meta },
});

/** An error reply in the API's format. Details are given as { field: message }. */
export const failure = (status, code, message, details = {}) => ({
  failure: { status, code, message, details },
});

/** A request that never reaches the server. */
export const OFFLINE = Symbol('offline');

/** Use the same flight time even when a new dialog opens in a later minute. */
export const fillFlightForm = async (user, chooseDrone = false) => {
  await user.click(await screen.findByRole('button', { name: 'Log flight' }));
  const form = within(screen.getByRole('dialog'));
  if (chooseDrone) await user.selectOptions(await form.findByLabelText('Drone'), DRONE_ID);
  await user.type(form.getByLabelText('Hours flown'), '2');
  await user.type(form.getByLabelText('Location'), 'Pune');
  fireEvent.change(form.getByLabelText('Flown on'), { target: { value: '2026-01-05T10:00' } });
  return {
    form,
    submit: () => user.click(form.getByRole('button', { name: 'Log flight' })),
  };
};

const toResponse = (reply) => {
  if (reply === null) return new Response(null, { status: 204 });
  if (!reply.failure) return Response.json(reply);

  const { status, code, message, details } = reply.failure;
  const list = Object.entries(details).map(([field, text]) => ({ field, message: text }));
  return Response.json({ error: { code, message, details: list } }, { status });
};

/** Like a browser, gives up on a request the moment it is cancelled. */
const cancelled = (signal) =>
  new Promise((_resolve, reject) => {
    signal?.addEventListener('abort', () => reject(signal.reason));
  });

/**
 * Stands in for the server. Takes replies by address, such as
 * { 'GET /drones': listOf([]) }, where a reply can also be a function of the
 * request. Returns the requests made, plus `replies` for changing them midway.
 */
export const fakeApi = (routes = {}) => {
  const replies = { 'GET /auth/me': { data: USER }, ...routes };
  const requests = [];
  const unexpected = [];

  vi.stubGlobal('fetch', async (address, { method, body, signal }) => {
    const url = new URL(address, 'http://localhost');
    const key = `${method} ${url.pathname.replace('/api', '')}`;
    const request = {
      key,
      query: Object.fromEntries(url.searchParams),
      body: body && JSON.parse(body),
    };
    requests.push(request);

    const isExpected = key in replies;
    if (!isExpected) unexpected.push(key);
    const reply = isExpected
      ? replies[key]
      : failure(404, 'ROUTE_NOT_FOUND', `No reply for ${key}`);
    const answer = await Promise.race([
      typeof reply === 'function' ? reply(request) : reply,
      cancelled(signal),
    ]);
    signal?.throwIfAborted();
    if (answer === OFFLINE) throw new TypeError('Failed to fetch');
    return answer instanceof Response ? answer : toResponse(answer);
  });

  // Otherwise a missing reply looks like an ordinary error page.
  onTestFinished(() => expect(unexpected).toEqual([]));

  return { replies, sent: (key) => requests.filter((request) => request.key === key) };
};

/** A reply that waits until it is released, for looking at the moment in between. */
export const heldReply = () => {
  let release;
  const reply = new Promise((resolve) => {
    release = resolve;
  });
  return { reply: () => reply, release };
};

/** Opens the whole app at an address. location() is the address it is at now. */
export const openApp = (address = '/') => {
  let current;
  const WatchLocation = () => {
    current = useLocation();
    return null;
  };

  render(
    <MemoryRouter initialEntries={[address]}>
      <NotifyProvider>
        <AuthProvider>
          <App />
          <WatchLocation />
        </AuthProvider>
      </NotifyProvider>
    </MemoryRouter>,
  );
  return {
    user: userEvent.setup({ delay: null }),
    location: () => `${current.pathname}${current.search}`,
  };
};
