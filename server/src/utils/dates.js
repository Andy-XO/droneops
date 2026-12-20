// A client clock running slightly fast must not make "now" look like the future.
const CLOCK_SKEW_MS = 5 * 60 * 1000;

// No drone flew before this, so an earlier date is a typing mistake, such as the
// year 26. It matters because flights cannot be corrected after they are saved.
export const EARLIEST_FLIGHT = new Date('2000-01-01T00:00:00Z');

export const isNotFuture = (date) => date.getTime() <= Date.now() + CLOCK_SKEW_MS;
