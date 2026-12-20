import { useState } from 'react';
import { Link } from 'react-router';
import { toQuery } from '../api/client.js';
import { useApiQuery } from '../hooks/useApiQuery.js';
import { useStatusChange } from '../hooks/useStatusChange.js';
import { STATUSES, STATUS_LABELS } from '../utils/airworthiness.js';
import { formatNumber } from '../utils/format.js';
import { CompleteServiceDialog } from './CompleteServiceDialog.jsx';
import { DroneActions } from './DroneActions.jsx';
import { ServiceGauge } from './ServiceGauge.jsx';
import { ErrorState, LoadingState } from './states.jsx';

const COLUMN_LIMIT = 100;

const DroneCard = ({ drone, onMove, isSaving }) => (
  <li
    className="card"
    draggable
    aria-busy={isSaving}
    onDragStart={(event) => {
      event.dataTransfer.setData('text/plain', drone.id);
      event.dataTransfer.effectAllowed = 'move';
    }}
  >
    {/* Links drag as links by default, which would carry an address, not the card. */}
    <Link to={`/fleet/${drone.id}`} draggable={false} className="card-title">
      {drone.name}
    </Link>
    <span className="detail">{drone.serialNumber}</span>
    <ServiceGauge drone={drone} />
    <div className="actions">
      <DroneActions drone={drone} onMove={onMove} disabled={isSaving} />
    </div>
  </li>
);

const BoardColumn = ({ status, drones, total, pending, onMove, onDropId }) => {
  const [isOver, setIsOver] = useState(false);

  // Needed on entering too, or a card let go right after it arrives is lost.
  const acceptDrop = (event) => {
    event.preventDefault();
    setIsOver(true);
  };

  return (
    <section
      className={`column column-${status} ${isOver ? 'column-over' : ''}`}
      aria-label={STATUS_LABELS[status]}
      onDragEnter={acceptDrop}
      onDragOver={acceptDrop}
      onDragLeave={(event) => {
        // Also fires when moving onto a card inside the column.
        if (!event.currentTarget.contains(event.relatedTarget)) setIsOver(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setIsOver(false);
        onDropId(event.dataTransfer.getData('text/plain'));
      }}
    >
      <h2>
        {STATUS_LABELS[status]} <span className="count">{formatNumber(total)}</span>
      </h2>
      {total > COLUMN_LIMIT && (
        <p className="detail">Showing the {COLUMN_LIMIT} closest to their next service.</p>
      )}
      {drones.length === 0 ? (
        <p className="column-empty">No drones</p>
      ) : (
        <ul>
          {drones.map((drone) => (
            <DroneCard
              key={drone.id}
              drone={drone}
              onMove={onMove}
              isSaving={Boolean(pending[drone.id])}
            />
          ))}
        </ul>
      )}
    </section>
  );
};

const useColumn = (status, search) =>
  useApiQuery(
    `/drones${toQuery({ status, search, sort: 'hoursUntilService', limit: COLUMN_LIMIT })}`,
  );

export const DroneBoard = ({ search }) => {
  const queries = [
    useColumn('airworthy', search),
    useColumn('maintenance_due', search),
    useColumn('inactive', search),
  ];
  const reload = () => queries.forEach((query) => query.reload());

  // The API's answer to each move, shown until the columns have reloaded.
  const [changed, setChanged] = useState({});
  const handleChanged = (drone) => {
    setChanged((current) => ({ ...current, [drone.id]: drone }));
    reload();
  };
  const { moveTo, pending, servicing, stopServicing } = useStatusChange(handleChanged);

  const failed = queries.find(({ error }) => error);
  if (failed) return <ErrorState error={failed.error} onRetry={reload} />;
  if (queries.some(({ data }) => !data)) return <LoadingState />;

  // The columns load separately, so mid-move a drone can be in two of them or in
  // neither. The most recently updated copy is the right one.
  const answers = queries.some(({ isLoading }) => isLoading) ? Object.values(changed) : [];
  const loaded = new Map();
  for (const drone of [...queries.flatMap(({ data }) => data), ...answers]) {
    const known = loaded.get(drone.id);
    if (!known || drone.updatedAt > known.updatedAt) loaded.set(drone.id, drone);
  }
  const drones = [...loaded.values()]
    .map((drone) => ({ ...drone, status: pending[drone.id] ?? drone.status }))
    .sort((a, b) => a.hoursUntilService - b.hoursUntilService);

  const dropOn = (status) => (id) => {
    const drone = loaded.get(id);
    if (drone) moveTo(drone, status);
  };

  return (
    <>
      <div className="board">
        {STATUSES.map((status, index) => {
          const inColumn = drones.filter((drone) => drone.status === status);
          return (
            <BoardColumn
              key={status}
              status={status}
              drones={inColumn}
              // Past the limit only the API knows how many there are.
              total={Math.max(
                inColumn.length,
                queries[index].meta.total > COLUMN_LIMIT ? queries[index].meta.total : 0,
              )}
              pending={pending}
              onMove={moveTo}
              onDropId={dropOn(status)}
            />
          );
        })}
      </div>
      {servicing && (
        <CompleteServiceDialog drone={servicing} onClose={stopServicing} onCompleted={reload} />
      )}
    </>
  );
};
