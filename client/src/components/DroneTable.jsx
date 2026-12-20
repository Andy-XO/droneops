import { Link } from 'react-router';
import { formatHours } from '../utils/format.js';
import { ServiceGauge } from './ServiceGauge.jsx';
import { StatusBadge } from './StatusBadge.jsx';

export const DroneTable = ({ drones }) => (
  <table className="table">
    <thead>
      <tr>
        <th scope="col">Drone</th>
        <th scope="col" className="hide-narrow">
          Model
        </th>
        <th scope="col">Status</th>
        <th scope="col" className="column-gauge">
          Next service
        </th>
        <th scope="col" className="number hide-narrow">
          Lifetime hours
        </th>
      </tr>
    </thead>
    <tbody>
      {drones.map((drone) => (
        <tr key={drone.id}>
          <th scope="row">
            <Link to={`/fleet/${drone.id}`}>{drone.name}</Link>
            <span className="detail">{drone.serialNumber}</span>
          </th>
          <td className="hide-narrow">
            {drone.model}
            <span className="detail">{drone.manufacturer}</span>
          </td>
          <td>
            <StatusBadge status={drone.status} />
          </td>
          <td>
            <ServiceGauge drone={drone} />
          </td>
          <td className="number hide-narrow">{formatHours(drone.totalFlightHours)}</td>
        </tr>
      ))}
    </tbody>
  </table>
);
