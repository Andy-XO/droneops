import { api } from '../api/client.js';
import { useAuth } from '../hooks/useAuth.js';
import { useForm } from '../hooks/useForm.js';
import { useNotify } from '../hooks/useNotify.js';
import { maxLength, required } from '../utils/validation.js';
import { Dialog } from './Dialog.jsx';
import { FormActions, FormField } from './FormField.jsx';

const rules = { notes: [required, maxLength(500)], completedBy: [maxLength(100)] };

const findPendingTask = async (drone) => {
  const { data } = await api.get(`/drones/${drone.id}`);
  const task = data.maintenanceTasks.find(({ status }) => status === 'pending');
  if (!task) throw new Error('This service has already been completed. Reload the page.');
  return task.id;
};

/** Pages that list drones rather than tasks leave taskId out, and it is looked up. */
export const CompleteServiceDialog = ({ drone, taskId, onClose, onCompleted }) => {
  const notify = useNotify();
  const { user } = useAuth();
  const { field, formError, isSubmitting, handleSubmit } = useForm({
    initialValues: { notes: '', completedBy: user.name },
    rules,
    onSubmit: async (report) => {
      const { message } = await api.completeTask(taskId ?? (await findPendingTask(drone)), report);
      notify(message);
      onCompleted();
      onClose();
    },
  });

  return (
    <Dialog title={`Complete service for ${drone.name}`} onClose={onClose}>
      <p>The next service interval starts from the drone&apos;s current lifetime hours.</p>
      <form onSubmit={handleSubmit} noValidate>
        <FormField
          as="textarea"
          label="Work done"
          hint="For example: airframe inspected, props replaced"
          rows={3}
          {...field('notes')}
        />
        <FormField label="Completed by" optional {...field('completedBy')} />
        <FormActions error={formError}>
          <button type="submit" className="button button-primary" disabled={isSubmitting}>
            {isSubmitting ? 'Completing service…' : 'Complete service'}
          </button>
          <button type="button" className="button" onClick={onClose}>
            Cancel
          </button>
        </FormActions>
      </form>
    </Dialog>
  );
};
