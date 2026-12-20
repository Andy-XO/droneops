/**
 * The demo account's drones. Each history runs from oldest to newest, in days
 * before today, so the dashboard's "last 30 days" always has something in it.
 * Every step is at least one day old, so that none can land in the future.
 * Together they cover every status and every reason for a service.
 */

const fly = (daysAgo, durationHours, notes = '') => ({
  type: 'flight',
  daysAgo,
  durationHours,
  notes,
});
const service = (daysAgo, notes) => ({ type: 'service', daysAgo, notes });
const changeInterval = (daysAgo, hours) => ({ type: 'interval', daysAgo, hours });
const retire = (daysAgo) => ({ type: 'retire', daysAgo });

const bridgeWork = {
  location: 'Mumbai harbour bridge',
  pilotName: 'Asha Rao',
  payload: 'Zenmuse H20T',
};
const farmWork = {
  location: 'Nashik vineyards',
  pilotName: 'Ravi Patil',
  payload: 'Multispectral',
};
const siteWork = { location: 'Pune metro site', pilotName: 'Meera Iyer', payload: 'L2 lidar' };
const solarWork = {
  location: 'Bhadla solar park',
  pilotName: 'Kabir Singh',
  payload: 'Thermal camera',
};

export const DEMO_FLEET = [
  {
    work: bridgeWork,
    drone: {
      name: 'Harbour 1',
      serialNumber: 'M300-0147',
      manufacturer: 'DJI',
      model: 'Matrice 300 RTK',
      batteryCount: 8,
      maintenanceIntervalHours: 20,
      totalFlightHours: 186,
      hoursAtLastService: 172,
    },
    history: [
      fly(74, 2.5),
      fly(70, 2.25, 'Cut short by gusts over the east span'),
      fly(66, 2),
      service(64, 'Airframe inspected, all four props replaced, gimbal recalibrated'),
      fly(52, 3),
      fly(41, 2.75),
      fly(26, 3.5),
      fly(12, 2.5),
      fly(3, 3),
    ],
  },
  {
    work: bridgeWork,
    drone: {
      name: 'Harbour 2',
      serialNumber: 'M300-0152',
      manufacturer: 'DJI',
      model: 'Matrice 300 RTK',
      batteryCount: 6,
      maintenanceIntervalHours: 20,
      totalFlightHours: 94.5,
      hoursAtLastService: 80,
    },
    history: [fly(33, 1.5), fly(19, 1.25), fly(5, 1.5)],
  },
  {
    work: farmWork,
    drone: {
      name: 'Vineyard 1',
      serialNumber: 'M3M-2201',
      manufacturer: 'DJI',
      model: 'Mavic 3 Multispectral',
      batteryCount: 5,
      maintenanceIntervalHours: 15,
      totalFlightHours: 40,
      hoursAtLastService: 30,
    },
    history: [
      fly(48, 1.75),
      fly(34, 2),
      fly(20, 1.5, 'Passed the service interval on this flight'),
      service(18, 'Motors cleaned of dust, two batteries retired'),
      fly(15, 1.25),
      fly(8, 1.5),
      fly(1, 1.25),
    ],
  },
  {
    work: farmWork,
    drone: {
      name: 'Vineyard 2',
      serialNumber: 'M3M-2202',
      manufacturer: 'DJI',
      model: 'Mavic 3 Multispectral',
      batteryCount: 4,
      maintenanceIntervalHours: 15,
      totalFlightHours: 37.5,
      hoursAtLastService: 30,
    },
    history: [
      fly(29, 2),
      fly(16, 2.25),
      fly(6, 1.75),
      fly(2, 1.75, 'Propeller nick seen on landing'),
    ],
  },
  {
    work: siteWork,
    drone: {
      name: 'Mapper 1',
      serialNumber: 'M350-0311',
      manufacturer: 'DJI',
      model: 'Matrice 350 RTK',
      batteryCount: 6,
      maintenanceIntervalHours: 50,
    },
    history: [
      fly(57, 4.5),
      fly(50, 5),
      fly(43, 4.75),
      fly(36, 4.25),
      fly(28, 5),
      fly(21, 4.5),
      fly(14, 4.75),
      fly(7, 4.5),
    ],
  },
  {
    work: siteWork,
    drone: {
      name: 'Mapper 2',
      serialNumber: 'WING-G2-088',
      manufacturer: 'Wingtra',
      model: 'WingtraOne GEN II',
      batteryCount: 4,
      maintenanceIntervalHours: 40,
      totalFlightHours: 61,
      hoursAtLastService: 40,
    },
    history: [fly(38, 3), fly(24, 2.75), fly(10, 3.25), changeInterval(9, 30)],
  },
  {
    work: solarWork,
    drone: {
      name: 'Solar 1',
      serialNumber: 'EVO-M-4410',
      manufacturer: 'Autel',
      model: 'EVO Max 4T',
      batteryCount: 5,
      maintenanceIntervalHours: 25,
      totalFlightHours: 15,
    },
    history: [fly(45, 2), fly(31, 2.25), fly(17, 1.75), fly(4, 2)],
  },
  {
    work: solarWork,
    drone: {
      name: 'Solar 2',
      serialNumber: 'EVO-M-4415',
      manufacturer: 'Autel',
      model: 'EVO Max 4T',
      batteryCount: 5,
      maintenanceIntervalHours: 25,
    },
    history: [fly(22, 1.5), fly(11, 2)],
  },
  {
    work: solarWork,
    drone: {
      name: 'Skydio spare',
      serialNumber: 'X10-0073',
      manufacturer: 'Skydio',
      model: 'X10',
      batteryCount: 3,
      maintenanceIntervalHours: 30,
      totalFlightHours: 33.5,
    },
    history: [],
  },
  {
    work: farmWork,
    drone: {
      name: 'Old Phantom',
      serialNumber: 'P4P-0009',
      manufacturer: 'DJI',
      model: 'Phantom 4 Pro',
      batteryCount: 2,
      maintenanceIntervalHours: 10,
      totalFlightHours: 318,
      hoursAtLastService: 312,
    },
    history: [fly(86, 0.75), fly(80, 0.5, 'Last flight before retirement'), retire(79)],
  },
  {
    work: siteWork,
    drone: {
      name: 'Trainer',
      serialNumber: 'MINI4-0520',
      manufacturer: 'DJI',
      model: 'Mini 4 Pro',
      batteryCount: 3,
      maintenanceIntervalHours: 20,
    },
    history: [],
  },
];
