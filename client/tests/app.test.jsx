import { act, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { ErrorBoundary } from '../src/components/ErrorBoundary.jsx';
import { NotifyProvider } from '../src/context/NotifyProvider.jsx';
import { useNotify } from '../src/hooks/useNotify.js';
import { fakeApi, heldReply, listOf, openApp } from './helpers.jsx';

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

test('an unknown address offers a way back', async () => {
  fakeApi();
  openApp('/nowhere');
  expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
});

test('a new page opens at its top, with the keyboard there too', async () => {
  fakeApi({ 'GET /maintenance': listOf([]), 'GET /drones': listOf([]) });
  const { user } = openApp('/maintenance');
  await screen.findByText('Nothing to service');
  expect(window.scrollTo).not.toHaveBeenCalled();

  await user.click(screen.getByRole('link', { name: 'Fleet' }));
  await screen.findByText('No drones yet');
  expect(window.scrollTo).toHaveBeenCalledExactlyOnceWith(0, 0);
  expect(screen.getByRole('main')).toHaveFocus();

  // Filtering stays on the page, so it must not take the keyboard away.
  const status = screen.getByLabelText('Status');
  await user.selectOptions(status, 'Inactive');
  await screen.findByText('No drones match');
  expect(status).toHaveFocus();
  expect(window.scrollTo).toHaveBeenCalledTimes(1);
});

test('a page gives up on a server that never answers, and can try again', async () => {
  const outOfTime = new AbortController();
  vi.spyOn(AbortSignal, 'timeout').mockReturnValue(outOfTime.signal);
  const api = fakeApi({ 'GET /maintenance': heldReply().reply });
  const { user } = openApp('/maintenance');
  await waitFor(() => expect(api.sent('GET /maintenance')).toHaveLength(1));

  outOfTime.abort(new DOMException('Timed out', 'TimeoutError'));
  expect(await screen.findByRole('alert')).toHaveTextContent("Can't reach the server");

  AbortSignal.timeout.mockRestore();
  api.replies['GET /maintenance'] = listOf([]);
  await user.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByText('Nothing to service')).toBeInTheDocument();
});

test('a bug while drawing a page leaves a message, not a blank screen', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const Broken = () => {
    throw new Error('bug');
  };
  render(
    <ErrorBoundary>
      <Broken />
    </ErrorBoundary>,
  );
  expect(screen.getByRole('alert')).toHaveTextContent('This page stopped working');
});

test('confirmations fade, while problems stay until dismissed', () => {
  vi.useFakeTimers();
  let notify;
  const Page = () => {
    notify = useNotify();
    return null;
  };
  render(
    <NotifyProvider>
      <Page />
    </NotifyProvider>,
  );
  const waitAMinute = () => act(() => vi.advanceTimersByTime(60_000));

  act(() => notify('Saved'));
  expect(screen.getByText('Saved')).toBeInTheDocument();
  waitAMinute();
  expect(screen.queryByText('Saved')).not.toBeInTheDocument();

  act(() => notify('Not saved', 'error'));
  waitAMinute();
  expect(screen.getByText('Not saved')).toBeInTheDocument();
  act(() => screen.getByRole('button', { name: 'Dismiss' }).click());
  expect(screen.queryByText('Not saved')).not.toBeInTheDocument();
});
