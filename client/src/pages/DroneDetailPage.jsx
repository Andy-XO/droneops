import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { api } from '../api/client.js';
import { CompleteServiceDialog } from '../components/CompleteServiceDialog.jsx';
import { ConfirmDialog } from '../components/Dialog.jsx';
import { DroneActions } from '../components/DroneActions.jsx';
import { DroneView } from '../components/DroneView.jsx';
import { FlightFormDialog } from '../components/FlightFormDialog.jsx';
import { FlightList } from '../components/FlightList.jsx';
import { PageHeader } from '../components/PageHeader.jsx';
import { ServiceGauge } from '../components/ServiceGauge.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useNotify } from '../hooks/useNotify.js';
import { useStatusChange } from '../hooks/useStatusChange.js';
import { REASON_LABELS } from '../utils/airworthiness.js';
import { formatDate, formatHours, formatNumber } from '../utils/format.js';

const RECENT_FLIGHTS = 50;

const DroneFacts = ({ drone }) => (
  <dl className="figures">
    <div>
      <dt>Serial number</dt>
      <dd>{drone.serialNumber}</dd>
    </div>
    <div>
      <dt>Aircraft</dt>
      <dd>
        {drone.manufacturer} {drone.model}
      </dd>
    </div>
    <div>
      <dt>Batteries</dt>
      <dd>{formatNumber(drone.batteryCount)}</dd>
    </div>
    <div>
      <dt>Lifetime hours</dt>
      <dd>{formatHours(drone.totalFlightHours)}</dd>
    </div>
    <div>
      <dt>Flown since last service</dt>
      <dd>{formatHours(drone.hoursSinceService)}</dd>
    </div>
  </dl>
);

const ServiceHistory = ({ tasks }) => (
  <section>
    <h2>Service history</h2>
    {tasks.length === 0 ? (
      <p>No service has been needed yet.</p>
    ) : (
      <ul className="history">
        {tasks.map((task) => (
          <li key={task.id}>
            <strong>
              {task.status === 'pending'
                ? 'Waiting to be done'
                : `Completed ${formatDate(task.completedAt)}`}
              {task.completedBy && ` by ${task.completedBy}`}
            </strong>
            <span className="detail">
              {REASON_LABELS[task.reason]} at {formatHours(task.triggeredAtHours)}
            </span>
            {task.notes && <p>{task.notes}</p>}
          </li>
        ))}
      </ul>
    )}
  </section>
);

const RecentFlights = ({ drone, flights }) => (
  <section>
    <h2>Flights</h2>
    {flights.length === 0 ? (
      <p>No flights logged yet.</p>
    ) : (
      <FlightList flights={flights} showDrone={false} />
    )}
    {flights.length === RECENT_FLIGHTS && (
      <p>
        These are the latest {RECENT_FLIGHTS}.{' '}
        <Link to={`/flights?drone=${drone.id}`}>See all flights</Link>
      </p>
    )}
  </section>
);

const DeleteDrone = ({ drone, hasFlown }) => {
  const navigate = useNavigate();
  const notify = useNotify();
  const [isConfirming, setIsConfirming] = useState(false);

  const deleteDrone = async () => {
    await api.deleteDrone(drone.id);
    notify(`${drone.name} was deleted.`);
    navigate('/fleet', { replace: true });
  };

  return (
    <section>
      <h2>Delete this drone</h2>
      {hasFlown ? (
        <p>
          {drone.name} has logged flights, so it can&apos;t be deleted. Mark it inactive to take it
          out of use and keep its history.
        </p>
      ) : (
        <button
          type="button"
          className="button button-danger"
          onClick={() => setIsConfirming(true)}
        >
          Delete drone
        </button>
      )}
      {isConfirming && (
        <ConfirmDialog
          title={`Delete ${drone.name}?`}
          confirmLabel="Delete drone"
          onConfirm={deleteDrone}
          onClose={() => setIsConfirming(false)}
        >
          <p>This removes {drone.serialNumber} and its service history. It can&apos;t be undone.</p>
        </ConfirmDialog>
      )}
    </section>
  );
};

const DroneDetail = ({ detail, reload }) => {
  const { drone, flights, maintenanceTasks } = detail;
  const { user } = useAuth();
  const [isLogging, setIsLogging] = useState(false);
  const { moveTo, pending, servicing, stopServicing } = useStatusChange(reload);

  return (
    <>
      <PageHeader title={drone.name}>
        {drone.status === 'airworthy' && (
          <button
            type="button"
            className="button button-primary"
            onClick={() => setIsLogging(true)}
          >
            Log flight
          </button>
        )}
        <DroneActions drone={drone} onMove={moveTo} disabled={Boolean(pending[drone.id])} />
        <Link to={`/fleet/${drone.id}/edit`} className="button">
          Edit
        </Link>
      </PageHeader>

      <section className="drone-overview">
        <StatusBadge status={drone.status} />
        <ServiceGauge drone={drone} large />
        <DroneFacts drone={drone} />
      </section>

      <RecentFlights drone={drone} flights={flights} />
      <ServiceHistory tasks={maintenanceTasks} />
      <DeleteDrone drone={drone} hasFlown={flights.length > 0} />

      {isLogging && (
        <FlightFormDialog
          drone={drone}
          pilotName={user.name}
          onClose={() => setIsLogging(false)}
          onSaved={reload}
        />
      )}
      {servicing && (
        <CompleteServiceDialog drone={servicing} onClose={stopServicing} onCompleted={reload} />
      )}
    </>
  );
};

export const DroneDetailPage = () => (
  <DroneView>
    {(detail, reload) => <DroneDetail key={detail.drone.id} detail={detail} reload={reload} />}
  </DroneView>
);
