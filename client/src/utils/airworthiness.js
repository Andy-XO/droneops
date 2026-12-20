export const STATUS_LABELS = {
  airworthy: 'Airworthy',
  maintenance_due: 'Maintenance due',
  inactive: 'Inactive',
};

export const STATUSES = Object.keys(STATUS_LABELS);

export const REASON_LABELS = {
  interval_reached: 'Reached its service interval',
  opening_hours: 'Already overdue when registered',
  interval_changed: 'Overdue after its interval was changed',
};

/**
 * Decides what moving a drone to another status means. The API enforces the
 * same rules; this exists so the interface can offer the right next step.
 */
export const planMove = (drone, target) => {
  if (drone.status === target) return { kind: 'none' };
  if (target === 'maintenance_due') {
    return {
      kind: 'refused',
      message: 'Drones are grounded automatically when they reach their service interval.',
    };
  }
  if (target === 'airworthy' && drone.status === 'maintenance_due') return { kind: 'service' };
  return { kind: 'status' };
};

/** What to tell the user after a status change, which may not land where they asked. */
export const describeMove = (drone) =>
  ({
    airworthy: `${drone.name} is airworthy.`,
    maintenance_due: `${drone.name} is back in use, but needs a service before it can fly.`,
    inactive: `${drone.name} is inactive.`,
  })[drone.status];
