import { screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { DRONE_ID, failure, fakeApi, openApp } from './helpers.jsx';

const statsOf = ([airworthy, grounded, inactive], changes = {}) => ({
  data: {
    totalDrones: airworthy + grounded + inactive,
    dronesByStatus: { airworthy, maintenance_due: grounded, inactive },
    availabilityRate: 80,
    totalFleetHours: 540,
    totalFlights: 12,
    flightsLast30Days: 3,
    hoursLast30Days: 5,
    pendingMaintenance: grounded,
    serviceDueSoon: [],
    ...changes,
  },
});

test.each([
  [[4, 1, 1], '4 of 5 drones can fly'],
  [[3, 0, 2], 'All 3 drones can fly'],
  [[1, 0, 0], 'Your drone can fly'],
  [[0, 1, 0], '0 of 1 drone can fly'],
  [[0, 0, 2], 'Every drone is inactive'],
])('a fleet of %j reads "%s"', async (counts, headline) => {
  fakeApi({ 'GET /stats': statsOf(counts) });
  openApp('/');
  expect(await screen.findByText(headline)).toBeInTheDocument();
});

test('figures, counts and drones due soon lead to their pages', async () => {
  const dueSoon = {
    id: DRONE_ID,
    name: 'Surveyor 1',
    serialNumber: 'SN-001',
    maintenanceIntervalHours: 50,
    hoursUntilService: 5,
  };
  fakeApi({ 'GET /stats': statsOf([4, 2, 0], { serviceDueSoon: [dueSoon] }) });
  openApp('/');

  expect(await screen.findByText('80%')).toBeInTheDocument();
  expect(screen.getByText('540 h')).toBeInTheDocument();
  const hrefOf = (name) => screen.getByRole('link', { name }).getAttribute('href');
  expect(hrefOf('2 maintenance due')).toBe('/fleet?status=maintenance_due');
  expect(hrefOf('Surveyor 1')).toBe(`/fleet/${DRONE_ID}`);
  expect(hrefOf('See maintenance')).toBe('/maintenance');
  expect(screen.getByText(/2 services are waiting/)).toBeInTheDocument();
  expect(screen.getByText('5 h left of 50 h')).toBeInTheDocument();
});

test('availability is left blank when no drone is in use', async () => {
  fakeApi({ 'GET /stats': statsOf([0, 0, 1], { availabilityRate: null }) });
  openApp('/');
  expect((await screen.findByText('Fleet availability')).nextSibling).toHaveTextContent('–');
  expect(screen.queryByText(/waiting to be done/)).not.toBeInTheDocument();
});

test('a new account is led to registering a drone', async () => {
  fakeApi({ 'GET /stats': statsOf([0, 0, 0], { availabilityRate: null }) });
  openApp('/');
  const link = await screen.findByRole('link', { name: 'Register drone' });
  expect(link).toHaveAttribute('href', '/fleet/new');
});

test('a load that fails says why', async () => {
  fakeApi({ 'GET /stats': failure(500, 'INTERNAL_ERROR', 'Something went wrong') });
  openApp('/');
  expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong');
});
