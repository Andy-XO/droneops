import { useState } from 'react';
import { Link } from 'react-router';
import { toQuery } from '../api/client.js';
import { CompleteServiceDialog } from '../components/CompleteServiceDialog.jsx';
import { PageHeader } from '../components/PageHeader.jsx';
import { Pagination } from '../components/Pagination.jsx';
import { EmptyState, QueryView } from '../components/states.jsx';
import { Switch } from '../components/Switch.jsx';
import { useApiQuery } from '../hooks/useApiQuery.js';
import { useFilters } from '../hooks/useFilters.js';
import { useLastPage } from '../hooks/useLastPage.js';
import { REASON_LABELS } from '../utils/airworthiness.js';
import { formatDate, formatHours } from '../utils/format.js';

const VIEWS = { pending: 'To do', completed: 'Completed' };
const DEFAULTS = { status: 'pending' };
const ALLOWED = { status: Object.keys(VIEWS) };

const TaskList = ({ tasks, onComplete }) => (
  <ul className="task-list">
    {tasks.map((task) => (
      <li key={task.id}>
        <div>
          <Link to={`/fleet/${task.drone.id}`}>{task.drone.name}</Link>
          <span className="detail">{task.drone.serialNumber}</span>
        </div>
        <div>
          {REASON_LABELS[task.reason]} at {formatHours(task.triggeredAtHours)}
          <span className="detail">Raised {formatDate(task.createdAt)}</span>
          {task.status === 'completed' && (
            <>
              <span className="detail">
                Completed {formatDate(task.completedAt)}
                {task.completedBy && ` by ${task.completedBy}`}
              </span>
              <p>{task.notes}</p>
            </>
          )}
        </div>
        {task.status === 'pending' && (
          <button type="button" className="button" onClick={() => onComplete(task)}>
            Complete service
          </button>
        )}
      </li>
    ))}
  </ul>
);

const NoTasks = ({ status }) =>
  status === 'pending' ? (
    <EmptyState title="Nothing to service">
      <p>A drone appears here as soon as it reaches its service interval.</p>
    </EmptyState>
  ) : (
    <EmptyState title="No completed services yet" />
  );

export const MaintenancePage = () => {
  const { filters, page, setFilters, setPage } = useFilters(DEFAULTS, ALLOWED);
  const [completing, setCompleting] = useState(null);
  const query = useApiQuery(`/maintenance${toQuery({ status: filters.status, page })}`);
  useLastPage(query, page, setPage);

  return (
    <>
      <PageHeader title="Maintenance" />
      <div className="toolbar">
        <Switch
          label="Show"
          options={VIEWS}
          value={filters.status}
          onChange={(status) => setFilters({ status })}
        />
      </div>

      <QueryView query={query}>
        {(tasks, meta) =>
          meta.total === 0 ? (
            <NoTasks status={filters.status} />
          ) : (
            <>
              <TaskList tasks={tasks} onComplete={setCompleting} />
              <Pagination meta={meta} onPage={setPage} />
            </>
          )
        }
      </QueryView>

      {completing && (
        <CompleteServiceDialog
          drone={completing.drone}
          taskId={completing.id}
          onClose={() => setCompleting(null)}
          onCompleted={query.reload}
        />
      )}
    </>
  );
};
