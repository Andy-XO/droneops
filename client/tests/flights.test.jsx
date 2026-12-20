import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import {
  DRONE_ID,
  fakeApi,
  fillFlightForm,
  listOf,
  makeDrone,
  OFFLINE,
  openApp,
  USER,
} from './helpers.jsx';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const flight = {
  id: 'f'.repeat(24),
  drone: { id: DRONE_ID, name: 'Surveyor 1', serialNumber: 'SN-001' },
  durationHours: 2,
  flightDate: '2026-01-05T04:30:00.000Z',
  location: 'Mumbai harbour',
  pilotName: 'Asha Rao',
};
const ROUTES = { 'GET /flights': listOf([flight]), 'GET /drones': listOf([makeDrone()]) };

test('dates are sent as the start and end of those days where the user is', async () => {
  const api = fakeApi(ROUTES);
  openApp(`/flights?drone=${DRONE_ID}&from=2026-01-05&to=2026-01-06`);

  expect(await screen.findByText('Mumbai harbour')).toBeInTheDocument();
  // The tests run in India, 5 h 30 min ahead of UTC.
  expect(api.sent('GET /flights')[0].query).toEqual({
    drone: DRONE_ID,
    from: '2026-01-04T18:30:00.000Z',
    to: '2026-01-06T18:29:59.999Z',
    sort: '-flightDate',
    page: '1',
  });
});

test('an end date before the start is explained instead of searched for', async () => {
  const api = fakeApi(ROUTES);
  openApp('/flights?from=2026-01-06&to=2026-01-05');

  await waitFor(() =>
    expect(screen.getByLabelText('To')).toHaveAccessibleDescription(
      'Must be on or after the first date',
    ),
  );
  expect(api.sent('GET /flights')).toHaveLength(0);

  fireEvent.change(screen.getByLabelText('To'), { target: { value: '2026-01-06' } });
  expect(await screen.findByText('Mumbai harbour')).toBeInTheDocument();
});

// A browser reports 0002, 0020 and 0202 on the way to 2026.
test('a date can be typed, and is used once its year is complete', async () => {
  const api = fakeApi(ROUTES);
  const { location } = openApp('/flights');
  await screen.findByText('Mumbai harbour');
  const from = screen.getByLabelText('From');

  for (const year of ['0002', '0020', '0202']) {
    fireEvent.change(from, { target: { value: `${year}-12-01` } });
    expect(from).toHaveValue(`${year}-12-01`);
  }
  expect(location()).toBe('/flights');

  fireEvent.change(from, { target: { value: '2026-12-01' } });
  await waitFor(() => expect(api.sent('GET /flights')).toHaveLength(2));
  expect(location()).toBe('/flights?from=2026-12-01');

  fireEvent.change(from, { target: { value: '' } });
  await waitFor(() => expect(location()).toBe('/flights'));
});

test('values in the address that cannot be used are ignored', async () => {
  const api = fakeApi(ROUTES);
  openApp('/flights?drone=nope&from=2026-02-31&to=yesterday');
  await screen.findByText('Mumbai harbour');
  expect(api.sent('GET /flights')[0].query).toEqual({ sort: '-flightDate', page: '1' });
});

test('a filter for a drone missing from the menu is still shown', async () => {
  fakeApi(ROUTES);
  openApp(`/flights?drone=${'c'.repeat(24)}`);
  expect(await screen.findByRole('option', { name: 'Selected drone' })).toBeInTheDocument();
  expect(screen.getByLabelText('Drone')).toHaveDisplayValue('Selected drone');
});

