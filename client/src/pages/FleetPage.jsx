import { Link } from 'react-router';
import { toQuery } from '../api/client.js';
import { DroneBoard } from '../components/DroneBoard.jsx';
import { DroneTable } from '../components/DroneTable.jsx';
import { FormField } from '../components/FormField.jsx';
import { PageHeader } from '../components/PageHeader.jsx';
import { Pagination } from '../components/Pagination.jsx';
import { SearchBox } from '../components/SearchBox.jsx';
import { EmptyState, QueryView } from '../components/states.jsx';
import { Switch } from '../components/Switch.jsx';
import { useApiQuery } from '../hooks/useApiQuery.js';
import { useFilters } from '../hooks/useFilters.js';
import { useLastPage } from '../hooks/useLastPage.js';
import { STATUSES, STATUS_LABELS } from '../utils/airworthiness.js';

const VIEWS = { list: 'List', board: 'Board' };
const SORTS = {
  '-createdAt': 'Newest first',
  hoursUntilService: 'Next service first',
  name: 'Name',
  serialNumber: 'Serial number',
  '-totalFlightHours': 'Most hours first',
};

const DEFAULTS = { view: 'list', search: '', status: '', sort: '-createdAt' };
const ALLOWED = {
  view: Object.keys(VIEWS),
  status: ['', ...STATUSES],
  sort: Object.keys(SORTS),
};

const NoDrones = ({ isFiltered, onClear }) =>
  isFiltered ? (
    <EmptyState title="No drones match">
      <p>Try a different search or status.</p>
      <button type="button" className="button" onClick={onClear}>
        Clear filters
      </button>
    </EmptyState>
  ) : (
    <EmptyState title="No drones yet">
      <p>Register your first drone to start tracking its hours.</p>
    </EmptyState>
  );

const DroneList = ({ filters, page, onPage, onClear }) => {
  const { search, status, sort } = filters;
  const query = useApiQuery(`/drones${toQuery({ search, status, sort, page })}`);
  useLastPage(query, page, onPage);

  return (
    <QueryView query={query}>
      {(drones, meta) =>
        meta.total === 0 ? (
          <NoDrones isFiltered={search.trim() !== '' || status !== ''} onClear={onClear} />
        ) : (
          <>
            <DroneTable drones={drones} />
            <Pagination meta={meta} onPage={onPage} />
          </>
        )
      }
    </QueryView>
  );
};

export const FleetPage = () => {
  const { filters, page, setFilters, setPage } = useFilters(DEFAULTS, ALLOWED);
  const isBoard = filters.view === 'board';
  const filterBy = ({ target }) => setFilters({ [target.name]: target.value });

  return (
    <>
      <PageHeader title="Fleet">
        <Link to="/fleet/new" className="button button-primary">
          Register drone
        </Link>
      </PageHeader>

      <div className="toolbar">
        <SearchBox
          label="Search"
          value={filters.search}
          onSearch={(search) => setFilters({ search })}
          placeholder="Name, serial number, model or maker"
          maxLength={100}
        />
        {!isBoard && (
          <>
            <FormField
              as="select"
              label="Status"
              name="status"
              value={filters.status}
              onChange={filterBy}
            >
              <option value="">All</option>
              {STATUSES.map((status) => (
                <option key={status} value={status}>
                  {STATUS_LABELS[status]}
                </option>
              ))}
            </FormField>
            <FormField
              as="select"
              label="Sort by"
              name="sort"
              value={filters.sort}
              onChange={filterBy}
            >
              {Object.entries(SORTS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </FormField>
          </>
        )}
        <Switch
          label="View"
          options={VIEWS}
          value={filters.view}
          onChange={(view) => setFilters({ view })}
        />
      </div>

      {isBoard ? (
        <DroneBoard search={filters.search} />
      ) : (
        <DroneList
          filters={filters}
          page={page}
          onPage={setPage}
          onClear={() => setFilters({ search: '', status: '' })}
        />
      )}
    </>
  );
};
