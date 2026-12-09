import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { History } from '../api/types';
import { nutrients } from '../test/fixtures';
import { mockFetch } from '../test/mockFetch';
import { renderWithProfile, testProfile } from '../test/renderWithProfile';
import { HistoryPage, periodRange } from './HistoryPage';

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
});
afterEach(() => vi.unstubAllGlobals());

describe('periodRange', () => {
  it('uses Monday-start weeks and calendar months', () => {
    expect(periodRange('week', '2026-10-18')).toEqual({ from: '2026-10-12', to: '2026-10-18' });
    expect(periodRange('month', '2026-02-10')).toEqual({ from: '2026-02-01', to: '2026-02-28' });
  });
});

describe('HistoryPage', () => {
  it('shows averages over logged days and days on target', async () => {
    const days = Array.from({ length: 7 }, (_, i) => ({
      date: `2026-10-${String(12 + i).padStart(2, '0')}`,
      entryCount: i < 2 ? 3 : 0,
      weightKg: null,
      totals: nutrients({ energyKcal: i === 0 ? 2000 : i === 1 ? 1000 : null }),
      incomplete: [],
      onTarget: i === 0 ? true : i === 1 ? false : null,
    }));
    const history: History = {
      from: '2026-10-12',
      to: '2026-10-18',
      days,
      loggedDays: 2,
      weight: { averageKg: null, previousWeekChangeKg: null, periodChangeKg: null },
      averages: nutrients({ energyKcal: 1500, protein: 60 }),
      macros: { proteinKcal: 240, carbohydrateKcal: 800, fatKcal: 460, proteinPct: 16, carbohydratePct: 53.3, fatPct: 30.7 },
      daysOnTarget: 1,
      goals: { energyKcal: 2000, fat: 70, saturates: 20, carbohydrate: 260, sugars: 90, fibre: 30, protein: 50, salt: 6 },
    };
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-10-18T12:00:00Z') });
    mockFetch([
      { path: '/api/profiles/p1', body: testProfile },
      { path: '/api/config', body: { version: '1', timeZone: 'Europe/London', today: '2026-10-18', onlineEnabled: true } },
      { path: /\/api\/history\?from=2026-10-12&to=2026-10-18/, body: history },
    ]);
    renderWithProfile('/history', <Route path="/history" element={<HistoryPage />} />);

    const summary = await screen.findByRole('region', { name: 'Summary' });
    expect(within(summary).getByText('1,500')).toBeInTheDocument();
    expect(within(summary).getByText('1/2')).toBeInTheDocument();
    expect(screen.getByText(/Only days with at least one entry count towards averages \(2 of 7 days\)/)).toBeInTheDocument();
    expect(screen.getByText('53%')).toBeInTheDocument();
    expect(screen.getAllByText('not logged')).toHaveLength(5);
    vi.useRealTimers();
  });

  it.each([
    { weeklyChange: -0.5, monthlyChange: 0.9, weeklyBadge: '→ Stable', monthlyBadge: '→ Stable' },
    { weeklyChange: -0.51, monthlyChange: 0.91, weeklyBadge: '↓ Down', monthlyBadge: '↑ Up' },
  ])('shows weight trends for weekly change $weeklyChange and monthly change $monthlyChange', async ({
    weeklyChange, monthlyChange, weeklyBadge, monthlyBadge,
  }) => {
    const history = {
      from: '2026-10-12',
      to: '2026-10-18',
      days: [
        { date: '2026-10-12', weightKg: 72.4, entryCount: 0, totals: nutrients(), incomplete: [], onTarget: null },
        { date: '2026-10-13', weightKg: 72.5, entryCount: 0, totals: nutrients(), incomplete: [], onTarget: null },
      ],
      loggedDays: 0,
      weight: { averageKg: 72.45, previousWeekChangeKg: weeklyChange, periodChangeKg: monthlyChange },
    };
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-10-18T12:00:00Z') });
    mockFetch([
      { path: '/api/profiles/p1', body: testProfile },
      { path: '/api/config', body: { version: '1', timeZone: 'Europe/London', today: '2026-10-18', onlineEnabled: true } },
      { path: /from=2026-10-12&to=2026-10-18/, body: history },
      { path: /from=2026-10-01&to=2026-10-31/, body: { ...history, from: '2026-10-01', to: '2026-10-31' } },
    ]);
    renderWithProfile('/history', <Route path="/history" element={<HistoryPage />} />);

    const weight = within(await screen.findByRole('region', { name: 'Weight history' }));
    expect(weight.getByText('72.45 kg')).toBeInTheDocument();
    expect(weight.getByText(weeklyBadge)).toBeInTheDocument();
    expect(weight.getByText(/Compared with the previous week/)).toBeInTheDocument();
    expect(weight.getByRole('img', { name: /line chart/ })).toBeInTheDocument();
    await userEvent.click(weight.getByRole('button', { name: 'Bars' }));
    expect(weight.getByRole('img', { name: /bar chart/ })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('tab', { name: 'Month' }));
    const monthly = within(await screen.findByRole('region', { name: 'Weight history' }));
    expect(monthly.getByText(monthlyBadge)).toBeInTheDocument();
    expect(monthly.getByText(/From the first to the last weigh-in/)).toBeInTheDocument();
    vi.useRealTimers();
  });

  it('downloads the CSV export with the profile header', async () => {
    const fetch = mockFetch([
      { path: '/api/profiles/p1', body: testProfile },
      { path: /\/api\/history/, body: { from: 'x', to: 'x', days: [], loggedDays: 0, averages: nutrients(), macros: null, daysOnTarget: null, goals: {} } },
      { path: /\/api\/export\/diary\.csv/, body: 'date,meal' },
    ]);
    URL.createObjectURL = vi.fn(() => 'blob:x');
    URL.revokeObjectURL = vi.fn();
    renderWithProfile('/history', <Route path="/history" element={<HistoryPage />} />);

    await userEvent.click(await screen.findByRole('button', { name: 'Download CSV' }));
    const call = fetch.mock.calls.find(([url]) => String(url).startsWith('/api/export/diary.csv'))!;
    expect((call[1]!.headers as Record<string, string>)['X-Profile-Id']).toBe('p1');
    expect(URL.createObjectURL).toHaveBeenCalled();
  });
});
