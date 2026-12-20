/**
 * The status changes that are possible for a drone, named by what they do.
 * Also the way to move a card without dragging, for keyboard and touch users.
 */
export const DroneActions = ({ drone, onMove, disabled }) => (
  <>
    {drone.status === 'maintenance_due' && (
      <button
        type="button"
        className="button"
        onClick={() => onMove(drone, 'airworthy')}
        disabled={disabled}
      >
        Complete service
      </button>
    )}
    {drone.status === 'inactive' ? (
      <button
        type="button"
        className="button"
        onClick={() => onMove(drone, 'airworthy')}
        disabled={disabled}
      >
        Return to use
      </button>
    ) : (
      <button
        type="button"
        className="button"
        onClick={() => onMove(drone, 'inactive')}
        disabled={disabled}
      >
        Mark inactive
      </button>
    )}
  </>
);
