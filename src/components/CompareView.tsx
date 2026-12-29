"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowLeftRight,
  ArrowUpRight,
  GitCompare,
  Layers,
  ShieldCheck,
  TrendingDown,
} from "lucide-react";
import type { SavedScenario } from "@/lib/types";

interface CompareViewProps {
  scenarios: SavedScenario[];
  initialAId?: string;
  initialBId?: string;
}

function formatInr(n: number): string {
  return `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

export function CompareView({
  scenarios,
  initialAId,
  initialBId,
}: CompareViewProps) {
  const [idA, setIdA] = useState<string>(
    initialAId && scenarios.some((s) => s.id === initialAId)
      ? initialAId
      : scenarios[0]?.id ?? ""
  );
  const [idB, setIdB] = useState<string>(
    initialBId && scenarios.some((s) => s.id === initialBId)
      ? initialBId
      : scenarios[1]?.id ?? scenarios[0]?.id ?? ""
  );

  if (scenarios.length === 0) {
    return (
      <div className="card">
        <h2>No Saved Scenarios Found</h2>
        <p>Save at least one workload scenario on the Advisor page first.</p>
        <Link href="/" className="btn btn-primary">
          Go to Advisor
        </Link>
      </div>
    );
  }

  const scenA = scenarios.find((s) => s.id === idA) ?? scenarios[0];
  const scenB = scenarios.find((s) => s.id === idB) ?? scenarios[0];

  function swapScenarios() {
    setIdA(scenB.id);
    setIdB(scenA.id);
  }

  const rowsA = scenA.estimate.monthlyCosts;
  const rowsB = scenB.estimate.monthlyCosts;
  const bestA = Math.min(...rowsA.filter((r) => r.category !== "Mixed").map((r) => r.totalInr));
  const bestB = Math.min(...rowsB.filter((r) => r.category !== "Mixed").map((r) => r.totalInr));

  const maxCost = Math.max(
    ...rowsA.map((r) => r.totalInr),
    ...rowsB.map((r) => r.totalInr),
    1
  );

  // Overlaid 24-hour Traffic Curve SVG geometry
  const cWidth = 760;
  const cHeight = 220;
  const pad = { top: 20, right: 20, bottom: 34, left: 52 };
  const plotW = cWidth - pad.left - pad.right;
  const plotH = cHeight - pad.top - pad.bottom;
  const maxRps = Math.max(
    ...scenA.input.trafficCurve,
    ...scenB.input.trafficCurve,
    100
  );
  const xH = (h: number) => pad.left + (h / 23) * plotW;
  const yR = (r: number) => pad.top + plotH - (r / maxRps) * plotH;

  const pathA = scenA.input.trafficCurve
    .map((r, i) => `${i === 0 ? "M" : "L"} ${xH(i).toFixed(1)} ${yR(r).toFixed(1)}`)
    .join(" ");
  const pathB = scenB.input.trafficCurve
    .map((r, i) => `${i === 0 ? "M" : "L"} ${xH(i).toFixed(1)} ${yR(r).toFixed(1)}`)
    .join(" ");

  return (
    <div>
      {/* 1. Selector Toolbar */}
      <section className="card" aria-labelledby="compare-selector-heading">
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "0.75rem",
            flexWrap: "wrap",
            marginBlockEnd: "0.85rem",
          }}
        >
          <div>
            <h2 id="compare-selector-heading" className="card-title">
              <GitCompare size={18} aria-hidden="true" />
              Select Two Saved Scenarios
            </h2>
            <p className="card-subtitle" style={{ marginBlockEnd: 0 }}>
              Every scenario saved to PostgreSQL can be loaded and diffed side
              by side.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={swapScenarios}
          >
            <ArrowLeftRight size={16} aria-hidden="true" />
            <span>Swap A ↔ B</span>
          </button>
        </div>

        <div className="field-row-2">
          <div className="field-group">
            <label htmlFor="select-scenario-a" className="field-label">
              Scenario A (Blue Baseline)
            </label>
            <select
              id="select-scenario-a"
              value={scenA.id}
              onChange={(e) => setIdA(e.target.value)}
            >
              {scenarios.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.input.name} ({s.input.users.toLocaleString("en-IN")} users · #{s.id})
                </option>
              ))}
            </select>
          </div>

          <div className="field-group">
            <label htmlFor="select-scenario-b" className="field-label">
              Scenario B (Teal Comparison)
            </label>
            <select
              id="select-scenario-b"
              value={scenB.id}
              onChange={(e) => setIdB(e.target.value)}
            >
              {scenarios.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.input.name} ({s.input.users.toLocaleString("en-IN")} users · #{s.id})
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* 2. Dual Scenario Spotlight Cards */}
      <section className="compare-cards-grid" aria-label="Selected Scenario Summaries">
        {[
          { key: "A", cls: "is-a", badge: "badge-brand", scen: scenA, best: bestA },
          { key: "B", cls: "is-b", badge: "badge-teal", scen: scenB, best: bestB },
        ].map(({ key, cls, badge, scen, best }) => (
          <div key={key} className={`scenario-compare-card ${cls}`}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
              <span className={`badge ${badge}`}>Scenario {key} · #{scen.id}</span>
              <Link href={`/scenario/${scen.id}`} className="btn btn-secondary" style={{ minBlockSize: "34px", padding: "0.25rem 0.65rem", fontSize: "0.8rem" }}>
                <span>Open Report</span>
                <ArrowUpRight size={14} aria-hidden="true" />
              </Link>
            </div>
            <h3 style={{ margin: "0.6rem 0 0.25rem", fontSize: "1.18rem", fontWeight: 800 }}>
              {scen.input.name}
            </h3>
            <p className="field-hint" style={{ margin: "0 0 0.8rem" }}>
              Recommended: <strong>{scen.estimate.recommendation.serviceModel}</strong> on{" "}
              <strong>{scen.estimate.recommendation.deploymentModel} Cloud</strong>
            </p>
            <div className="param-chips tabular-nums">
              <span className="param-chip">{scen.input.users.toLocaleString("en-IN")} users</span>
              <span className="param-chip">{scen.estimate.elasticity.peakRps} req/s peak</span>
              <span className="param-chip">Best: {formatInr(best)}/mo</span>
              <span className="param-chip">{scen.estimate.elasticity.slaBreachCount} SLA breach(es)</span>
            </div>
          </div>
        ))}
      </section>

      {/* 3. Winner Verdict Strip */}
      <section className="verdict-grid" aria-label="Comparison Verdicts">
        <div className="verdict-card">
          <div className="kpi-label">
            <span>Lower Best Cloud Spend</span>
            <TrendingDown size={14} aria-hidden="true" />
          </div>
          <div className="kpi-value" style={{ fontSize: "1.12rem" }}>
            {bestA === bestB ? "Tie" : bestA < bestB ? scenA.input.name : scenB.input.name}
          </div>
          <div className="kpi-note tabular-nums">
            Diff: {formatInr(Math.abs(bestB - bestA))}/mo
          </div>
        </div>

        <div className="verdict-card">
          <div className="kpi-label">
            <span>Lower Peak Waste</span>
            <Activity size={14} aria-hidden="true" />
          </div>
          <div className="kpi-value" style={{ fontSize: "1.12rem" }}>
            {scenA.estimate.elasticity.overProvisioningWastePct <=
            scenB.estimate.elasticity.overProvisioningWastePct
              ? scenA.input.name
              : scenB.input.name}
          </div>
          <div className="kpi-note tabular-nums">
            {scenA.estimate.elasticity.overProvisioningWastePct}% vs{" "}
            {scenB.estimate.elasticity.overProvisioningWastePct}%
          </div>
        </div>

        <div className="verdict-card">
          <div className="kpi-label">
            <span>Higher SLA Resilience</span>
            <ShieldCheck size={14} aria-hidden="true" />
          </div>
          <div className="kpi-value" style={{ fontSize: "1.12rem" }}>
            {scenA.estimate.elasticity.slaBreachCount ===
            scenB.estimate.elasticity.slaBreachCount
              ? "Tied"
              : scenA.estimate.elasticity.slaBreachCount <
                scenB.estimate.elasticity.slaBreachCount
              ? scenA.input.name
              : scenB.input.name}
          </div>
          <div className="kpi-note tabular-nums">
            {scenA.estimate.elasticity.slaBreachCount} vs{" "}
            {scenB.estimate.elasticity.slaBreachCount} breach hr(s)
          </div>
        </div>

        <div className="verdict-card">
          <div className="kpi-label">
            <span>Optimal Mixed Plan</span>
            <Layers size={14} aria-hidden="true" />
          </div>
          <div className="kpi-value" style={{ fontSize: "1.12rem" }}>
            {scenA.estimate.mixedPlan.totalMonthlyInr <=
            scenB.estimate.mixedPlan.totalMonthlyInr
              ? scenA.input.name
              : scenB.input.name}
          </div>
          <div className="kpi-note tabular-nums">
            {formatInr(scenA.estimate.mixedPlan.totalMonthlyInr)} vs{" "}
            {formatInr(scenB.estimate.mixedPlan.totalMonthlyInr)}
          </div>
        </div>
      </section>

      {/* 4. Overlaid 24-Hour Traffic Curves Chart */}
      <section className="card" aria-labelledby="traffic-overlay-heading">
        <h3 id="traffic-overlay-heading" className="card-title">
          24-Hour Traffic Curve Overlay (req/s)
        </h3>
        <p className="card-subtitle">
          Visualizes why peakiness, rush-hour ramps, and off-peak drops change
          elastic savings and SLA risk between the two scenarios.
        </p>

        <div className="chart-surface">
          <svg
            viewBox={`0 0 ${cWidth} ${cHeight}`}
            role="img"
            aria-label={`Overlaid 24-hour request rate comparison between ${scenA.input.name} and ${scenB.input.name}`}
            style={{ width: "100%", height: "auto", display: "block" }}
          >
            {[0, 0.25, 0.5, 0.75, 1].map((f) => {
              const val = Math.round(maxRps * f);
              const y = yR(val);
              return (
                <g key={f}>
                  <line
                    x1={pad.left}
                    y1={y}
                    x2={cWidth - pad.right}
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
                    {val}
                  </text>
                </g>
              );
            })}

            {[0, 3, 6, 9, 12, 15, 18, 21, 23].map((h) => (
              <text
                key={h}
                x={xH(h)}
                y={cHeight - 10}
                textAnchor="middle"
                fontSize="11"
                fill="currentColor"
                opacity={0.72}
              >
                {String(h).padStart(2, "0")}h
              </text>
            ))}

            <path d={pathA} fill="none" stroke="var(--brand)" strokeWidth={3} />
            <path d={pathB} fill="none" stroke="var(--teal)" strokeWidth={3} />
          </svg>

          <div className="chart-legend">
            <span className="legend-item">
              <span className="legend-swatch" style={{ background: "var(--brand)" }} />
              Scenario A: {scenA.input.name} (Peak {scenA.estimate.elasticity.peakRps} req/s)
            </span>
            <span className="legend-item">
              <span className="legend-swatch" style={{ background: "var(--teal)" }} />
              Scenario B: {scenB.input.name} (Peak {scenB.estimate.elasticity.peakRps} req/s)
            </span>
          </div>
        </div>
      </section>

      {/* 5. Architecture & Elasticity Side-by-Side Table */}
      <section className="card" aria-labelledby="profile-diff-heading">
        <h3 id="profile-diff-heading" className="card-title">
          Workload, Architecture &amp; Elasticity Comparison
        </h3>
        <div
          tabIndex={0}
          role="region"
          aria-labelledby="profile-diff-heading"
          className="table-wrapper"
        >
          <table className="data-table">
            <thead>
              <tr>
                <th>Metric</th>
                <th>{scenA.input.name}</th>
                <th>{scenB.input.name}</th>
                <th>Delta (B vs A)</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              <tr>
                <th>Recommended Architecture</th>
                <td>
                  <span className="badge badge-brand">
                    {scenA.estimate.recommendation.serviceModel} /{" "}
                    {scenA.estimate.recommendation.deploymentModel}
                  </span>
                </td>
                <td>
                  <span className="badge badge-teal">
                    {scenB.estimate.recommendation.serviceModel} /{" "}
                    {scenB.estimate.recommendation.deploymentModel}
                  </span>
                </td>
                <td>
                  {scenA.estimate.recommendation.serviceModel ===
                    scenB.estimate.recommendation.serviceModel &&
                  scenA.estimate.recommendation.deploymentModel ===
                    scenB.estimate.recommendation.deploymentModel
                    ? "Same model"
                    : "Changed model"}
                </td>
              </tr>
              <tr>
                <th>Active Users</th>
                <td>{scenA.input.users.toLocaleString("en-IN")}</td>
                <td>{scenB.input.users.toLocaleString("en-IN")}</td>
                <td>
                  {(scenB.input.users - scenA.input.users >= 0 ? "+" : "") +
                    (scenB.input.users - scenA.input.users).toLocaleString("en-IN")}
                </td>
              </tr>
              <tr>
                <th>Peak Traffic (req/s)</th>
                <td>{scenA.estimate.elasticity.peakRps} req/s</td>
                <td>{scenB.estimate.elasticity.peakRps} req/s</td>
                <td>
                  {scenB.estimate.elasticity.peakRps -
                    scenA.estimate.elasticity.peakRps >=
                  0
                    ? "+"
                    : ""}
                  {scenB.estimate.elasticity.peakRps -
                    scenA.estimate.elasticity.peakRps}{" "}
                  req/s
                </td>
              </tr>
              <tr>
                <th>Storage / Egress</th>
                <td>
                  {scenA.input.storageGb} GB / {scenA.input.dataOutGb} GB
                </td>
                <td>
                  {scenB.input.storageGb} GB / {scenB.input.dataOutGb} GB
                </td>
                <td>
                  {scenB.input.storageGb - scenA.input.storageGb >= 0 ? "+" : ""}
                  {scenB.input.storageGb - scenA.input.storageGb} GB /{" "}
                  {scenB.input.dataOutGb - scenA.input.dataOutGb >= 0 ? "+" : ""}
                  {scenB.input.dataOutGb - scenA.input.dataOutGb} GB
                </td>
              </tr>
              <tr>
                <th>Over-Provisioning Waste Avoided</th>
                <td>{scenA.estimate.elasticity.overProvisioningWastePct}%</td>
                <td>{scenB.estimate.elasticity.overProvisioningWastePct}%</td>
                <td>
                  {(
                    scenB.estimate.elasticity.overProvisioningWastePct -
                    scenA.estimate.elasticity.overProvisioningWastePct
                  ).toFixed(2)}
                  %
                </td>
              </tr>
              <tr>
                <th>SLA Breach Hours (1h delay)</th>
                <td>{scenA.estimate.elasticity.slaBreachCount} hr(s)</td>
                <td>{scenB.estimate.elasticity.slaBreachCount} hr(s)</td>
                <td>
                  {scenB.estimate.elasticity.slaBreachCount -
                    scenA.estimate.elasticity.slaBreachCount >=
                  0
                    ? "+"
                    : ""}
                  {scenB.estimate.elasticity.slaBreachCount -
                    scenA.estimate.elasticity.slaBreachCount}{" "}
                  hr(s)
                </td>
              </tr>
              <tr>
                <th>On-Premise Break-Even Month</th>
                <td>
                  {scenA.estimate.breakEven.breakEvenMonth
                    ? `Month ${scenA.estimate.breakEven.breakEvenMonth}`
                    : "> 48 months"}
                </td>
                <td>
                  {scenB.estimate.breakEven.breakEvenMonth
                    ? `Month ${scenB.estimate.breakEven.breakEvenMonth}`
                    : "> 48 months"}
                </td>
                <td>—</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* 6. Monthly Cost Comparison Bars + Delta Table */}
      <section className="card" aria-labelledby="cost-diff-heading">
        <h3 id="cost-diff-heading" className="card-title">
          30-Day Monthly Cost Comparison (Scenario A vs Scenario B)
        </h3>

        <div className="chart-surface" style={{ marginBlockEnd: "1rem" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
            {rowsA.map((itemA, idx) => {
              const itemB = rowsB[idx] ?? itemA;
              const pctA = Math.max(2, (itemA.totalInr / maxCost) * 100);
              const pctB = Math.max(2, (itemB.totalInr / maxCost) * 100);
              const diffPct =
                itemA.totalInr > 0
                  ? Math.round(((itemB.totalInr - itemA.totalInr) / itemA.totalInr) * 100)
                  : 0;
              return (
                <div key={itemA.id}>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      fontSize: "0.85rem",
                      fontWeight: 700,
                      marginBlockEnd: "0.28rem",
                      flexWrap: "wrap",
                      gap: "0.4rem",
                    }}
                  >
                    <span>{itemA.optionName}</span>
                    <span className="tabular-nums">
                      A: {formatInr(itemA.totalInr)} vs B: {formatInr(itemB.totalInr)} (
                      {diffPct >= 0 ? `+${diffPct}%` : `${diffPct}%`})
                    </span>
                  </div>
                  <div style={{ display: "grid", gap: "0.24rem" }}>
                    <div
                      style={{
                        inlineSize: `${pctA}%`,
                        blockSize: "11px",
                        background: "var(--brand)",
                        borderRadius: "999px",
                      }}
                    />
                    <div
                      style={{
                        inlineSize: `${pctB}%`,
                        blockSize: "11px",
                        background: "var(--teal)",
                        borderRadius: "999px",
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="chart-legend">
            <span className="legend-item">
              <span className="legend-swatch" style={{ background: "var(--brand)" }} />
              Scenario A: {scenA.input.name}
            </span>
            <span className="legend-item">
              <span className="legend-swatch" style={{ background: "var(--teal)" }} />
              Scenario B: {scenB.input.name}
            </span>
          </div>
        </div>

        <div
          tabIndex={0}
          role="region"
          aria-labelledby="cost-diff-heading"
          className="table-wrapper"
        >
          <table className="data-table">
            <thead>
              <tr>
                <th>Plan Option</th>
                <th>{scenA.input.name} Total</th>
                <th>{scenB.input.name} Total</th>
                <th>Difference (B − A)</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {rowsA.map((itemA, idx) => {
                const itemB = rowsB[idx] ?? itemA;
                const diff = itemB.totalInr - itemA.totalInr;
                return (
                  <tr key={itemA.id}>
                    <th>{itemA.optionName}</th>
                    <td>{formatInr(itemA.totalInr)}</td>
                    <td>{formatInr(itemB.totalInr)}</td>
                    <td
                      style={{
                        color: diff > 0 ? "var(--danger)" : "var(--teal)",
                        fontWeight: 750,
                      }}
                    >
                      {diff >= 0 ? "+" : "-"}
                      {formatInr(Math.abs(diff))}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
