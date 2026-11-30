import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach } from 'vitest';
import { describe, expect, it } from 'vitest';
import { MOCK_STANDINGS } from '../data/mockStandings.js';
import { Leaderboard } from './Leaderboard.jsx';

afterEach(cleanup);

describe('Leaderboard', () => {
  it('filters all four demo squads by name', () => {
    render(<Leaderboard standings={MOCK_STANDINGS} />);
    const search = screen.getByPlaceholderText('Tìm đội tuyển…');

    fireEvent.change(search, { target: { value: 'roy' } });

    const table = within(screen.getByRole('region', { name: 'Bảng xếp hạng đội tuyển' }))
      .getByRole('table');
    expect(within(table).getByRole('row', { name: /Roy Esports/ })).toBeTruthy();
    expect(within(table).queryByRole('row', { name: /Cerberus Esports/ })).toBeNull();
  });

  it('sorts by kill points from highest to lowest', () => {
    render(<Leaderboard standings={MOCK_STANDINGS} />);
    fireEvent.change(screen.getByLabelText('Sắp xếp bảng điểm'), { target: { value: 'kills' } });

    const table = within(screen.getByRole('region', { name: 'Bảng xếp hạng đội tuyển' }))
      .getByRole('table');
    const squadRows = table.querySelectorAll('tbody tr');
    expect(squadRows[0].textContent).toContain('The Expendables');
    expect(squadRows[1].textContent).toContain('Cerberus Esports');
  });
});
