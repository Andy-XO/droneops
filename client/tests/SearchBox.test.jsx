import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { SearchBox } from '../src/components/SearchBox.jsx';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

test('searches once, after typing has paused', () => {
  const onSearch = vi.fn();
  render(<SearchBox label="Search" value="" onSearch={onSearch} />);
  const type = (value) => fireEvent.change(screen.getByLabelText('Search'), { target: { value } });
  const wait = (ms) => act(() => vi.advanceTimersByTime(ms));

  type('s');
  wait(200);
  type('sc');
  wait(200);
  type('scout');
  wait(299);
  expect(onSearch).not.toHaveBeenCalled();

  wait(1);
  wait(1000);
  expect(onSearch).toHaveBeenCalledExactlyOnceWith('scout');
});

test('keeps what is typed while the previous search is taking effect', () => {
  const onSearch = vi.fn();
  const draw = (value) => <SearchBox label="Search" value={value} onSearch={onSearch} />;
  const { rerender } = render(draw(''));
  const box = screen.getByLabelText('Search');
  const type = (value) => fireEvent.change(box, { target: { value } });

  type('ab');
  act(() => vi.advanceTimersByTime(300));
  type('abc');
  rerender(draw('ab'));
  expect(box).toHaveValue('abc');

  act(() => vi.advanceTimersByTime(300));
  expect(onSearch).toHaveBeenLastCalledWith('abc');
  rerender(draw('abc'));
  expect(box).toHaveValue('abc');

  // Changes from elsewhere still win, including back to an earlier search.
  rerender(draw(''));
  expect(box).toHaveValue('');
  rerender(draw('abc'));
  expect(box).toHaveValue('abc');
});

test('clearing the filters also cancels a search that has not started', () => {
  const onSearch = vi.fn();
  const draw = (value) => <SearchBox label="Search" value={value} onSearch={onSearch} />;
  const { rerender } = render(draw('old'));

  fireEvent.change(screen.getByLabelText('Search'), { target: { value: 'older' } });
  rerender(draw(''));
  act(() => vi.advanceTimersByTime(1000));

  expect(screen.getByLabelText('Search')).toHaveValue('');
  expect(onSearch).not.toHaveBeenCalled();
});
