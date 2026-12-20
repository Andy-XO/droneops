import { screen, waitFor } from '@testing-library/react';
import { expect, test } from 'vitest';
import { failure, fakeApi, listOf, OFFLINE, openApp, USER } from './helpers.jsx';

const NOT_LOGGED_IN = failure(401, 'UNAUTHENTICATED', 'Please log in');
const EMPTY_FLEET = { 'GET /drones': listOf([]) };

const logIn = async (user, password = 'demo-password') => {
  await user.type(await screen.findByLabelText('Email'), 'asha@example.com');
  await user.type(screen.getByLabelText('Password'), password);
  await user.click(screen.getByRole('button', { name: 'Log in' }));
};

test('a visitor logs in and lands on the page they asked for', async () => {
  const api = fakeApi({
    ...EMPTY_FLEET,
    'GET /auth/me': NOT_LOGGED_IN,
    'POST /auth/login': { data: USER },
  });
  const { user, location } = openApp('/fleet?status=inactive');

  await logIn(user);

  expect(await screen.findByRole('heading', { name: 'Fleet' })).toBeInTheDocument();
  expect(location()).toBe('/fleet?status=inactive');
  expect(screen.getByText('Asha Rao')).toBeInTheDocument();
  expect(api.sent('POST /auth/login')[0].body).toEqual({
    email: 'asha@example.com',
    password: 'demo-password',
  });
});

test('a first visit does not claim that a session ended', async () => {
  fakeApi({ 'GET /auth/me': NOT_LOGGED_IN });
  openApp('/fleet');
  expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument();
  expect(screen.queryByText(/session has ended/)).not.toBeInTheDocument();
});

test('a wrong password is explained and the email is kept', async () => {
  fakeApi({
    'GET /auth/me': NOT_LOGGED_IN,
    'POST /auth/login': failure(401, 'INVALID_CREDENTIALS', 'Incorrect email or password'),
  });
  const { user, location } = openApp('/login');

  await logIn(user, 'wrong-password');

  expect(await screen.findByRole('alert')).toHaveTextContent('Incorrect email or password');
  expect(screen.getByLabelText('Email')).toHaveValue('asha@example.com');
  expect(location()).toBe('/login');
});

test('sign-up problems appear beside their fields before anything is sent', async () => {
  const api = fakeApi({ 'GET /auth/me': NOT_LOGGED_IN });
  const { user } = openApp('/register');

  await user.type(await screen.findByLabelText('Email'), 'not-an-email');
  await user.type(screen.getByLabelText('Password'), 'short');
  await user.click(screen.getByRole('button', { name: 'Create account' }));

  const name = screen.getByLabelText('Your name');
  expect(name).toHaveAccessibleDescription('Required');
  expect(name).toBeInvalid();
  expect(name).toHaveFocus();
  expect(screen.getByLabelText('Email')).toHaveAccessibleDescription(
    'Must be a valid email address',
  );
  expect(screen.getByLabelText('Password')).toHaveAccessibleDescription(
    'At least 8 characters Must be at least 8 characters',
  );
  expect(api.sent('POST /auth/register')).toHaveLength(0);

  await user.type(name, 'A');
  expect(name).toBeValid();
});

test('an email that is already taken is reported beside the email', async () => {
  const message = 'An account with this email already exists';
  fakeApi({
    'GET /auth/me': NOT_LOGGED_IN,
    'POST /auth/register': failure(409, 'EMAIL_TAKEN', message, { email: 'Already in use' }),
  });
  const { user } = openApp('/register');

  await user.type(await screen.findByLabelText('Your name'), 'Asha');
  await user.type(screen.getByLabelText('Email'), 'asha@example.com');
  await user.type(screen.getByLabelText('Password'), 'demo-password');
  await user.click(screen.getByRole('button', { name: 'Create account' }));

  await waitFor(() =>
    expect(screen.getByLabelText('Email')).toHaveAccessibleDescription('Already in use'),
  );
  expect(screen.getByLabelText('Email')).toHaveFocus();
});

test('when a session ends, logging in returns to the same page', async () => {
  const api = fakeApi({ ...EMPTY_FLEET, 'POST /auth/login': { data: USER } });
  const { user, location } = openApp('/fleet');
  await screen.findByText('No drones yet');

  api.replies['GET /maintenance'] = failure(401, 'TOKEN_EXPIRED', 'Your session has expired');
  await user.click(screen.getByRole('link', { name: 'Maintenance' }));
  expect(await screen.findByText(/Your session has ended/)).toBeInTheDocument();

  api.replies['GET /maintenance'] = listOf([]);
  await logIn(user);
  expect(await screen.findByText('Nothing to service')).toBeInTheDocument();
  expect(location()).toBe('/maintenance');
});

test('logging out leaves no way back to the page without logging in', async () => {
  fakeApi({ ...EMPTY_FLEET, 'POST /auth/logout': null });
  const { user, location } = openApp('/fleet');

  await user.click(await screen.findByRole('button', { name: 'Log out' }));

  expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument();
  expect(location()).toBe('/login');
  expect(screen.queryByText(/session has ended/)).not.toBeInTheDocument();
});

test('a failed log out says the user is still logged in', async () => {
  fakeApi({ ...EMPTY_FLEET, 'POST /auth/logout': OFFLINE });
  const { user } = openApp('/fleet');

  await user.click(await screen.findByRole('button', { name: 'Log out' }));

  expect(await screen.findByText(/You are still logged in/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Log out' })).toBeEnabled();
});

test('a logged-in user is sent on from the login page', async () => {
  fakeApi(EMPTY_FLEET);
  const { location } = openApp({ pathname: '/login', state: { from: '/fleet' } });
  await waitFor(() => expect(location()).toBe('/fleet'));
});

test('if the server is down at the start, the user can try again', async () => {
  const api = fakeApi({ ...EMPTY_FLEET, 'GET /auth/me': OFFLINE });
  const { user, location } = openApp('/fleet');

  expect(await screen.findByRole('alert')).toHaveTextContent("Can't reach the server");
  expect(location()).toBe('/fleet');

  api.replies['GET /auth/me'] = { data: USER };
  await user.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByText('No drones yet')).toBeInTheDocument();
});
