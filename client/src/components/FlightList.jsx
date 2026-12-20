import { Link } from 'react-router';
import { formatDateTime, formatHours } from '../utils/format.js';

/** Flights, newest first. The drone column is left out on a drone's own page. */
export const FlightList = ({ flights, showDrone = true }) => (
  <table className="table">
    <thead>
      <tr>
        <th scope="col">Flown</th>
        {showDrone && <th scope="col">Drone</th>}
        <th scope="col" className="number">
          Hours
        </th>
        <th scope="col">Details</th>
      </tr>
    </thead>
    <tbody>
      {flights.map((flight) => (
        <tr key={flight.id}>
          <td>{formatDateTime(flight.flightDate)}</td>
          {showDrone && (
            <td>
              <Link to={`/fleet/${flight.drone.id}`}>{flight.drone.name}</Link>
              <span className="detail">{flight.drone.serialNumber}</span>
            </td>
          )}
          <td className="number">{formatHours(flight.durationHours)}</td>
          <td className="wrap">
            {flight.location}
            <span className="detail">Pilot: {flight.pilotName}</span>
            {flight.payload && <span className="detail">Payload: {flight.payload}</span>}
            {flight.notes && <span className="detail">{flight.notes}</span>}
          </td>
        </tr>
      ))}
    </tbody>
  </table>
);
