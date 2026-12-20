import { screen, waitFor, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import { DRONE_ID, fakeApi, listOf, openApp } from './helpers.jsx';

const pending = {
  id: '9'.repeat(24),
  drone: { id: DRONE_ID, name: 'Surveyor 1', serialNumber: 'SN-001' },
  status: 'pending',
  reason: 'interval_reached',
  triggeredAtHours: 50,
  createdAt: '2026-01-05T04:30:00.000Z',
};
const completed = {
  ...pending,
  status: 'completed',
  completedAt: '2026-01-06T04:30:00.000Z',
  completedBy: 'Ravi',
  notes: 'Props replaced',
};
const COMPLETE = `PATCH /maintenance/${pending.id}/complete`;

test('a service is completed and then found under Completed', async () => {
  const api = fakeApi({
    'GET /maintenance': listOf([pending]),
    [COMPLETE]: { data: {}, message: 'Service completed. SN-001 is airworthy again.' },
  });
  const { user, location } = openApp('/maintenance');

  expect(await screen.findByText('Reached its service interval at 50 h')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Complete service' }));
  const dialog = screen.getByRole('dialog', { name: 'Complete service for Surveyor 1' });
  await user.type(within(dialog).getByLabelText('Work done'), 'Props replaced');
  await user.clear(within(dialog).getByLabelText('Completed by (optional)'));
  await user.type(within(dialog).getByLabelText('Completed by (optional)'), 'Ravi');

  api.replies['GET /maintenance'] = ({ query }) =>
    listOf(query.status === 'completed' ? [completed] : []);
  await user.click(within(dialog).getByRole('button', { name: 'Complete service' }));

  expect(await screen.findByText('Nothing to service')).toBeInTheDocument();
  expect(screen.getByText(/airworthy again/)).toBeInTheDocument();
  expect(api.sent(COMPLETE)[0].body).toEqual({ notes: 'Props replaced', completedBy: 'Ravi' });

  await user.click(screen.getByRole('button', { name: 'Completed' }));
  expect(await screen.findByText(/^Completed .* by Ravi$/)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Complete service' })).not.toBeInTheDocument();
  expect(location()).toBe('/maintenance?status=completed');
});

test('completing the only service on the last page shows the page before', async () => {
  const api = fakeApi({
    'GET /maintenance': listOf([pending], { page: 2, total: 21, totalPages: 2 }),
    [COMPLETE]: { data: {}, message: 'Service completed.' },
  });
  const { user, location } = openApp('/maintenance?page=2');

  await user.click(await screen.findByRole('button', { name: 'Complete service' }));
  const dialog = screen.getByRole('dialog');
  await user.type(within(dialog).getByLabelText('Work done'), 'Props replaced');
  api.replies['GET /maintenance'] = ({ query }) =>
    query.page === '2'
      ? listOf([], { page: 2, total: 20, totalPages: 1 })
      : listOf([{ ...pending, id: '8'.repeat(24) }], { total: 20 });
  await user.click(within(dialog).getByRole('button', { name: 'Complete service' }));

  await waitFor(() => expect(location()).toBe('/maintenance'));
  expect(await screen.findByRole('button', { name: 'Complete service' })).toBeInTheDocument();
  expect(screen.queryByText(/^Page/)).not.toBeInTheDocument();
});

test('an empty history says so', async () => {
  fakeApi({ 'GET /maintenance': listOf([]) });
  openApp('/maintenance?status=completed');
  expect(await screen.findByText('No completed services yet')).toBeInTheDocument();
});
