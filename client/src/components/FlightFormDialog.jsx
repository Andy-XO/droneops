import { useState } from 'react';
import { api } from '../api/client.js';
import { useApiQuery } from '../hooks/useApiQuery.js';
import { useForm } from '../hooks/useForm.js';
import { useNotify } from '../hooks/useNotify.js';
import { toLocalInput } from '../utils/dates.js';
import { flightTime, maxLength, numberBetween, required } from '../utils/validation.js';
import { Dialog } from './Dialog.jsx';
import { FormActions, FormField } from './FormField.jsx';
import { QueryView } from './states.jsx';

const rules = {
  drone: [required],
  durationHours: [required, numberBetween(0.01, 24)],
  flightDate: [required, flightTime],
  location: [required, maxLength(200)],
  pilotName: [required, maxLength(100)],
  payload: [maxLength(200)],
  notes: [maxLength(500)],
};

const FlightForm = ({ drones, initialDrone, pilotName, onClose, onSaved }) => {
  const notify = useNotify();
  // A retry belongs to this open form, even if the user edits a field.
  const [submissionId] = useState(() => crypto.randomUUID());
  const { field, formError, isSubmitting, handleSubmit } = useForm({
    initialValues: {
      drone: initialDrone,
      durationHours: '',
      flightDate: toLocalInput(new Date()),
      location: '',
      pilotName,
      payload: '',
      notes: '',
    },
    rules,
    onSubmit: async (values) => {
      const { message } = await api.createFlight({
        ...values,
        submissionId,
        durationHours: Number(values.durationHours),
        flightDate: new Date(values.flightDate).toISOString(),
      });
      notify(message);
      onSaved();
      onClose();
    },
  });

  return (
    <form onSubmit={handleSubmit} noValidate>
      {drones && (
        <FormField as="select" label="Drone" {...field('drone')}>
          <option value="">Choose a drone</option>
          {drones.map(({ id, name, serialNumber }) => (
            <option key={id} value={id}>
              {name} ({serialNumber})
            </option>
          ))}
        </FormField>
      )}
      <div className="field-row">
        <FormField
          label="Hours flown"
          hint="1 h 30 min is 1.5"
          inputMode="decimal"
          {...field('durationHours')}
        />
        <FormField
          label="Flown on"
          type="datetime-local"
          max="9999-12-31T23:59"
          {...field('flightDate')}
        />
      </div>
      <FormField label="Location" {...field('location')} />
      <FormField label="Pilot" {...field('pilotName')} />
      <FormField label="Payload" optional {...field('payload')} />
      <FormField as="textarea" label="Notes" rows={3} optional {...field('notes')} />
      <FormActions error={formError}>
        <button type="submit" className="button button-primary" disabled={isSubmitting}>
          {isSubmitting ? 'Logging flight…' : 'Log flight'}
        </button>
        <button type="button" className="button" onClick={onClose}>
          Cancel
        </button>
      </FormActions>
    </form>
  );
};

/** Lets the user choose among the drones that can fly right now. */
const FlightFormWithChoice = (props) => {
  const query = useApiQuery('/drones?status=airworthy&sort=name&limit=100');
  return (
    <QueryView query={query}>
      {(drones, meta) =>
        drones.length === 0 ? (
          <>
            <p>No drone can fly right now. Complete a service or register a drone first.</p>
            <FormActions>
              <button type="button" className="button" onClick={props.onClose}>
                Close
              </button>
            </FormActions>
          </>
        ) : (
          <>
            {meta.total > drones.length && (
              <p className="detail">
                Showing the first {drones.length} drones. For any other, log the flight from its own
                page.
              </p>
            )}
            <FlightForm {...props} drones={drones} initialDrone="" />
          </>
        )
      }
    </QueryView>
  );
};

/** Without a drone, the form asks which one flew. */
export const FlightFormDialog = ({ drone, ...props }) => (
  <Dialog title={drone ? `Log a flight for ${drone.name}` : 'Log a flight'} onClose={props.onClose}>
    {drone ? (
      <FlightForm {...props} initialDrone={drone.id} />
    ) : (
      <FlightFormWithChoice {...props} />
    )}
  </Dialog>
);
