import { render } from '@testing-library/react';
import { expect, test } from 'vitest';
import { ServiceGauge } from '../src/components/ServiceGauge.jsx';
import { makeDrone } from './helpers.jsx';

const draw = (changes) => {
  const { container } = render(<ServiceGauge drone={makeDrone(changes)} />);
  return {
    text: container.querySelector('.gauge-text').textContent,
    level: container.querySelector('.gauge').className.trim(),
    used: container.querySelector('.gauge-used').style.width,
  };
};

test.each([
  ['plenty left', { hoursSinceService: 20 }, '30 h left of 50 h', 'gauge-ok', '40%'],
  ['just outside the last tenth', { hoursSinceService: 44 }, '6 h left of 50 h', 'gauge-ok', '88%'],
  ['in the last tenth', { hoursSinceService: 45 }, '5 h left of 50 h', 'gauge-soon', '90%'],
  [
    'exactly due',
    { hoursSinceService: 50, status: 'maintenance_due' },
    'Service due',
    'gauge-over',
    '100%',
  ],
  [
    'overdue',
    { hoursSinceService: 62, status: 'maintenance_due' },
    '12 h overdue',
    'gauge-over',
    '100%',
  ],
  [
    'inactive',
    { hoursSinceService: 45, status: 'inactive' },
    '5 h left of 50 h',
    'gauge-idle',
    '90%',
  ],
  [
    'still grounded after its interval was made longer',
    { hoursSinceService: 50, maintenanceIntervalHours: 100, status: 'maintenance_due' },
    'Service due',
    'gauge-over',
    '50%',
  ],
])('%s', (_name, changes, text, level, used) => {
  expect(draw(changes)).toEqual({ text, level: `gauge ${level}`, used });
});
