import { Link } from 'react-router';
import { PageHeader } from '../components/PageHeader.jsx';
import { ServiceGauge } from '../components/ServiceGauge.jsx';
import { EmptyState, QueryView } from '../components/states.jsx';
import { useApiQuery } from '../hooks/useApiQuery.js';
import { STATUSES, STATUS_LABELS } from '../utils/airworthiness.js';
import { formatHours, formatNumber, plural } from '../utils/format.js';

const describeFleet = ({ airworthy, maintenance_due: grounded }) => {
  const inUse = airworthy + grounded;
  if (inUse === 0) return 'Every drone is inactive';
  if (grounded === 0) return inUse === 1 ? 'Your drone can fly' : `All ${inUse} drones can fly`;
  return `${airworthy} of ${plural(inUse, 'drone')} can fly`;
};

const FleetSummary = ({ counts }) => (
  <section className="fleet-summary">
    <p className="fleet-headline">{describeFleet(counts)}</p>
    <div className="status-strip" aria-hidden="true">
      {STATUSES.filter((status) => counts[status] > 0).map((status) => (
        <span key={status} className={`strip-${status}`} style={{ flexGrow: counts[status] }} />
      ))}
    </div>
    <ul className="status-counts">
      {STATUSES.map((status) => (
        <li key={status} className={`key-${status}`}>
          <Link to={`/fleet?status=${status}`}>
            {formatNumber(counts[status])} {STATUS_LABELS[status].toLowerCase()}
          </Link>
        </li>
      ))}
    </ul>
  </section>
);

const ServiceDueSoon = ({ drones }) => (
  <section>
    <h2>Service due soon</h2>
    {drones.length === 0 ? (
      <p>No airworthy drone is in the last tenth of its service interval.</p>
    ) : (
      <ul className="due-list">
        {drones.map((drone) => (
          <li key={drone.id}>
            <div>
              <Link to={`/fleet/${drone.id}`}>{drone.name}</Link>
              <span className="detail">{drone.serialNumber}</span>
            </div>
            <ServiceGauge drone={{ ...drone, status: 'airworthy' }} />
          </li>
        ))}
      </ul>
    )}
  </section>
);

const Figures = ({ stats }) => (
  <section>
    <h2>Activity</h2>
    <dl className="figures">
      <div>
        <dt>Fleet availability</dt>
        <dd>{stats.availabilityRate === null ? '–' : `${stats.availabilityRate}%`}</dd>
      </div>
      <div>
        <dt>Flights in the last 30 days</dt>
        <dd>{formatNumber(stats.flightsLast30Days)}</dd>
      </div>
      <div>
        <dt>Hours in the last 30 days</dt>
        <dd>{formatHours(stats.hoursLast30Days)}</dd>
      </div>
      <div>
        <dt>Flights logged in total</dt>
        <dd>{formatNumber(stats.totalFlights)}</dd>
      </div>
      <div>
        <dt>Lifetime hours across the fleet</dt>
        <dd>{formatHours(stats.totalFleetHours)}</dd>
      </div>
    </dl>
  </section>
);

const FleetDashboard = ({ stats }) => (
  <>
    <FleetSummary counts={stats.dronesByStatus} />
    {stats.pendingMaintenance > 0 && (
      <p className="callout">
        {plural(stats.pendingMaintenance, 'service is', 'services are')} waiting to be done.{' '}
        <Link to="/maintenance">See maintenance</Link>
      </p>
    )}
    <div className="dashboard-columns">
      <ServiceDueSoon drones={stats.serviceDueSoon} />
      <Figures stats={stats} />
    </div>
  </>
);

const FirstSteps = () => (
  <EmptyState title="Start with your first drone">
    <p>Register a drone with the hours it has already flown, then log each flight.</p>
    <Link to="/fleet/new" className="button button-primary">
      Register drone
    </Link>
  </EmptyState>
);

export const DashboardPage = () => {
  const query = useApiQuery('/stats');

  return (
    <>
      <PageHeader title="Dashboard" />
      <QueryView query={query}>
        {(stats) => (stats.totalDrones === 0 ? <FirstSteps /> : <FleetDashboard stats={stats} />)}
      </QueryView>
    </>
  );
};