test('no flights yet and no matching flights are told apart', async () => {
  fakeApi({ ...ROUTES, 'GET /flights': listOf([]) });
  const { user, location } = openApp('/flights?from=2026-01-01');

  expect(await screen.findByText('No flights match')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Clear filters' }));
  expect(await screen.findByText('No flights yet')).toBeInTheDocument();
  expect(location()).toBe('/flights');
});

test('logging a flight sends an exact moment, reports the grounding and reloads', async () => {
  const message = 'Flight recorded. SN-001 has reached its service interval and is now grounded.';
  const api = fakeApi({ ...ROUTES, 'POST /flights': { data: flight, message } });
  const { user } = openApp('/flights');

  await user.click(await screen.findByRole('button', { name: 'Log flight' }));
  const dialog = screen.getByRole('dialog', { name: 'Log a flight' });
  const submit = () => user.click(within(dialog).getByRole('button', { name: 'Log flight' }));
  await user.selectOptions(await within(dialog).findByLabelText('Drone'), DRONE_ID);
  expect(api.sent('GET /drones').at(-1).query).toMatchObject({ status: 'airworthy' });

  await submit();
  expect(within(dialog).getAllByText('Required')).toHaveLength(2);

  const flownOn = within(dialog).getByLabelText('Flown on');
  await user.type(within(dialog).getByLabelText('Hours flown'), '1.5');
  await user.type(within(dialog).getByLabelText('Location'), 'Nashik');
  fireEvent.change(flownOn, { target: { value: '0026-01-05T10:00' } });
  await submit();
  expect(flownOn).toHaveAccessibleDescription('Must be in 2000 or later');
  fireEvent.change(flownOn, { target: { value: '2999-01-01T10:00' } });
  await submit();
  expect(flownOn).toHaveAccessibleDescription('Cannot be in the future');
  expect(api.sent('POST /flights')).toHaveLength(0);

  fireEvent.change(flownOn, { target: { value: '2026-01-05T10:00' } });
  await submit();

  expect(await screen.findByText(message)).toBeInTheDocument();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(api.sent('POST /flights')[0].body).toEqual({
    drone: DRONE_ID,
    submissionId: expect.stringMatching(UUID),
    durationHours: 1.5,
    flightDate: '2026-01-05T04:30:00.000Z',
    location: 'Nashik',
    pilotName: USER.name,
    payload: '',
    notes: '',
  });
  await waitFor(() => expect(api.sent('GET /flights')).toHaveLength(2));
});

test('retrying from Flights keeps the submission until the dialog closes', async () => {
  const api = fakeApi({ ...ROUTES, 'POST /flights': OFFLINE });
  const { user } = openApp('/flights');
  const { form, submit } = await fillFlightForm(user, true);
  await submit();

  expect(await form.findByRole('alert')).toHaveTextContent("Can't reach the server");
  expect(form.getByLabelText('Drone')).toHaveValue(DRONE_ID);
  expect(form.getByLabelText('Hours flown')).toHaveValue('2');
  expect(form.getByLabelText('Location')).toHaveValue('Pune');
  expect(form.getByLabelText('Flown on')).toHaveValue('2026-01-05T10:00');
  expect(api.sent('GET /flights')).toHaveLength(1);
  const first = api.sent('POST /flights')[0].body;
  expect(first.submissionId).toMatch(UUID);
  expect(first.flightDate).toBe('2026-01-05T04:30:00.000Z');

  const message = 'Flight already recorded';
  api.replies['POST /flights'] = {
    data: { flight, drone: makeDrone(), maintenanceTask: null },
    message,
  };
  await submit();
  expect(await screen.findByText(message)).toBeInTheDocument();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(api.sent('POST /flights')[1].body).toEqual(first);
  await waitFor(() => expect(api.sent('GET /flights')).toHaveLength(2));

  api.replies['POST /flights'] = { data: flight, message: 'Flight recorded.' };
  const next = await fillFlightForm(user, true);
  await next.submit();
  const fresh = api.sent('POST /flights')[2].body;
  expect(fresh).toEqual({ ...first, submissionId: expect.stringMatching(UUID) });
  expect(fresh.submissionId).not.toBe(first.submissionId);
});

test('with nothing able to fly, the dialog says what to do', async () => {
  fakeApi({ ...ROUTES, 'GET /drones': listOf([]) });
  const { user } = openApp('/flights');
  await user.click(await screen.findByRole('button', { name: 'Log flight' }));
  expect(await screen.findByText(/No drone can fly right now/)).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Close' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});
