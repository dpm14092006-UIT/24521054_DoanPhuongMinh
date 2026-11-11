import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createMockKillEvents } from '../data/mockKillEvents.js';
import { VirtualKillFeed } from './VirtualKillFeed.jsx';

describe('VirtualKillFeed', () => {
  it('keeps the rendered row count bounded for 10,000 events', () => {
    render(<VirtualKillFeed events={createMockKillEvents(10_000, 1_800_000_000_000)} />);

    expect(screen.getByText('10.000 sự kiện')).toBeTruthy();
    expect(document.querySelectorAll('[data-virtual-row]').length).toBeLessThan(30);
  });
});
