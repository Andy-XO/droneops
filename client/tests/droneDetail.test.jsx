import { screen, waitFor, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import {
  DRONE_ID,
  failure,
  fakeApi,
  fillFlightForm,
  listOf,
  makeDrone,
  OFFLINE,
  openApp,
} from './helpers.jsx';

const ADDRESS = `/fleet/${DRONE_ID}`;
const GET = `GET /drones/${DRONE_ID}`;
const DELETE = `DELETE /drones/${DRONE_ID}`;

const flight = {
  id: 'f'.repeat(24),
  durationHours: 2,
  flightDate: '2026-01-05T04:30:00.000Z',
  location: 'Mumbai harbour',
  pilotName: 'Asha Rao',
  payload: 'LiDAR',
  notes: '',
};
const detailOf = ({ flights = [], maintenanceTasks = [], ...drone } = {}) => ({
  data: { drone: makeDrone(drone), flights, maintenanceTasks },
});

test('shows the drone, its flights and its service history', async () => {
  const task = {
    id: '7'.repeat(24),
    status: 'completed',
    reason: 'interval_reached',
    triggeredAtHours: 50,
    completedAt: '2026-01-02T06:00:00.000Z',
    completedBy: 'Ravi',
    notes: 'Props replaced',
  };
  fakeApi({ [GET]: detailOf({ flights: [flight], maintenanceTasks: [task] }) });
  openApp(ADDRESS);

  expect(await screen.findByRole('heading', { name: 'Surveyor 1' })).toBeInTheDocument();
  expect(screen.getByText('30 h left of 50 h')).toBeInTheDocument();
  expect(screen.getByRole('row', { name: /Mumbai harbour.*LiDAR/ })).toBeInTheDocument();
  expect(screen.getByText(/^Completed .* by Ravi$/)).toBeInTheDocument();
  expect(screen.getByText('Reached its service interval at 50 h')).toBeInTheDocument();
  expect(screen.getByText('Props replaced')).toBeInTheDocument();
  expect(document.title).toBe('Surveyor 1 | DroneOps');
});

test.each([
  ['airworthy', ['Log flight', 'Mark inactive']],
  ['maintenance_due', ['Complete service', 'Mark inactive']],
  ['inactive', ['Return to use']],
])('a drone that is %s offers only what it can do', async (status, expected) => {
  fakeApi({ [GET]: detailOf({ status }) });
  openApp(ADDRESS);

  const header = (await screen.findByRole('heading', { level: 1 })).parentElement;
  const buttons = within(header).getAllByRole('button');
  expect(buttons.map((button) => button.textContent)).toEqual(expected);
});

test('deleting asks first, and Cancel keeps the drone', async () => {
  const api = fakeApi({ [GET]: detailOf(), [DELETE]: null, 'GET /drones': listOf([]) });
  const { user, location } = openApp(ADDRESS);

  await user.click(await screen.findByRole('button', { name: 'Delete drone' }));
  let dialog = screen.getByRole('dialog', { name: 'Delete Surveyor 1?' });
  await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(api.sent(DELETE)).toHaveLength(0);

  await user.click(screen.getByRole('button', { name: 'Delete drone' }));
  dialog = screen.getByRole('dialog');
  await user.click(within(dialog).getByRole('button', { name: 'Delete drone' }));
  expect(await screen.findByText('Surveyor 1 was deleted.')).toBeInTheDocument();
  await waitFor(() => expect(location()).toBe('/fleet'));
  expect(api.sent(DELETE)).toHaveLength(1);
});

test('a delete the server refuses is explained in the dialog', async () => {
  const message = 'This drone has recorded flights';
  fakeApi({ [GET]: detailOf(), [DELETE]: failure(409, 'DRONE_HAS_FLIGHTS', message) });
  const { user, location } = openApp(ADDRESS);

  await user.click(await screen.findByRole('button', { name: 'Delete drone' }));
  const dialog = screen.getByRole('dialog');
  await user.click(within(dialog).getByRole('button', { name: 'Delete drone' }));

  expect(await within(dialog).findByRole('alert')).toHaveTextContent(message);
  expect(within(dialog).getByRole('button', { name: 'Delete drone' })).toBeEnabled();
  expect(location()).toBe(ADDRESS);
});

test('a drone that has flown cannot be deleted, and the page says why', async () => {
  fakeApi({ [GET]: detailOf({ flights: [flight] }) });
  openApp(ADDRESS);
  expect(await screen.findByText(/has logged flights, so it can't be deleted/)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Delete drone' })).not.toBeInTheDocument();
});

