import { Link, useParams } from 'react-router';
import { useApiQuery } from '../hooks/useApiQuery.js';
import { PageHeader } from './PageHeader.jsx';
import { QueryView } from './states.jsx';

/** Loads the drone named in the address for a page about that one drone. */
export const DroneView = ({ children }) => {
  const { id } = useParams();
  const query = useApiQuery(`/drones/${encodeURIComponent(id)}`);

  // 400 means the address holds something that could never be a drone's id.
  if ([400, 404].includes(query.error?.status)) {
    return (
      <>
        <PageHeader title="Drone not found" />
        <p>
          It may have been deleted. Go back to the <Link to="/fleet">fleet</Link>.
        </p>
      </>
    );
  }
  return <QueryView query={query}>{(detail) => children(detail, query.reload)}</QueryView>;
};
