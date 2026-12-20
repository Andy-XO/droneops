import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

afterEach(() => {
  cleanup();
  window.scrollTo.mockClear();
});

// jsdom has no layout, so nothing to scroll. Tests can watch this instead.
window.scrollTo = vi.fn();

// jsdom has no modal dialogs. Escape is the browser's own behaviour, so it is
// checked by hand in a browser instead.
HTMLDialogElement.prototype.showModal = function showModal() {
  this.open = true;
};
HTMLDialogElement.prototype.close = function close() {
  this.open = false;
};
