import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { expect, test } from 'vitest';
import { DRONE_ID, failure, fakeApi, heldReply, makeDrone, OFFLINE, openApp } from './helpers.jsx';

const drone = makeDrone();
const detailOf = (changes) => ({
  data: { drone: makeDrone(changes), flights: [], maintenanceTasks: [] },
});
const DETAIL = `GET /drones/${DRONE_ID}`;

const fillIn = async (user, changes = {}) => {
  const values = {
    Name: 'Surveyor 1',
    'Serial number': 'sn-001',
    Manufacturer: 'DJI',
    Model: 'Matrice 300',
    'Service interval in hours': '50',
    'Number of batteries': '4',
    ...changes,
  };
  await screen.findByLabelText('Name');
  for (const [label, value] of Object.entries(values)) {
    await user.type(screen.getByLabelText(label), value);
  }
};
const submit = (user) => user.click(screen.getByRole('button', { name: 'Register drone' }));

test('registering sends numbers, treats blank hours as zero and opens the drone', async () => {
  const api = fakeApi({ 'POST /drones': { data: drone }, [DETAIL]: detailOf() });
  const { user, location } = openApp('/fleet/new');

  await fillIn(user);
  await submit(user);

  expect(await screen.findByRole('heading', { name: 'Surveyor 1' })).toBeInTheDocument();
  expect(location()).toBe(`/fleet/${DRONE_ID}`);
  expect(screen.getByText('Surveyor 1 is registered.')).toBeInTheDocument();
  expect(api.sent('POST /drones')[0].body).toEqual({
    name: 'Surveyor 1',
    serialNumber: 'sn-001',
    manufacturer: 'DJI',
    model: 'Matrice 300',
    maintenanceIntervalHours: 50,
    batteryCount: 4,
    totalFlightHours: 0,
    hoursAtLastService: 0,
  });
});

test('an empty form names every required field and sends nothing', async () => {
  const api = fakeApi();
  const { user } = openApp('/fleet/new');

  await screen.findByLabelText('Name');
  await submit(user);

  expect(screen.getAllByText('Required')).toHaveLength(6);
  expect(screen.getByLabelText('Name')).toHaveFocus();
  expect(api.sent('POST /drones')).toHaveLength(0);
});

test('the last service cannot be later than the total hours', async () => {
  const api = fakeApi();
  const { user } = openApp('/fleet/new');

  await fillIn(user, {
    'Total flight hours (optional)': '40',
    'Total hours at its last service (optional)': '41',
  });
  await submit(user);

  expect(screen.getByText('Cannot be more than total flight hours')).toBeInTheDocument();
  expect(api.sent('POST /drones')).toHaveLength(0);
});

test('a serial number already in use is reported beside it', async () => {
  fakeApi({
    'POST /drones': failure(
      409,
      'DUPLICATE_KEY',
      'A record with this serialNumber already exists',
      {
        serialNumber: 'Already in use',
      },
    ),
  });
  const { user } = openApp('/fleet/new');

  await fillIn(user);
  await submit(user);

  expect(await screen.findByText('Already in use')).toBeInTheDocument();
  expect(screen.getByLabelText('Serial number')).toHaveFocus();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

test('an API problem with a field the form lacks is still shown', async () => {
  fakeApi({
    'POST /drones': failure(400, 'VALIDATION_ERROR', 'Validation failed', { colour: 'Unknown' }),
  });
  const { user } = openApp('/fleet/new');

  await fillIn(user);
  await submit(user);

  expect(await screen.findByRole('alert')).toHaveTextContent('Validation failed');
});

test('when the network fails, the typed values stay and can be sent again', async () => {
  const api = fakeApi({ 'POST /drones': OFFLINE, [DETAIL]: detailOf() });
  const { user, location } = openApp('/fleet/new');

  await fillIn(user);
  await submit(user);
  expect(await screen.findByRole('alert')).toHaveTextContent("Can't reach the server");
  expect(screen.getByLabelText('Serial number')).toHaveValue('sn-001');

  api.replies['POST /drones'] = { data: drone };
  await submit(user);
  await waitFor(() => expect(location()).toBe(`/fleet/${DRONE_ID}`));
});

test('submitting twice at once registers the drone once', async () => {
  const { reply, release } = heldReply();
  const api = fakeApi({ 'POST /drones': reply, [DETAIL]: detailOf() });
  const { user, location } = openApp('/fleet/new');

  await fillIn(user);
  // Inside one act(), so the second arrives before the button can be disabled.
  const form = screen.getByLabelText('Name').closest('form');
  act(() => {
    fireEvent.submit(form);
    fireEvent.submit(form);
  });
  expect(screen.getByRole('button', { name: 'Registering drone…' })).toBeDisabled();
  release({ data: drone });

  await waitFor(() => expect(location()).toBe(`/fleet/${DRONE_ID}`));
  expect(api.sent('POST /drones')).toHaveLength(1);
});

test('a drone registered past its service is announced as grounded', async () => {
  const overdue = { status: 'maintenance_due', hoursSinceService: 60 };
  fakeApi({ 'POST /drones': { data: makeDrone(overdue) }, [DETAIL]: detailOf(overdue) });
  const { user } = openApp('/fleet/new');

  await fillIn(user, { 'Total flight hours (optional)': '60' });
  await submit(user);

  expect(await screen.findByText(/its service is overdue, so it is grounded/)).toBeInTheDocument();
});

test('editing starts from the saved values and says if the change grounds the drone', async () => {
  const grounded = { maintenanceIntervalHours: 10, status: 'maintenance_due' };
  const api = fakeApi({
    [DETAIL]: detailOf(),
    [`PATCH /drones/${DRONE_ID}`]: { data: makeDrone(grounded) },
  });
  const { user } = openApp(`/fleet/${DRONE_ID}/edit`);

  const interval = await screen.findByLabelText('Service interval in hours');
  expect(interval).toHaveValue('50');
  expect(screen.queryByLabelText('Serial number')).not.toBeInTheDocument();
  await user.clear(interval);
  await user.type(interval, '10');
  await user.click(screen.getByRole('button', { name: 'Save changes' }));

  expect(await screen.findByText(/has passed its new service interval/)).toBeInTheDocument();
  expect(api.sent(`PATCH /drones/${DRONE_ID}`)[0].body).toEqual({
    name: 'Surveyor 1',
    manufacturer: 'DJI',
    model: 'Matrice 300',
    batteryCount: 4,
    maintenanceIntervalHours: 10,
  });
});
