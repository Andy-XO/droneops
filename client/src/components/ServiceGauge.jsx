import { formatHours, formatNumber } from '../utils/format.js';

const DUE_SOON_FRACTION = 0.1;

const describe = ({ status, maintenanceIntervalHours, hoursUntilService }) => {
  if (hoursUntilService < 0) return `${formatHours(-hoursUntilService)} overdue`;
  // A grounded drone stays grounded even if its interval is made longer.
  if (hoursUntilService === 0 || status === 'maintenance_due') return 'Service due';
  return `${formatHours(hoursUntilService)} left of ${formatHours(maintenanceIntervalHours)}`;
};

const getLevel = ({ status, maintenanceIntervalHours, hoursUntilService }) => {
  if (status === 'inactive') return 'idle';
  if (status === 'maintenance_due' || hoursUntilService <= 0) return 'over';
  return hoursUntilService <= maintenanceIntervalHours * DUE_SOON_FRACTION ? 'soon' : 'ok';
};

/** An instrument tape showing how far a drone is through its service interval. */
export const ServiceGauge = ({ drone, large = false }) => {
  const interval = drone.maintenanceIntervalHours;
  const used = Math.min(Math.max(1 - drone.hoursUntilService / interval, 0), 1);

  return (
    <div className={`gauge gauge-${getLevel(drone)} ${large ? 'gauge-large' : ''}`}>
      {/* The sentence below says the same thing, so the drawing is skipped by
          screen readers. */}
      <div className="gauge-tape" aria-hidden="true">
        <div className="gauge-used" style={{ width: `${used * 100}%` }} />
        <div className="gauge-pointer" style={{ left: `${used * 100}%` }} />
      </div>
      {large && (
        <div className="gauge-scale" aria-hidden="true">
          {[0, 0.25, 0.5, 0.75, 1].map((mark) => (
            <span key={mark} style={{ left: `${mark * 100}%` }}>
              {formatNumber(interval * mark)}
            </span>
          ))}
        </div>
      )}
      <p className="gauge-text">{describe(drone)}</p>
    </div>
  );
};
