import { Link, useLocation } from 'react-router';
import { FormActions, FormField } from '../components/FormField.jsx';
import { ServiceGauge } from '../components/ServiceGauge.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useForm } from '../hooks/useForm.js';
import { email, maxLength, password, required } from '../utils/validation.js';

const EXAMPLE = { status: 'airworthy', maintenanceIntervalHours: 50, hoursUntilService: 4 };

const AuthLayout = ({ title, children }) => (
  <div className="auth">
    <title>{`${title} | DroneOps`}</title>
    <section className="auth-pitch">
      <p className="brand">
        <img src="/drone.svg" alt="" width="28" height="28" />
        DroneOps
      </p>
      <p className="auth-headline">No drone flies past its service.</p>
      <p>
        Log each flight. DroneOps adds up the hours and grounds the drone when its service is due.
      </p>
      <div aria-hidden="true">
        <ServiceGauge drone={EXAMPLE} large />
      </div>
    </section>
    <main className="auth-form">
      <h1>{title}</h1>
      {children}
    </main>
  </div>
);

const loginRules = { email: [required, email], password: [required] };

export const LoginPage = () => {
  const { login, endedBy } = useAuth();
  const { state } = useLocation();
  const { field, formError, isSubmitting, handleSubmit } = useForm({
    initialValues: { email: '', password: '' },
    rules: loginRules,
    onSubmit: login,
  });

  return (
    <AuthLayout title="Log in">
      {endedBy === 'expired' && (
        <p className="callout" role="status">
          Your session has ended. Log in to carry on where you were.
        </p>
      )}
      <form onSubmit={handleSubmit} noValidate>
        <FormField label="Email" type="email" autoComplete="email" {...field('email')} />
        <FormField
          label="Password"
          type="password"
          autoComplete="current-password"
          {...field('password')}
        />
        <FormActions error={formError}>
          <button type="submit" className="button button-primary" disabled={isSubmitting}>
            {isSubmitting ? 'Logging in…' : 'Log in'}
          </button>
        </FormActions>
      </form>
      <p>
        New to DroneOps?{' '}
        <Link to="/register" state={state}>
          Create an account
        </Link>
      </p>
    </AuthLayout>
  );
};

const registerRules = {
  name: [required, maxLength(100)],
  email: [required, email, maxLength(254)],
  password: [required, password],
};

export const RegisterPage = () => {
  const { register } = useAuth();
  const { state } = useLocation();
  const { field, formError, isSubmitting, handleSubmit } = useForm({
    initialValues: { name: '', email: '', password: '' },
    rules: registerRules,
    onSubmit: register,
  });

  return (
    <AuthLayout title="Create an account">
      <form onSubmit={handleSubmit} noValidate>
        <FormField label="Your name" autoComplete="name" {...field('name')} />
        <FormField label="Email" type="email" autoComplete="email" {...field('email')} />
        <FormField
          label="Password"
          hint="At least 8 characters"
          type="password"
          autoComplete="new-password"
          {...field('password')}
        />
        <FormActions error={formError}>
          <button type="submit" className="button button-primary" disabled={isSubmitting}>
            {isSubmitting ? 'Creating account…' : 'Create account'}
          </button>
        </FormActions>
      </form>
      <p>
        Already have an account?{' '}
        <Link to="/login" state={state}>
          Log in
        </Link>
      </p>
    </AuthLayout>
  );
};