test('logging a flight here needs no choice of drone and refreshes the page', async () => {
  const api = fakeApi({
    [GET]: detailOf(),
    'POST /flights': { data: flight, message: 'Flight recorded.' },
  });
  const { user } = openApp(ADDRESS);

  await user.click(await screen.findByRole('button', { name: 'Log flight' }));
  const dialog = screen.getByRole('dialog', { name: 'Log a flight for Surveyor 1' });
  expect(within(dialog).queryByLabelText('Drone')).not.toBeInTheDocument();
  await user.type(within(dialog).getByLabelText('Hours flown'), '30');
  await user.type(within(dialog).getByLabelText('Location'), 'Pune');
  await user.click(within(dialog).getByRole('button', { name: 'Log flight' }));
  expect(screen.getByText('Must be 24 or less')).toBeInTheDocument();

  api.replies[GET] = detailOf({ flights: [flight], hoursSinceService: 22 });
  await user.clear(within(dialog).getByLabelText('Hours flown'));
  await user.type(within(dialog).getByLabelText('Hours flown'), '2');
  await user.click(within(dialog).getByRole('button', { name: 'Log flight' }));

  expect(await screen.findByText('28 h left of 50 h')).toBeInTheDocument();
  expect(api.sent('POST /flights')[0].body).toMatchObject({ drone: DRONE_ID, durationHours: 2 });
});

test('retrying on a drone keeps the original submission and refreshes its history once', async () => {
  const api = fakeApi({ [GET]: detailOf(), 'POST /flights': OFFLINE });
  const { user } = openApp(ADDRESS);
  const { form, submit } = await fillFlightForm(user);
  await submit();
  expect(await form.findByRole('alert')).toHaveTextContent("Can't reach the server");
  expect(form.getByLabelText('Location')).toHaveValue('Pune');
  expect(form.getByLabelText('Hours flown')).toHaveValue('2');
  expect(form.getByLabelText('Flown on')).toHaveValue('2026-01-05T10:00');
  expect(api.sent(GET)).toHaveLength(1);
  const first = api.sent('POST /flights')[0].body;
  expect(first).toMatchObject({
    drone: DRONE_ID,
    submissionId: expect.any(String),
    flightDate: '2026-01-05T04:30:00.000Z',
  });

  api.replies[GET] = detailOf({ flights: [flight], hoursSinceService: 22 });
  api.replies['POST /flights'] = {
    data: { flight, drone: makeDrone(), maintenanceTask: null },
    message: 'Flight already recorded',
  };
  await submit();
  expect(await screen.findByText('28 h left of 50 h')).toBeInTheDocument();
  expect(screen.getByText('Flight already recorded')).toBeInTheDocument();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(api.sent('POST /flights')[1].body).toEqual(first);
  expect(api.sent(GET)).toHaveLength(2);

  api.replies['POST /flights'] = { data: flight, message: 'Flight recorded.' };
  const next = await fillFlightForm(user);
  await next.submit();
  const fresh = api.sent('POST /flights')[2].body;
  expect(fresh).toEqual({ ...first, submissionId: expect.any(String) });
  expect(fresh.submissionId).not.toBe(first.submissionId);
});

test('edits and conflicts keep the submission ID until the user dismisses the form', async () => {
  const api = fakeApi({ [GET]: detailOf(), 'POST /flights': OFFLINE });
  const { user } = openApp(ADDRESS);
  const { form, submit } = await fillFlightForm(user);
  await submit();
  await form.findByRole('alert');
  const first = api.sent('POST /flights')[0].body;
  expect(first.submissionId).toBeTruthy();

  const message = 'Check the flight log before logging another flight.';
  api.replies['POST /flights'] = failure(409, 'FLIGHT_SUBMISSION_CONFLICT', message);
  await user.type(form.getByLabelText('Location'), ' airport');
  await submit();
  expect(await form.findByRole('alert')).toHaveTextContent(message);
  expect(api.sent('POST /flights')[1].body).toEqual({ ...first, location: 'Pune airport' });
  await user.clear(form.getByLabelText('Location'));
  await user.type(form.getByLabelText('Location'), 'Pune');
  await submit();
  expect(api.sent('POST /flights')[2].body).toEqual(first);
  expect(api.sent(GET)).toHaveLength(1);
  await user.click(form.getByRole('button', { name: 'Cancel' }));
  const next = await fillFlightForm(user);
  await next.submit();
  expect(api.sent('POST /flights')[3].body.submissionId).not.toBe(first.submissionId);
});

test('fifty flights link to the rest', async () => {
  const flights = Array.from({ length: 50 }, (_, i) => ({ ...flight, id: String(i) }));
  fakeApi({ [GET]: detailOf({ flights }) });
  openApp(ADDRESS);
  const link = await screen.findByRole('link', { name: 'See all flights' });
  expect(link).toHaveAttribute('href', `/flights?drone=${DRONE_ID}`);
});

test.each([
  ['', 404, 'DRONE_NOT_FOUND'],
  ['/edit', 404, 'DRONE_NOT_FOUND'],
  ['', 400, 'VALIDATION_ERROR'],
])('a missing drone%s (%i) is not found, not an error to retry', async (path, status, code) => {
  fakeApi({ [GET]: failure(status, code, 'Nope') });
  openApp(`${ADDRESS}${path}`);
  await waitFor(() => expect(document.title).toBe('Drone not found | DroneOps'));
  expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument();
});
