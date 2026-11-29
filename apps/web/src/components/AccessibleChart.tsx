'use client';

import React, { useState } from 'react';
import { BarChart3, Table as TableIcon } from 'lucide-react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export interface ChartSeriesSpec {
  key: string;
  label: string;
  color: string;
  strokeDasharray?: string;
}

export interface AccessibleChartProps {
  title: string;
  summary: string;
  data: Array<Record<string, string | number>>;
  series: ChartSeriesSpec[];
  whoReferenceLine?: number;
}

export function AccessibleChart({
  title,
  summary,
  data,
  series,
  whoReferenceLine = 15,
}: AccessibleChartProps) {
  const [showTable, setShowTable] = useState(false);

  return (
    <section className="rounded-2xl border border-border bg-surface p-4 sm:p-5" aria-label={title}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-ink">{title}</h3>
          <p className="text-xs text-muted">{summary}</p>
        </div>
        <button
          type="button"
          onClick={() => setShowTable((v) => !v)}
          className="tap-target inline-flex items-center gap-1.5 rounded-lg border border-border bg-canvas px-3 py-2 text-xs font-semibold text-ink hover:bg-[#EFECE3]"
        >
          {showTable ? (
            <>
              <BarChart3 className="h-4 w-4" aria-hidden="true" />
              <span>Show Chart</span>
            </>
          ) : (
            <>
              <TableIcon className="h-4 w-4" aria-hidden="true" />
              <span>Show Data Table</span>
            </>
          )}
        </button>
      </div>

      {!showTable ? (
        <div className="h-64 w-full" role="img" aria-label={`${title}. ${summary}`}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E5E2DA" />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#4B5B67' }} />
              <YAxis tick={{ fontSize: 11, fill: '#4B5B67' }} unit=" µg" width={54} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              {whoReferenceLine > 0 && (
                <ReferenceLine
                  y={whoReferenceLine}
                  stroke="#0F6B5E"
                  strokeDasharray="4 4"
                  label={{
                    value: `WHO ${whoReferenceLine}`,
                    position: 'insideTopRight',
                    fontSize: 11,
                  }}
                />
              )}
              {series.map((s) => (
                <Line
                  key={s.key}
                  type="monotone"
                  dataKey={s.key}
                  name={s.label}
                  stroke={s.color}
                  strokeWidth={2.5}
                  strokeDasharray={s.strokeDasharray}
                  dot={false}
                  isAnimationActive={false}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="max-h-72 overflow-auto rounded-lg border border-border">
          <table className="w-full border-collapse text-left text-xs">
            <caption className="sr-only">{title}</caption>
            <thead className="sticky top-0 bg-[#F2EFE8] text-ink">
              <tr>
                <th scope="col" className="border-b border-border px-3 py-2 font-semibold">
                  Hour
                </th>
                {series.map((s) => (
                  <th
                    key={s.key}
                    scope="col"
                    className="border-b border-border px-3 py-2 font-semibold"
                  >
                    {s.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.map((row, idx) => (
                <tr key={idx} className="even:bg-canvas/60">
                  <th
                    scope="row"
                    className="border-b border-border/60 px-3 py-1.5 font-medium text-ink"
                  >
                    {row.label}
                  </th>
                  {series.map((s) => (
                    <td key={s.key} className="border-b border-border/60 px-3 py-1.5 text-ink">
                      {row[s.key]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
