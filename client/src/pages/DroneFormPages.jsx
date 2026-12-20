import { Link, useNavigate } from 'react-router';
import { api } from '../api/client.js';
import { DroneView } from '../components/DroneView.jsx';
import { FormActions, FormField } from '../components/FormField.jsx';
import { PageHeader } from '../components/PageHeader.jsx';
import { useForm } from '../hooks/useForm.js';
import { useNotify } from '../hooks/useNotify.js';
import { maxLength, numberBetween, required, wholeNumber } from '../utils/validation.js';

const MAX_HOURS = 100_000;

const detailRules = {
  name: [required, maxLength(100)],
  manufacturer: [required, maxLength(100)],
  model: [required, maxLength(100)],
  maintenanceIntervalHours: [required, numberBetween(1, MAX_HOURS)],
  batteryCount: [required, numberBetween(0, 1000), wholeNumber],
};

const notMoreThanTotal = (value, { totalFlightHours }) =>
  Number(value) > Number(totalFlightHours) ? 'Cannot be more than total flight hours' : undefined;

const createRules = {
  ...detailRules,
  serialNumber: [required, maxLength(50)],
  totalFlightHours: [numberBetween(0, MAX_HOURS)],
  hoursAtLastService: [numberBetween(0, MAX_HOURS), notMoreThanTotal],
};

const toDetails = ({ name, manufacturer, model, batteryCount, maintenanceIntervalHours }) => ({
  name,
  manufacturer,
  model,
  batteryCount: Number(batteryCount),
  maintenanceIntervalHours: Number(maintenanceIntervalHours),
});

const DetailFields = ({ field }) => (
  <>
    <div className="field-row">
      <FormField label="Manufacturer" {...field('manufacturer')} />
      <FormField label="Model" {...field('model')} />
    </div>
    <div className="field-row">
      <FormField
        label="Service interval in hours"
        hint="The drone is grounded after flying this long since its last service"
        inputMode="decimal"
        {...field('maintenanceIntervalHours')}
      />
      <FormField label="Number of batteries" inputMode="numeric" {...field('batteryCount')} />
    </div>
  </>
);

export const NewDronePage = () => {
  const navigate = useNavigate();
  const notify = useNotify();
  const { field, formError, isSubmitting, handleSubmit } = useForm({
    initialValues: {
      name: '',
      serialNumber: '',
      manufacturer: '',
      model: '',
      maintenanceIntervalHours: '',
      batteryCount: '',
      totalFlightHours: '',
      hoursAtLastService: '',
    },
    rules: createRules,
    onSubmit: async (values) => {
      const { data } = await api.createDrone({
        ...toDetails(values),
        serialNumber: values.serialNumber,
        totalFlightHours: Number(values.totalFlightHours),
        hoursAtLastService: Number(values.hoursAtLastService),
      });
      notify(
        data.status === 'maintenance_due'
          ? `${data.name} is registered, but its service is overdue, so it is grounded.`
          : `${data.name} is registered.`,
      );
      navigate(`/fleet/${data.id}`, { replace: true });
    },
  });

  return (
    <>
      <PageHeader title="Register drone" />
      <form className="page-form" onSubmit={handleSubmit} noValidate>
        <div className="field-row">
          <FormField label="Name" hint="What your team calls it" {...field('name')} />
          <FormField
            label="Serial number"
            hint="Can't be changed later"
            {...field('serialNumber')}
          />
        </div>
        <DetailFields field={field} />
        <fieldset>
          <legend>Hours already flown</legend>
          <p>
            Leave both blank for a new drone. These can&apos;t be edited later, so that the record
            stays trustworthy.
          </p>
          <div className="field-row">
            <FormField
              label="Total flight hours"
              inputMode="decimal"
              optional
              {...field('totalFlightHours')}
            />
            <FormField
              label="Total hours at its last service"
              hint="If blank, every hour counts towards the next service"
              inputMode="decimal"
              optional
              {...field('hoursAtLastService')}
            />
          </div>
        </fieldset>
        <FormActions error={formError}>
          <button type="submit" className="button button-primary" disabled={isSubmitting}>
            {isSubmitting ? 'Registering drone…' : 'Register drone'}
          </button>
          <Link to="/fleet" className="button">
            Cancel
          </Link>
        </FormActions>
      </form>
    </>
  );
};

const EditDroneForm = ({ drone }) => {
  const navigate = useNavigate();
  const notify = useNotify();
  const { field, formError, isSubmitting, handleSubmit } = useForm({
    initialValues: {
      name: drone.name,
      manufacturer: drone.manufacturer,
      model: drone.model,
      maintenanceIntervalHours: String(drone.maintenanceIntervalHours),
      batteryCount: String(drone.batteryCount),
    },
    rules: detailRules,
    onSubmit: async (values) => {
      const { data } = await api.updateDrone(drone.id, toDetails(values));
      const isNewlyGrounded = data.status === 'maintenance_due' && drone.status === 'airworthy';
      notify(
        isNewlyGrounded
          ? `Changes saved. ${data.name} has passed its new service interval, so it is grounded.`
          : 'Changes saved.',
      );
      navigate(`/fleet/${drone.id}`, { replace: true });
    },
  });

  return (
    <form className="page-form" onSubmit={handleSubmit} noValidate>
      <FormField label="Name" {...field('name')} />
      <DetailFields field={field} />
      <FormActions error={formError}>
        <button type="submit" className="button button-primary" disabled={isSubmitting}>
          {isSubmitting ? 'Saving changes…' : 'Save changes'}
        </button>
        <Link to={`/fleet/${drone.id}`} className="button">
          Cancel
        </Link>
      </FormActions>
    </form>
  );
};

export const EditDronePage = () => (
  <DroneView>
    {({ drone }) => (
      <>
        <PageHeader title={`Edit ${drone.name}`} />
        <EditDroneForm drone={drone} />
      </>
    )}
  </DroneView>
);
