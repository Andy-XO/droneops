import { useState } from 'react';
import { api } from '../api/client.js';
import { describeMove, planMove } from '../utils/airworthiness.js';
import { useNotify } from './useNotify.js';

/**
 * Moves drones between statuses. A grounded drone can only return to the air
 * through a service, so that move sets `servicing` for the page to show the
 * service form. `pending` holds the moves being saved, as { droneId: status },
 * for optimistic display.
 */
export const useStatusChange = (onChanged) => {
  const notify = useNotify();
  const [pending, setPending] = useState({});
  const [servicing, setServicing] = useState(null);

  const setPendingMove = (id, status) => setPending((current) => ({ ...current, [id]: status }));

  const moveTo = async (drone, target) => {
    const plan = planMove(drone, target);
    if (plan.kind === 'refused') notify(plan.message, 'error');
    if (plan.kind === 'service') setServicing(drone);
    if (plan.kind !== 'status' || pending[drone.id]) return;

    setPendingMove(drone.id, target);
    try {
      const { data } = await api.updateDrone(drone.id, { status: target });
      notify(describeMove(data));
      onChanged(data);
    } catch (error) {
      notify(`${drone.name} was not moved. ${error.message}`, 'error');
    } finally {
      setPendingMove(drone.id, undefined);
    }
  };

  return { moveTo, pending, servicing, stopServicing: () => setServicing(null) };
};
