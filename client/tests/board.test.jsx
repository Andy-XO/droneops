import { createEvent, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import { failure, fakeApi, heldReply, listOf, makeDrone, openApp, USER } from './helpers.jsx';

const FLYING = makeDrone({ id: '1'.repeat(24), name: 'Surveyor' });
const GROUNDED = makeDrone({
  id: '2'.repeat(24),
  name: 'Mapper',
  status: 'maintenance_due',
  hoursSinceService: 55,
});
const RETIRED = makeDrone({ id: '3'.repeat(24), name: 'Trainer', status: 'inactive' });
const LATER = '2026-02-01T00:00:00.000Z';

/** A fake API that remembers changes, since the board reloads after each one. */
const openBoard = async (routes = {}) => {
  const fleet = new Map([FLYING, GROUNDED, RETIRED].map((drone) => [drone.id, drone]));
  const save = (id, changes) => {
    fleet.set(id, makeDrone({ ...fleet.get(id), ...changes, updatedAt: LATER }));
    return { data: fleet.get(id) };
  };
  const patch = (id) => ({ [`PATCH /drones/${id}`]: ({ body }) => save(id, body) });

  const api = fakeApi({
    'GET /drones': ({ query }) =>
      listOf([...fleet.values()].filter(({ status }) => status === query.status)),
    ...patch(FLYING.id),
    ...patch(RETIRED.id),
    ...routes,
  });
  const app = openApp('/fleet?view=board');
  await screen.findByRole('region', { name: 'Airworthy' });
  return { api, save, ...app };
};

const column = (name) => screen.getByRole('region', { name });
const cardsIn = (name) =>
  within(column(name))
    .queryAllByRole('link')
    .map((link) => link.textContent);
const card = (name) => screen.getByRole('link', { name }).closest('li');

/** Drags as a browser does: one data store shared by every event. */
const drag = (name, target) => {
  const store = {};
  const dataTransfer = {
    setData: (type, value) => (store[type] = value),
    getData: (type) => store[type],
  };
  fireEvent.dragStart(card(name), { dataTransfer });
  fireEvent.dragEnter(column(target), { dataTransfer });
  fireEvent.dragOver(column(target), { dataTransfer });
  fireEvent.drop(column(target), { dataTransfer });
};

test('each drone is in the column for its status', async () => {
  await openBoard();
  expect(cardsIn('Airworthy')).toEqual(['Surveyor']);
  expect(cardsIn('Maintenance due')).toEqual(['Mapper']);
  expect(cardsIn('Inactive')).toEqual(['Trainer']);
  expect(screen.queryByLabelText('Status')).not.toBeInTheDocument();
});

test('a dragged card moves at once, before the server answers', async () => {
  const { reply, release } = heldReply();
  const { api, save } = await openBoard({ [`PATCH /drones/${RETIRED.id}`]: reply });

  drag('Trainer', 'Airworthy');
  await waitFor(() => expect(cardsIn('Airworthy')).toContain('Trainer'));
  expect(cardsIn('Inactive')).toEqual([]);
  expect(card('Trainer')).toHaveAttribute('aria-busy', 'true');

  release(save(RETIRED.id, { status: 'airworthy' }));
  expect(await screen.findByText('Trainer is airworthy.')).toBeInTheDocument();
  await waitFor(() => expect(card('Trainer')).toHaveAttribute('aria-busy', 'false'));
  expect(cardsIn('Airworthy')).toContain('Trainer');
  expect(api.sent(`PATCH /drones/${RETIRED.id}`)[0].body).toEqual({ status: 'airworthy' });
});

// The columns reload separately, so for a moment only one of them is up to date.
test.each(['inactive', 'airworthy'])(
  'a moved card stays in one place while the %s column is still reloading',
  async (slowStatus) => {
    const { user, api } = await openBoard();
    const { reply, release } = heldReply();
    const getDrones = api.replies['GET /drones'];
    api.replies['GET /drones'] = (request) =>
      request.query.status === slowStatus ? reply() : getDrones(request);

    await user.click(within(card('Trainer')).getByRole('button', { name: 'Return to use' }));
    await waitFor(() => expect(api.sent('GET /drones')).toHaveLength(6));
    await waitFor(() => expect(card('Trainer')).toHaveAttribute('aria-busy', 'false'));

    expect(cardsIn('Airworthy')).toContain('Trainer');
    expect(cardsIn('Inactive')).toEqual([]);

    release(getDrones({ query: { status: slowStatus } }));
    await waitFor(() => expect(cardsIn('Airworthy')).toContain('Trainer'));
    expect(cardsIn('Inactive')).toEqual([]);
  },
);

test('a second drone can be moved while the first is still being saved', async () => {
  const { reply, release } = heldReply();
  const { user, api, save } = await openBoard({ [`PATCH /drones/${RETIRED.id}`]: reply });

  await user.click(within(card('Trainer')).getByRole('button', { name: 'Return to use' }));
  await user.click(within(card('Surveyor')).getByRole('button', { name: 'Mark inactive' }));
  await waitFor(() => expect(api.sent(`PATCH /drones/${FLYING.id}`)).toHaveLength(1));
  expect(cardsIn('Airworthy')).toEqual(['Trainer']);
  expect(cardsIn('Inactive')).toEqual(['Surveyor']);

  release(save(RETIRED.id, { status: 'airworthy' }));
  await waitFor(() => expect(card('Trainer')).toHaveAttribute('aria-busy', 'false'));
  expect(cardsIn('Airworthy')).toEqual(['Trainer']);
  expect(cardsIn('Inactive')).toEqual(['Surveyor']);
});

test('a card returns to its column when the move fails', async () => {
  const offline = failure(503, 'DATABASE_UNAVAILABLE', 'The database is unavailable.');
  const { user } = await openBoard({ [`PATCH /drones/${FLYING.id}`]: offline });

  await user.click(within(card('Surveyor')).getByRole('button', { name: 'Mark inactive' }));

  expect(
    await screen.findByText('Surveyor was not moved. The database is unavailable.'),
  ).toBeInTheDocument();
  expect(cardsIn('Airworthy')).toEqual(['Surveyor']);
});

test('a returning drone that is overdue lands in Maintenance due', async () => {
  const { user, api, save } = await openBoard();
  api.replies[`PATCH /drones/${RETIRED.id}`] = () =>
    save(RETIRED.id, { status: 'maintenance_due' });

  await user.click(within(card('Trainer')).getByRole('button', { name: 'Return to use' }));

  expect(await screen.findByText(/needs a service before it can fly/)).toBeInTheDocument();
  await waitFor(() => expect(cardsIn('Maintenance due')).toContain('Trainer'));
});

test('nothing can be dropped on Maintenance due', async () => {
  const { api } = await openBoard();
  drag('Surveyor', 'Maintenance due');

  expect(await screen.findByText(/grounded automatically/)).toBeInTheDocument();
  expect(cardsIn('Airworthy')).toEqual(['Surveyor']);
  expect(api.sent(`PATCH /drones/${FLYING.id}`)).toHaveLength(0);
});

test('a card dropped where it already is does nothing', async () => {
  const { api } = await openBoard();
  drag('Surveyor', 'Airworthy');
  expect(api.sent(`PATCH /drones/${FLYING.id}`)).toHaveLength(0);
});

// Browsers only deliver a drop if the last event before it was cancelled, and
// for a quick flick that event is dragenter.
test.each(['dragEnter', 'dragOver'])('a column accepts a card on %s', async (name) => {
  await openBoard();
  const event = createEvent[name](column('Airworthy'));
  fireEvent(column('Airworthy'), event);
  expect(event.defaultPrevented).toBe(true);
});

test('a grounded drone dropped on Airworthy needs its service completed', async () => {
  const taskId = '9'.repeat(24);
  const { user, api, save } = await openBoard({
    [`GET /drones/${GROUNDED.id}`]: {
      data: {
        drone: GROUNDED,
        flights: [],
        maintenanceTasks: [
          { id: '8'.repeat(24), status: 'completed' },
          { id: taskId, status: 'pending' },
        ],
      },
    },
  });
  api.replies[`PATCH /maintenance/${taskId}/complete`] = () => {
    save(GROUNDED.id, { status: 'airworthy', hoursSinceService: 0 });
    return { data: {}, message: 'Service completed.' };
  };

  drag('Mapper', 'Airworthy');
  const dialog = await screen.findByRole('dialog', { name: 'Complete service for Mapper' });
  expect(cardsIn('Maintenance due')).toEqual(['Mapper']);
  const complete = within(dialog).getByRole('button', { name: 'Complete service' });

  await user.click(complete);
  expect(within(dialog).getByLabelText('Work done')).toHaveAccessibleDescription(/Required/);

  await user.type(within(dialog).getByLabelText('Work done'), 'Props replaced');
  await user.click(complete);

  await waitFor(() => expect(cardsIn('Airworthy')).toContain('Mapper'));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(api.sent(`PATCH /maintenance/${taskId}/complete`)[0].body).toEqual({
    notes: 'Props replaced',
    completedBy: USER.name,
  });
});

test('a service someone else already completed is explained', async () => {
  const { user } = await openBoard({
    [`GET /drones/${GROUNDED.id}`]: {
      data: { drone: GROUNDED, flights: [], maintenanceTasks: [] },
    },
  });

  await user.click(within(card('Mapper')).getByRole('button', { name: 'Complete service' }));
  await user.type(screen.getByLabelText('Work done'), 'Props replaced');
  const dialog = screen.getByRole('dialog');
  await user.click(within(dialog).getByRole('button', { name: 'Complete service' }));

  expect(await within(dialog).findByRole('alert')).toHaveTextContent('already been completed');
});

test('the board says so when it cannot load', async () => {
  fakeApi({ 'GET /drones': failure(500, 'INTERNAL_ERROR', 'Something went wrong') });
  openApp('/fleet?view=board');
  expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong');
});
