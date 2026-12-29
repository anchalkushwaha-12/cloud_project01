"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import type { ElasticitySummary } from "@/lib/types";

interface ElasticityChartProps {
  elasticity: ElasticitySummary;
  scaleUpDelayHours: number;
}

export function ElasticityChart({
  elasticity,
  scaleUpDelayHours,
}: ElasticityChartProps) {
  const [selectedHour, setSelectedHour] = useState<number>(() => {
    return elasticity.slaBreachHours[0]?.hour ?? 12;
  });

  const width = 760;
  const height = 280;
  const pad = { top: 24, right: 20, bottom: 38, left: 48 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const series = elasticity.hourlySeries;
  const maxInstances = Math.max(2, elasticity.peakInstances + 1);
  const maxRps = Math.max(100, elasticity.peakRps);

  const xForHour = (h: number) => pad.left + ((h + 0.5) / 24) * plotW;
  const yForInst = (inst: number) => pad.top + plotH - (inst / maxInstances) * plotH;

  const neededPath = series
    .map((pt, i) => {
      const x = xForHour(pt.hour);
      const y = yForInst(pt.neededInstances);
      if (i === 0) return `M ${x} ${y}`;
      const prevY = yForInst(series[i - 1].neededInstances);
      return `L ${x} ${prevY} L ${x} ${y}`;
    })
    .join(" ");

  const activePath = series
    .map((pt, i) => {
      const x = xForHour(pt.hour);
      const y = yForInst(pt.activeInstances);
      if (i === 0) return `M ${x} ${y}`;
      const prevY = yForInst(series[i - 1].activeInstances);
      return `L ${x} ${prevY} L ${x} ${y}`;
    })
    .join(" ");

  const fixedY = yForInst(elasticity.peakInstances);
  const inspect = series[selectedHour] ?? series[0];

  const yTicks = Array.from(
    { length: Math.min(6, maxInstances + 1) },
    (_, idx) => Math.round((idx * maxInstances) / Math.min(5, maxInstances))
  ).filter((val, idx, arr) => arr.indexOf(val) === idx);

  return (
    <div>
      <div className="chart-surface">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={`24-hour elasticity chart for ${elasticity.instanceLabel}. Peak ${elasticity.peakInstances} instances, ${elasticity.slaBreachCount} SLA breach hours.`}
          style={{ width: "100%", height: "auto", display: "block" }}
        >
          <defs>
            <linearGradient id="rpsBarGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--brand)" stopOpacity="0.34" />
              <stop offset="100%" stopColor="var(--brand)" stopOpacity="0.06" />
            </linearGradient>
          </defs>

          {yTicks.map((tick) => {
            const y = yForInst(tick);
            return (
              <g key={tick}>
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
                  opacity={0.72}
                >
                  {tick}
                </text>
              </g>
            );
          })}

          <text
            x={14}
            y={pad.top + plotH / 2}
            textAnchor="middle"
            fontSize="11"
            fill="currentColor"
            opacity={0.75}
            transform={`rotate(-90, 14, ${pad.top + plotH / 2})`}
          >
            Instances
          </text>

          {series.map((pt) => {
            const barW = plotW / 24 - 4;
            const barH = (pt.rps / maxRps) * (plotH * 0.85);
            const x = pad.left + (pt.hour / 24) * plotW + 2;
            const y = pad.top + plotH - barH;
            const isSelected = pt.hour === selectedHour;
            return (
              <g key={pt.hour}>
                {pt.slaBreach && (
                  <rect
                    x={x - 1}
                    y={pad.top}
                    width={barW + 2}
                    height={plotH}
                    fill="var(--danger)"
                    fillOpacity={0.14}
                    rx={4}
                  />
                )}
                <rect
                  x={x}
                  y={y}
                  width={barW}
                  height={barH}
                  fill={isSelected ? "var(--brand)" : "url(#rpsBarGrad)"}
                  fillOpacity={isSelected ? 0.45 : 1}
                  rx={4}
                  style={{ cursor: "pointer" }}
                  onClick={() => setSelectedHour(pt.hour)}
                >
                  <title>
                    {`Hour ${String(pt.hour).padStart(2, "0")}:00 — ${pt.rps} req/s | Needed: ${pt.neededInstances} | Active: ${pt.activeInstances}`}
                  </title>
                </rect>
                {pt.hour % 3 === 0 && (
                  <text
                    x={xForHour(pt.hour)}
                    y={height - 12}
                    textAnchor="middle"
                    fontSize="11"
                    fill="currentColor"
                    opacity={0.75}
                  >
                    {String(pt.hour).padStart(2, "0")}h
                  </text>
                )}
              </g>
            );
          })}

          {/* Fixed Peak Line */}
          <line
            x1={pad.left}
            y1={fixedY}
            x2={width - pad.right}
            y2={fixedY}
            stroke="var(--amber)"
            strokeWidth={2.5}
            strokeDasharray="7 5"
          />

          {/* Elastic Needed Line */}
          <path
            d={neededPath}
            fill="none"
            stroke="var(--brand)"
            strokeWidth={3}
            strokeLinejoin="round"
          />

          {/* Active Ready Instances Line */}
          <path
            d={activePath}
            fill="none"
            stroke="var(--teal)"
            strokeWidth={2.25}
            strokeDasharray="4 4"
            strokeLinejoin="round"
          />

          {series.map((pt) => {
            const x = xForHour(pt.hour);
            const yNeeded = yForInst(pt.neededInstances);
            const yActive = yForInst(pt.activeInstances);
            return (
              <g
                key={`pts-${pt.hour}`}
                style={{ cursor: "pointer" }}
                onClick={() => setSelectedHour(pt.hour)}
              >
                <circle
                  cx={x}
                  cy={yNeeded}
                  r={pt.hour === selectedHour ? 5.5 : 3.2}
                  fill="var(--brand)"
                />
                {pt.slaBreach && (
                  <polygon
                    points={`${x},${yActive - 6.5} ${x + 6.5},${yActive} ${x},${yActive + 6.5} ${x - 6.5},${yActive}`}
                    fill="var(--danger)"
                    stroke="var(--surface)"
                    strokeWidth={1.5}
                  />
                )}
              </g>
            );
          })}
        </svg>

        <div className="chart-legend">
          <span className="legend-item">
            <span className="legend-swatch" style={{ background: "var(--brand)" }} />
            Elastic Needed Instances
          </span>
          <span className="legend-item">
            <span
              className="legend-swatch"
              style={{
                background: "transparent",
                borderBlockStart: "3px dashed var(--teal)",
              }}
            />
            Active Ready ({scaleUpDelayHours}h scale-up lag)
          </span>
          <span className="legend-item">
            <span
              className="legend-swatch"
              style={{
                background: "transparent",
                borderBlockStart: "3px dashed var(--amber)",
              }}
            />
            Fixed Peak ({elasticity.peakInstances} instances)
          </span>
          <span className="legend-item" style={{ color: "var(--danger)" }}>
            ◆ SLA Breach Hour
          </span>
        </div>
      </div>

      {/* Hour Inspector Strip */}
      <div
        className="status-box"
        style={{
          marginBlockStart: "0.75rem",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "0.55rem",
        }}
      >
        <div className="tabular-nums">
          <strong>Hour {String(inspect.hour).padStart(2, "0")}:00</strong> · Load:{" "}
          <strong>{inspect.rps} req/s</strong> · Needed:{" "}
          <strong>{inspect.neededInstances}</strong> · Active:{" "}
          <strong>{inspect.activeInstances}</strong> · Fixed:{" "}
          <strong>{inspect.fixedPeakInstances}</strong>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "0.45rem", flexWrap: "wrap" }}>
          {elasticity.slaBreachHours.length > 0 && (
            <button
              type="button"
              className="chip-btn"
              onClick={() => {
                const breaches = elasticity.slaBreachHours;
                const curIdx = breaches.findIndex((b) => b.hour === selectedHour);
                const next = breaches[(curIdx + 1) % breaches.length];
                if (next) setSelectedHour(next.hour);
              }}
            >
              Jump to SLA Breach
            </button>
          )}
          <label htmlFor="inspect-hour-select" className="field-hint">
            Hour:
          </label>
          <select
            id="inspect-hour-select"
            value={selectedHour}
            onChange={(e) => setSelectedHour(Number(e.target.value))}
            style={{ minBlockSize: "36px", inlineSize: "auto", padding: "0.2rem 0.6rem" }}
          >
            {series.map((s) => (
              <option key={s.hour} value={s.hour}>
                {String(s.hour).padStart(2, "0")}:00 ({s.rps} req/s)
                {s.slaBreach ? " ⚠ SLA Breach" : ""}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div style={{ marginBlockStart: "0.9rem" }}>
        {elasticity.slaBreachHours.length === 0 ? (
          <div
            className="status-box is-success"
            style={{ display: "flex", gap: "0.55rem", alignItems: "center" }}
          >
            <CheckCircle2 size={18} aria-hidden="true" />
            <span>
              <strong>Zero SLA breaches:</strong> capacity always stays ahead of
              demand despite the {scaleUpDelayHours}-hour scale-up delay.
            </span>
          </div>
        ) : (
          <div className="status-box is-danger">
            <div
              style={{
                display: "flex",
                gap: "0.5rem",
                alignItems: "center",
                marginBlockEnd: "0.45rem",
              }}
            >
              <AlertTriangle size={18} aria-hidden="true" />
              <strong>
                {elasticity.slaBreachCount} SLA Breach Hour(s) Caused by{" "}
                {scaleUpDelayHours}h Scale-Up Delay
              </strong>
            </div>
            <ul style={{ margin: 0, paddingInlineStart: "1.25rem", fontSize: "0.86rem" }}>
              {elasticity.slaBreachHours.map((b) => (
                <li key={b.hour} className="tabular-nums">
                  <strong>{String(b.hour).padStart(2, "0")}:00</strong>: {b.reason}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
