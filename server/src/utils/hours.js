/**
 * Adding floats like 0.1 and 0.2 accumulates binary error, so every stored or
 * derived hours value is rounded to two decimals.
 */
export const roundHours = (value) => Math.round(value * 100) / 100;

export const hoursSinceService = (drone) =>
  roundHours(drone.totalFlightHours - drone.hoursAtLastService);

export const hoursUntilService = (drone) =>
  roundHours(drone.maintenanceIntervalHours - hoursSinceService(drone));

/** The same figure as hoursUntilService, for use inside a database query. */
export const hoursUntilServiceExpr = {
  $round: [
    {
      $subtract: [
        '$maintenanceIntervalHours',
        { $subtract: ['$totalFlightHours', '$hoursAtLastService'] },
      ],
    },
    2,
  ],
};
