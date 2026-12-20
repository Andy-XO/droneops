import { screen, waitFor, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import { failure, fakeApi, heldReply, listOf, makeDrone, openApp } from './helpers.jsx';

const FLEET = listOf([
  makeDrone(),
  makeDrone({
    id: 'e'.repeat(24),
    name: 'Field Scout',
    serialNumber: 'SN-002',
    status: 'inactive',
  }),
]);
const queries = (api) => api.sent('GET /drones').map(({ query }) => query);

test('shows that it is loading, then each drone with its status and service', async () => {
  const { reply, release } = heldReply();
  fakeApi({ 'GET /drones': reply });
  openApp('/fleet');

  expect(await screen.findByRole('heading', { name: 'Fleet' })).toBeInTheDocument();
  expect(screen.getByText('Loading…')).toBeInTheDocument();
  release(FLEET);

  const row = await screen.findByRole('row', { name: /Surveyor 1/ });
  expect(within(row).getByText('Airworthy')).toBeInTheDocument();
  expect(within(row).getByText('30 h left of 50 h')).toBeInTheDocument();
  expect(within(row).getByRole('link')).toHaveAttribute('href', `/fleet/${'d'.repeat(24)}`);
  expect(screen.getAllByRole('row')).toHaveLength(3);
});

test('a new account is told how to begin, without offering to clear filters', async () => {
  fakeApi({ 'GET /drones': listOf([]) });
  openApp('/fleet');
  expect(await screen.findByText('No drones yet')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Clear filters' })).not.toBeInTheDocument();
});

test('a load that fails can be tried again', async () => {
  const api = fakeApi({ 'GET /drones': failure(503, 'DATABASE_UNAVAILABLE', 'Try again shortly') });
  const { user } = openApp('/fleet');

  expect(await screen.findByRole('alert')).toHaveTextContent('Try again shortly');
  api.replies['GET /drones'] = FLEET;
  await user.click(screen.getByRole('button', { name: 'Try again' }));

  expect(await screen.findByText('Field Scout')).toBeInTheDocument();
});

test('a reply that is not from the API is a clear error, not a crash', async () => {
  fakeApi({ 'GET /drones': () => new Response('<h1>Bad gateway</h1>', { status: 502 }) });
  openApp('/fleet');
  expect(await screen.findByRole('alert')).toHaveTextContent(
    "The server isn't responding properly",
  );
});

test('a search is kept in the address and sent to the API', async () => {
  const api = fakeApi({ 'GET /drones': FLEET });
  const { user, location } = openApp('/fleet');
  await screen.findByText('Surveyor 1');

  await user.type(screen.getByLabelText('Search'), 'scout');

  await waitFor(() =>
    expect(queries(api).at(-1)).toEqual({ search: 'scout', sort: '-createdAt', page: '1' }),
  );
  expect(location()).toBe('/fleet?search=scout');
});

test('a filter changed while a search is waiting keeps both', async () => {
  fakeApi({ 'GET /drones': FLEET });
  const { user, location } = openApp('/fleet');
  await screen.findByText('Surveyor 1');

  await user.type(screen.getByLabelText('Search'), 'dji');
  await user.selectOptions(screen.getByLabelText('Status'), 'Inactive');

  await waitFor(() => expect(location()).toContain('search=dji'));
  expect(location()).toContain('status=inactive');
});

test('clearing filters empties the search box and keeps the sort order', async () => {
  const api = fakeApi({ 'GET /drones': listOf([]) });
  const { user, location } = openApp('/fleet?search=zzz&status=inactive&sort=name');

  expect(await screen.findByText('No drones match')).toBeInTheDocument();
  api.replies['GET /drones'] = FLEET;
  await user.click(screen.getByRole('button', { name: 'Clear filters' }));

  expect(await screen.findByText('Surveyor 1')).toBeInTheDocument();
  expect(location()).toBe('/fleet?sort=name');
  expect(screen.getByLabelText('Search')).toHaveValue('');
});

test('pages turn, and a new filter returns to the first page', async () => {
  const api = fakeApi({
    'GET /drones': ({ query }) => listOf(FLEET.data, { page: Number(query.page), totalPages: 2 }),
  });
  const { user, location } = openApp('/fleet');

  expect(await screen.findByText('Page 1 of 2')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
  await user.click(screen.getByRole('button', { name: 'Next' }));
  expect(await screen.findByText('Page 2 of 2')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();

  await user.selectOptions(screen.getByLabelText('Sort by'), 'Name');
  expect(await screen.findByText('Page 1 of 2')).toBeInTheDocument();
  expect(location()).toBe('/fleet?sort=name');
  expect(queries(api).at(-1)).toEqual({ sort: 'name', page: '1' });
});

test('an address past the last page moves to the last page', async () => {
  fakeApi({
    'GET /drones': ({ query }) =>
      listOf(query.page === '9' ? [] : FLEET.data, {
        page: Number(query.page),
        total: 22,
        totalPages: 2,
      }),
  });
  const { location } = openApp('/fleet?page=9');

  expect(await screen.findByText('Page 2 of 2')).toBeInTheDocument();
  expect(location()).toBe('/fleet?page=2');
});

test('nonsense in the address falls back to the usual list', async () => {
  const api = fakeApi({ 'GET /drones': FLEET });
  openApp('/fleet?status=exploded&sort=colour&page=-3&view=globe');
  await screen.findByText('Surveyor 1');
  expect(queries(api)).toEqual([{ sort: '-createdAt', page: '1' }]);
});

test('a slow answer to an old search does not replace the new one', async () => {
  const { reply, release } = heldReply();
  const scout = listOf([FLEET.data[1]]);
  fakeApi({ 'GET /drones': (request) => (request.query.status === 'airworthy' ? reply() : scout) });
  const { user } = openApp('/fleet?status=airworthy');

  await user.selectOptions(await screen.findByLabelText('Status'), 'Inactive');
  await screen.findByText('Field Scout');
  release(listOf([FLEET.data[0]]));
  await new Promise((resolve) => setTimeout(resolve, 20));

  expect(screen.getByText('Field Scout')).toBeInTheDocument();
  expect(screen.queryByText('Surveyor 1')).not.toBeInTheDocument();
});
