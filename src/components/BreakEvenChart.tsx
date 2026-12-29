"use client";

import type { BreakEvenAnalysis } from "@/lib/types";

interface BreakEvenChartProps {
  breakEven: BreakEvenAnalysis;
}

function formatLakhs(inr: number): string {
  if (inr >= 100000) return `₹${(inr / 100000).toFixed(1)}L`;
  if (inr >= 1000) return `₹${Math.round(inr / 1000)}k`;
  return `₹${Math.round(inr)}`;
}

export function BreakEvenChart({ breakEven }: BreakEvenChartProps) {
  const width = 760;
  const height = 248;
  const pad = { top: 26, right: 24, bottom: 36, left: 62 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const points = breakEven.points;
  const maxSpend = Math.max(
    ...points.map((p) => Math.max(p.onPremiseCumulativeInr, p.cloudCumulativeInr)),
    1000
  );

  const xForMonth = (m: number) => pad.left + ((m - 1) / 47) * plotW;
  const yForSpend = (v: number) => pad.top + plotH - (v / maxSpend) * plotH;

  const onPremPath = points
    .map(
      (p, i) =>
        `${i === 0 ? "M" : "L"} ${xForMonth(p.month).toFixed(1)} ${yForSpend(
          p.onPremiseCumulativeInr
        ).toFixed(1)}`
    )
    .join(" ");

  const cloudPath = points
    .map(
      (p, i) =>
        `${i === 0 ? "M" : "L"} ${xForMonth(p.month).toFixed(1)} ${yForSpend(
          p.cloudCumulativeInr
        ).toFixed(1)}`
    )
    .join(" ");

  const cloudArea = `${cloudPath} L ${xForMonth(48).toFixed(1)} ${(
    pad.top + plotH
  ).toFixed(1)} L ${xForMonth(1).toFixed(1)} ${(pad.top + plotH).toFixed(1)} Z`;

  const bePoint = breakEven.breakEvenMonth
    ? points.find((p) => p.month === breakEven.breakEvenMonth) ?? null
    : null;

  return (
    <div>
      <div className="chart-surface">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={`48-month break-even chart comparing on-premise against ${breakEven.cloudMonthlyBaselineName}`}
          style={{ width: "100%", height: "auto", display: "block" }}
        >
          <defs>
            <linearGradient id="cloudAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--brand)" stopOpacity="0.22" />
              <stop offset="100%" stopColor="var(--brand)" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
            const val = maxSpend * frac;
            const y = yForSpend(val);
            return (
              <g key={frac}>
                <line
                  x1={pad.left}
                  y1={y}
                  x2={width - pad.right}
                  y2={y}
                  stroke="currentColor"
                  strokeOpacity={0.14}
                  strokeDasharray="3 3"
                />
                <text
                  x={pad.left - 8}
                  y={y + 4}
                  textAnchor="end"
                  fontSize="11"
                  fill="currentColor"
                  opacity={0.75}
                >
                  {formatLakhs(val)}
                </text>
              </g>
            );
          })}

          {[1, 6, 12, 18, 24, 30, 36, 42, 48].map((m) => (
            <text
              key={m}
              x={xForMonth(m)}
              y={height - 10}
              textAnchor="middle"
              fontSize="11"
              fill="currentColor"
              opacity={0.75}
            >
              M{m}
            </text>
          ))}

          <path d={cloudArea} fill="url(#cloudAreaGrad)" />
          <path d={onPremPath} fill="none" stroke="var(--amber)" strokeWidth={3} />
          <path d={cloudPath} fill="none" stroke="var(--brand)" strokeWidth={3} />

          {bePoint && (
            <g>
              <line
                x1={xForMonth(bePoint.month)}
                y1={pad.top}
                x2={xForMonth(bePoint.month)}
                y2={pad.top + plotH}
                stroke="var(--teal)"
                strokeWidth={1.75}
                strokeDasharray="4 4"
              />
              <circle
                cx={xForMonth(bePoint.month)}
                cy={yForSpend(bePoint.onPremiseCumulativeInr)}
                r={6.5}
                fill="var(--teal)"
                stroke="var(--surface)"
                strokeWidth={2}
              />
              <rect
                x={Math.min(xForMonth(bePoint.month) - 44, width - 120)}
                y={4}
                width={94}
                height={20}
                rx={10}
                fill="var(--teal)"
              />
              <text
                x={Math.min(xForMonth(bePoint.month) + 3, width - 73)}
                y={18}
                textAnchor="middle"
                fontSize="11"
                fontWeight="700"
                fill="#ffffff"
              >
                Break-Even M{bePoint.month}
              </text>
            </g>
          )}
        </svg>

        <div className="chart-legend">
          <span className="legend-item">
            <span className="legend-swatch" style={{ background: "var(--amber)" }} />
            On-Premise Cumulative ({breakEven.onPremServersNeeded} server(s):{" "}
            ₹{breakEven.onPremUpfrontCapexInr.toLocaleString("en-IN")} CapEx +{" "}
            ₹{breakEven.onPremMonthlyUpkeepInr.toLocaleString("en-IN")}/mo + storage/egress)
          </span>
          <span className="legend-item">
            <span className="legend-swatch" style={{ background: "var(--brand)" }} />
            Cheapest Cloud ({breakEven.cloudMonthlyBaselineName} @{" "}
            ₹{breakEven.cloudMonthlyCostInr.toLocaleString("en-IN")}/mo)
          </span>
        </div>
      </div>

      <p className="status-box" style={{ marginBlockStart: "0.75rem", marginBlockEnd: 0 }}>
        {breakEven.breakEvenMonth ? (
          <>
            <strong>Break-Even Point: Month {breakEven.breakEvenMonth}.</strong>{" "}
            Cloud ({breakEven.cloudMonthlyBaselineName}) wins from Month 1 to{" "}
            {breakEven.breakEvenMonth - 1} thanks to zero upfront hardware CapEx.
          </>
        ) : (
          <>
            <strong>Cloud stays cheaper beyond 48 months:</strong>{" "}
            {breakEven.cloudMonthlyBaselineName} (₹
            {breakEven.cloudMonthlyCostInr.toLocaleString("en-IN")}/mo) remains
            less expensive across all 4 years.
          </>
        )}
      </p>
    </div>
  );
}
