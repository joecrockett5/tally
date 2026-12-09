import { useState } from 'react';
import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { History } from '../api/types';
import { formatDayLabel } from '../lib/dates';
import { useCssVars } from '../lib/useCssVar';

const VARS = ['--series-1', '--muted', '--border'] as const;
const weightFormat = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 2 });

export function WeightHistory({ history, period }: { history: History; period: 'week' | 'month' }) {
  const colors = useCssVars(VARS);
  const [showBars, setShowBars] = useState(false);
  const { averageKg, previousWeekChangeKg, periodChangeKg } = history.weight;
  const change = period === 'week' ? previousWeekChangeKg : periodChangeKg;
  const stableThresholdKg = period === 'week' ? 0.5 : 0.9;
  const comparison = period === 'week' ? 'Compared with the previous week' : 'From the first to the last weigh-in';
  const trend = change === null ? null : change > stableThresholdKg ? 'Up' : change < -stableThresholdKg ? 'Down' : 'Stable';
  const weighIns = history.days.flatMap(({ date, weightKg }) => weightKg === null ? [] : [{ date, weightKg }]);

  return (
    <section className="card stack" aria-label="Weight history">
      <h2>Weight</h2>
      {averageKg === null ? <p className="muted">No weight logged this {period}.</p> : (
        <>
          <div className="row-between">
            <div>
              <strong className="stat-value num">{weightFormat.format(averageKg)} kg</strong>
              <div className="small muted">{period === 'week' ? 'Weekly average' : 'Monthly average'} · {weighIns.length} {weighIns.length === 1 ? 'weigh-in' : 'weigh-ins'}</div>
            </div>
            {trend && <span className="badge">{trend === 'Up' ? '↑' : trend === 'Down' ? '↓' : '→'} {trend}</span>}
          </div>
          <p className="hint">
            {change === null
              ? period === 'week' ? 'Log weight in the previous week to compare.' : 'Log weight on two days to see a trend.'
              : `${comparison} · ${change > 0 ? '+' : ''}${weightFormat.format(change)} kg`}
          </p>
          <div className="chips" role="group" aria-label="Weight chart style">
            <button type="button" className="chip" aria-pressed={!showBars} onClick={() => setShowBars(false)}>Line</button>
            <button type="button" className="chip" aria-pressed={showBars} onClick={() => setShowBars(true)}>Bars</button>
          </div>
          <div className="chart" role="img" aria-label={`Daily weight ${showBars ? 'bar' : 'line'} chart in kilograms`}>
            <ResponsiveContainer width="100%" height={240}>
              <ComposedChart data={history.days} margin={{ top: 12, right: 12, bottom: 0, left: 0 }}>
                <CartesianGrid vertical={false} stroke={colors['--border']} strokeDasharray="2 4" />
                <XAxis
                  dataKey="date"
                  tickFormatter={(date: string) => period === 'week' ? formatDayLabel(date).slice(0, 3) : String(Number(date.slice(8)))}
                  interval={period === 'week' ? 0 : 'preserveStartEnd'}
                  minTickGap={14}
                  tickLine={false}
                  tick={{ fill: colors['--muted'], fontSize: 11 }}
                />
                <YAxis
                  domain={showBars ? [0, 'auto'] : ['dataMin - 0.5', 'dataMax + 0.5']}
                  tickFormatter={(value: number) => `${weightFormat.format(value)} kg`}
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: colors['--muted'], fontSize: 11 }}
                  width={60}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    const day = active ? payload?.[0]?.payload : undefined;
                    if (day?.weightKg == null) return null;
                    return (
                      <div className="chart-tooltip">
                        <strong>{formatDayLabel(day.date)}</strong>
                        <div>{weightFormat.format(day.weightKg)} kg</div>
                      </div>
                    );
                  }}
                />
                {showBars ? (
                  <Bar dataKey="weightKg" fill={colors['--series-1']} radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
                ) : <Line
                  dataKey="weightKg"
                  connectNulls
                  stroke={colors['--series-1']}
                  strokeWidth={2}
                  dot={{ r: 3, fill: colors['--series-1'] }}
                  isAnimationActive={false}
                />}
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <details>
            <summary>Daily weights</summary>
            <table className="nutrition-table">
              <thead><tr><th scope="col">Day</th><th scope="col" className="num">Weight</th></tr></thead>
              <tbody>
                {weighIns.map((day) => (
                  <tr key={day.date}>
                    <th scope="row">{formatDayLabel(day.date)}</th>
                    <td className="num">{weightFormat.format(day.weightKg)} kg</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </>
      )}
    </section>
  );
}
