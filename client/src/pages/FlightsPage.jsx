import { useState } from 'react';
import { toQuery } from '../api/client.js';
import { DateFilter } from '../components/DateFilter.jsx';
import { FlightFormDialog } from '../components/FlightFormDialog.jsx';
import { FlightList } from '../components/FlightList.jsx';
import { FormField } from '../components/FormField.jsx';
import { PageHeader } from '../components/PageHeader.jsx';
import { Pagination } from '../components/Pagination.jsx';
import { EmptyState, QueryView } from '../components/states.jsx';
import { useApiQuery } from '../hooks/useApiQuery.js';
import { useAuth } from '../hooks/useAuth.js';
import { useFilters } from '../hooks/useFilters.js';
import { useLastPage } from '../hooks/useLastPage.js';
import { endOfDay, isDay, startOfDay } from '../utils/dates.js';

const SORTS = {
  '-flightDate': 'Latest first',
  flightDate: 'Earliest first',
  '-durationHours': 'Longest first',
  durationHours: 'Shortest first',
};
const DEFAULTS = { drone: '', from: '', to: '', sort: '-flightDate' };
const ALLOWED = { sort: Object.keys(SORTS) };
const isId = (value) => /^[0-9a-f]{24}$/i.test(value);

const DroneFilter = ({ value, onChange }) => {
  const { data: drones = [] } = useApiQuery('/drones?sort=name&limit=100');
  const isListed = drones.some(({ id }) => id === value);

  return (
    <FormField as="select" label="Drone" name="drone" value={value} onChange={onChange}>
      <option value="">All</option>
      {/* Reached by a link from a drone beyond the first hundred. */}
      {value && !isListed && <option value={value}>Selected drone</option>}
      {drones.map(({ id, name }) => (
        <option key={id} value={id}>
          {name}
        </option>
      ))}
    </FormField>
  );
};

const NoFlights = ({ isFiltered, onClear }) =>
  isFiltered ? (
    <EmptyState title="No flights match">
      <p>Try a different drone or a wider range of dates.</p>
      <button type="button" className="button" onClick={onClear}>
        Clear filters
      </button>
    </EmptyState>
  ) : (
    <EmptyState title="No flights yet">
      <p>Log a flight and its hours are added to the drone.</p>
    </EmptyState>
  );

export const FlightsPage = () => {
  const { user } = useAuth();
  const { filters, page, setFilters, setPage } = useFilters(DEFAULTS, ALLOWED);
  const [isLogging, setIsLogging] = useState(false);

  // The address can be edited by hand, so anything unusable counts as blank.
  const drone = isId(filters.drone) ? filters.drone : '';
  const from = isDay(filters.from) ? filters.from : '';
  const to = isDay(filters.to) ? filters.to : '';
  const isBackwards = from !== '' && to !== '' && from > to;

  const search = toQuery({
    drone,
    from: from && startOfDay(from),
    to: to && endOfDay(to),
    sort: filters.sort,
    page,
  });
  const query = useApiQuery(isBackwards ? null : `/flights${search}`);
  useLastPage(query, page, setPage);
  const filterBy = ({ target }) => setFilters({ [target.name]: target.value });

  return (
    <>
      <PageHeader title="Flights">
        <button type="button" className="button button-primary" onClick={() => setIsLogging(true)}>
          Log flight
        </button>
      </PageHeader>

      <div className="toolbar">
        <DroneFilter value={drone} onChange={filterBy} />
        <DateFilter
          label="From"
          name="from"
          value={from}
          onDate={(day) => setFilters({ from: day })}
        />
        <DateFilter
          label="To"
          name="to"
          value={to}
          onDate={(day) => setFilters({ to: day })}
          error={isBackwards ? 'Must be on or after the first date' : undefined}
        />
        <FormField as="select" label="Sort by" name="sort" value={filters.sort} onChange={filterBy}>
          {Object.entries(SORTS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </FormField>
      </div>

      {!isBackwards && (
        <QueryView query={query}>
          {(flights, meta) =>
            meta.total === 0 ? (
              <NoFlights
                isFiltered={Boolean(drone || from || to)}
                onClear={() => setFilters({ drone: '', from: '', to: '' })}
              />
            ) : (
              <>
                <FlightList flights={flights} />
                <Pagination meta={meta} onPage={setPage} />
              </>
            )
          }
        </QueryView>
      )}

      {isLogging && (
        <FlightFormDialog
          pilotName={user.name}
          onClose={() => setIsLogging(false)}
          onSaved={query.reload}
        />
      )}
    </>
  );
};
