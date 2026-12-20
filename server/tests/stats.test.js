import { beforeEach, expect, test } from '@jest/globals';
import { Drone } from '../src/models/Drone.js';
import { addDrone, addGroundedDrone, droneInput, fly, signUp } from './helpers.js';

let agent;
beforeEach(async () => {
  agent = await signUp();
});

const getStats = async () => (await agent.get('/api/stats')).body.data;

test('an empty fleet has zeros and no availability figure', async () => {
  expect(await getStats()).toEqual({
    totalDrones: 0,
    dronesByStatus: { airworthy: 0, maintenance_due: 0, inactive: 0 },
    availabilityRate: null,
    totalFleetHours: 0,
    totalFlights: 0,
    flightsLast30Days: 0,
    hoursLast30Days: 0,
    pendingMaintenance: 0,
    serviceDueSoon: [],
  });
});

test('summarises the fleet, leaving inactive drones out of availability', async () => {
  const drone = await addDrone(agent);
  await addDrone(agent);
  await addGroundedDrone(agent);
  const retired = await addDrone(agent);
  await agent.patch(`/api/drones/${retired.id}`).send({ status: 'inactive' });

  await fly(agent, drone, { durationHours: 1.25 });
  await fly(agent, drone, { durationHours: 2, flightDate: '2020-01-01T00:00:00Z' });

  expect(await getStats()).toMatchObject({
    totalDrones: 4,
    dronesByStatus: { airworthy: 2, maintenance_due: 1, inactive: 1 },
    availabilityRate: 67,
    totalFleetHours: 15.25,
    totalFlights: 2,
    flightsLast30Days: 1,
    hoursLast30Days: 1.25,
    pendingMaintenance: 1,
  });
});

test('availability is never rounded up to 100 while a drone is grounded', async () => {
  const { owner } = await Drone.findById((await addGroundedDrone(agent)).id);
  await Drone.insertMany(Array.from({ length: 199 }, () => ({ ...droneInput(), owner })));

  expect(await getStats()).toMatchObject({
    dronesByStatus: { airworthy: 199, maintenance_due: 1 },
    availabilityRate: 99,
  });
});

test('lists airworthy drones with a tenth or less of their interval left, soonest first', async () => {
  await addDrone(agent, { name: 'Plenty left', totalFlightHours: 8.99 });
  await addDrone(agent, { name: 'On the line', totalFlightHours: 9 });
  await addDrone(agent, { name: 'Soonest', totalFlightHours: 9.5 });
  await addGroundedDrone(agent, { name: 'Already grounded' });

  const { serviceDueSoon } = await getStats();
  expect(serviceDueSoon.map(({ name, hoursUntilService }) => [name, hoursUntilService])).toEqual([
    ['Soonest', 0.5],
    ['On the line', 1],
  ]);
});
