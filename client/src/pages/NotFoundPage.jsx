import { Link } from 'react-router';
import { PageHeader } from '../components/PageHeader.jsx';

export const NotFoundPage = () => (
  <>
    <PageHeader title="Page not found" />
    <p>
      Nothing is at this address. Go to the <Link to="/">dashboard</Link> or the{' '}
      <Link to="/fleet">fleet</Link>.
    </p>
  </>
);
