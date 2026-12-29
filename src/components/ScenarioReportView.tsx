"use client";

import Link from "next/link";
import {
  Activity,
  Award,
  CheckCircle2,
  Cpu,
  Download,
  ExternalLink,
  Layers,
  PiggyBank,
  ShieldAlert,
  TrendingUp,
} from "lucide-react";
import { exportScenarioPdf } from "@/lib/pdf-export";
import type { EstimateResponse } from "@/lib/types";
import { BreakEvenChart } from "./BreakEvenChart";
import { ElasticityChart } from "./ElasticityChart";

interface ScenarioReportViewProps {
  estimate: EstimateResponse;
  scenarioId?: string;
}

function formatInr(amount: number): string {
  return `₹${amount.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

export function ScenarioReportView({
  estimate,
  scenarioId,
}: ScenarioReportViewProps) {
  const { recommendation, monthlyCosts, elasticity, mixedPlan, breakEven } =
    estimate;

  const standardOptions = monthlyCosts.filter((c) => c.category !== "Mixed");
  const cheapestStandard = standardOptions.reduce((min, item) =>
    item.totalInr < min.totalInr ? item : min
  );
  const iaasRow = monthlyCosts.find((c) => c.id === "iaas-on-demand")!;
  const paasRow = monthlyCosts.find((c) => c.id === "paas")!;
  const saasRow = monthlyCosts.find((c) => c.id === "saas")!;
  const maxCostInTable = Math.max(...monthlyCosts.map((c) => c.totalInr), 1);

  return (
    <div>
      {/* 1. Recommendation Spotlight */}
      <section className="rec-banner" aria-labelledby="rec-heading">
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            gap: "0.75rem",
            flexWrap: "wrap",
          }}
        >
          <div>
            <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
              <span className="badge badge-brand">
                <Layers size={14} aria-hidden="true" />
                Rule {recommendation.serviceRuleId}: {recommendation.serviceModel}
              </span>
              <span className="badge badge-teal">
                <Cpu size={14} aria-hidden="true" />
                Rule {recommendation.deploymentRuleId}:{" "}
                {recommendation.deploymentModel} Cloud
              </span>
            </div>
            <h2 id="rec-heading" className="rec-headline">
              Recommended: {recommendation.serviceModel} on{" "}
              {recommendation.deploymentModel} Cloud
            </h2>
          </div>

          <div className="btn-row">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => exportScenarioPdf(estimate, scenarioId)}
            >
              <Download size={16} aria-hidden="true" />
              <span>Export PDF</span>
            </button>
            <Link href="/how-we-decide" className="btn btn-secondary">
              <span>How We Decide</span>
              <ExternalLink size={15} aria-hidden="true" />
            </Link>
          </div>
        </div>

        <p style={{ margin: "0.35rem 0 0.75rem", fontSize: "0.95rem" }}>
          {recommendation.reason}
        </p>

        {/* Service Model Matrix Strip */}
        <div className="service-fit-strip" aria-label="Service model comparison summary">
          {[
            {
              model: "IaaS",
              total: iaasRow.totalInr,
              note: estimate.input.needsOsControl
                ? "Full OS / root access"
                : "Elastic VM control",
            },
            {
              model: "PaaS",
              total: paasRow.totalInr,
              note: "Managed runtime · ₹6/hr",
            },
            {
              model: "SaaS",
              total: saasRow.totalInr,
              note: "Zero ops · ₹150/user",
            },
          ].map((entry) => {
            const isWinner = recommendation.serviceModel === entry.model;
            return (
              <div
                key={entry.model}
                className={`service-fit-pill${isWinner ? " is-winner" : ""}`}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    fontSize: "0.84rem",
                    fontWeight: 750,
                  }}
                >
                  <span>{entry.model}</span>
                  {isWinner && <span className="badge badge-brand">Chosen</span>}
                </div>
                <div className="tabular-nums" style={{ fontWeight: 800, fontSize: "1.05rem", marginBlock: "0.18rem" }}>
                  {formatInr(entry.total)}/mo
                </div>
                <div className="field-hint">{entry.note}</div>
              </div>
            );
          })}
        </div>

        <div style={{ display: "flex", gap: "0.45rem", flexWrap: "wrap" }}>
          {recommendation.triggeredSignals.map((sig) => (
            <span key={sig} className="param-chip">
              <CheckCircle2 size={13} aria-hidden="true" />
              {sig}
            </span>
          ))}
        </div>
      </section>

      {/* 2. Key Metrics Strip */}
      <section className="kpi-grid" aria-label="Simulation Key Metrics">
        <div className="kpi-card">
          <div className="kpi-label">
            <span>Lowest Standard Plan</span>
            <Layers size={14} aria-hidden="true" />
          </div>
          <div className="kpi-value tabular-nums">
            {formatInr(cheapestStandard.totalInr)}/mo
          </div>
          <div className="kpi-note">{cheapestStandard.optionName}</div>
        </div>

        <div className="kpi-card is-amber">
          <div className="kpi-label">
            <span>Waste Avoided</span>
            <Activity size={14} aria-hidden="true" />
          </div>
          <div className="kpi-value tabular-nums">
            {elasticity.overProvisioningWastePct}%
          </div>
          <div className="kpi-note">
            Saves{" "}
            {elasticity.dailyFixedPeakInstanceHours -
              elasticity.dailyElasticInstanceHours}{" "}
            idle VM-hrs/day
          </div>
        </div>

        <div className="kpi-card is-teal">
          <div className="kpi-label">
            <span>Elastic Scaling Savings</span>
            <PiggyBank size={14} aria-hidden="true" />
          </div>
          <div className="kpi-value tabular-nums">
            {formatInr(elasticity.monthlyMoneySavedInr)}/mo
          </div>
          <div className="kpi-note">
            vs {elasticity.peakInstances} fixed-peak instances
          </div>
        </div>

        <div
          className={`kpi-card ${
            elasticity.slaBreachCount > 0 ? "is-danger" : "is-teal"
          }`}
        >
          <div className="kpi-label">
            <span>SLA Breaches (1h lag)</span>
            <ShieldAlert size={14} aria-hidden="true" />
          </div>
          <div
            className="kpi-value tabular-nums"
            style={{
              color:
                elasticity.slaBreachCount > 0 ? "var(--danger)" : "var(--teal)",
            }}
          >
            {elasticity.slaBreachCount} hr(s)
          </div>
          <div className="kpi-note">
            Target {estimate.systemParameters.targetUtilisationPct}% · Min{" "}
            {estimate.systemParameters.minInstances}
          </div>
        </div>
      </section>

      {/* 3. Monthly Cost Comparison Table */}
      <section className="card" aria-labelledby="cost-table-heading">
        <h3 id="cost-table-heading" className="card-title">
          30-Day Monthly Cost Comparison (ABES Cloud Rate Card)
        </h3>
        <p className="card-subtitle">
          Compute, storage (₹2/GB-month), and egress transfer (₹5/GB) shown
          separately with proportional cost composition bars.
        </p>

        <div
          tabIndex={0}
          role="region"
          aria-labelledby="cost-table-caption"
          className="table-wrapper responsive-cost-table"
        >
          <table className="data-table">
            <caption
              id="cost-table-caption"
              style={{
                position: "absolute",
                width: 1,
                height: 1,
                overflow: "hidden",
                clipPath: "inset(50%)",
              }}
            >
              Monthly Cost Breakdown across On-Demand IaaS, Reserved IaaS, Mixed Plan, PaaS, SaaS, and On-Premise
            </caption>
            <thead>
              <tr>
                <th>Deployment Option</th>
                <th>Compute (₹/mo)</th>
                <th>Storage (₹/mo)</th>
                <th>Transfer Out (₹/mo)</th>
                <th>Total (₹/mo)</th>
                <th>Billing Basis &amp; Share</th>
              </tr>
            </thead>
            <tbody>
              {monthlyCosts.map((row) => {
                const minTotal = Math.min(...monthlyCosts.map((r) => r.totalInr));
                const isCheapest = row.totalInr === minTotal;
                const computeShare = (row.computeInr / maxCostInTable) * 100;
                const storageShare = (row.storageInr / maxCostInTable) * 100;
                const transferShare = (row.transferInr / maxCostInTable) * 100;

                return (
                  <tr
                    key={row.id}
                    className={isCheapest ? "is-recommended-row" : undefined}
                  >
                    <th>
                      <div>{row.optionName}</div>
                      {isCheapest && (
                        <span
                          className="badge badge-teal"
                          style={{ marginBlockStart: "0.28rem" }}
                        >
                          Lowest Monthly Cost
                        </span>
                      )}
                    </th>
                    <td data-label="Compute" className="tabular-nums">
                      {formatInr(row.computeInr)}
                    </td>
                    <td data-label="Storage" className="tabular-nums">
                      {formatInr(row.storageInr)}
                    </td>
                    <td data-label="Transfer Out" className="tabular-nums">
                      {formatInr(row.transferInr)}
                    </td>
                    <td data-label="Total / mo" className="tabular-nums">
                      <strong>{formatInr(row.totalInr)}</strong>
                    </td>
                    <td data-label="Billing Basis" style={{ fontSize: "0.81rem" }}>
                      <div>{row.notes}</div>
                      <div className="stacked-bar" aria-hidden="true">
                        <div
                          style={{
                            width: `${Math.max(2, computeShare)}%`,
                            background: "var(--brand)",
                          }}
                        />
                        <div
                          style={{
                            width: `${storageShare}%`,
                            background: "var(--teal)",
                          }}
                        />
                        <div
                          style={{
                            width: `${transferShare}%`,
                            background: "var(--amber)",
                          }}
                        />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="chart-legend" style={{ marginBlockStart: "0.75rem" }}>
          <span className="legend-item">
            <span className="legend-swatch" style={{ background: "var(--brand)" }} />
            Compute
          </span>
          <span className="legend-item">
            <span className="legend-swatch" style={{ background: "var(--teal)" }} />
            Storage (₹2/GB)
          </span>
          <span className="legend-item">
            <span className="legend-swatch" style={{ background: "var(--amber)" }} />
            Transfer Out (₹5/GB)
          </span>
        </div>
      </section>

      {/* 4. Bonus: Optimal Mixed Plan Card */}
      <section className="card" aria-labelledby="mixed-plan-heading">
        <h3 id="mixed-plan-heading" className="card-title">
          <Award size={18} aria-hidden="true" />
          Bonus Optimizer: Mixed Reserved + On-Demand IaaS Plan
        </h3>
        <p className="card-subtitle">
          Searches reserved base VM counts from 0 to {elasticity.peakInstances}{" "}
          (40% discount across 720h) plus hourly on-demand peak capacity to find
          the lowest blend.
        </p>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(195px, 1fr))",
            gap: "0.85rem",
          }}
        >
          <div className="status-box">
            <div className="kpi-label">Optimal Base Reserved</div>
            <div className="kpi-value tabular-nums">
              {mixedPlan.optimalReservedInstances} VM(s)
            </div>
            <div className="kpi-note">
              Base compute: {formatInr(mixedPlan.reservedBaseComputeInr)}/mo
            </div>
          </div>
          <div className="status-box">
            <div className="kpi-label">On-Demand Peak Burst</div>
            <div className="kpi-value tabular-nums">
              {formatInr(mixedPlan.onDemandBurstComputeInr)}/mo
            </div>
            <div className="kpi-note">Handles hours exceeding base VMs</div>
          </div>
          <div className="status-box is-success">
            <div className="kpi-label">Mixed Monthly Total</div>
            <div className="kpi-value tabular-nums">
              {formatInr(mixedPlan.totalMonthlyInr)}/mo
            </div>
            <div className="kpi-note">
              Saves {formatInr(mixedPlan.savingsVsOnDemandInr)} vs 100% On-Demand
            </div>
          </div>
        </div>
      </section>

      {/* 5. 24-Hour Elasticity Simulator */}
      <section className="card" aria-labelledby="elasticity-heading">
        <h3 id="elasticity-heading" className="card-title">
          <Activity size={18} aria-hidden="true" />
          24-Hour Elasticity &amp; Scale-Up Delay Simulator ({elasticity.instanceLabel})
        </h3>
        <p className="card-subtitle">
          <code>
            ceil(req/s ÷ ({elasticity.instanceCapacityRps} ×{" "}
            {estimate.systemParameters.targetUtilisationPct}%))
          </code>{" "}
          with minimum {estimate.systemParameters.minInstances} instance and{" "}
          {estimate.systemParameters.scaleUpDelayHours}-hour warm-up lag.
        </p>

        <ElasticityChart
          elasticity={elasticity}
          scaleUpDelayHours={estimate.systemParameters.scaleUpDelayHours}
        />
      </section>

      {/* 6. Bonus: Break-Even Chart */}
      <section className="card" aria-labelledby="breakeven-heading">
        <h3 id="breakeven-heading" className="card-title">
          <TrendingUp size={18} aria-hidden="true" />
          Bonus Analysis: 48-Month On-Premise vs Cloud Break-Even
        </h3>
        <p className="card-subtitle">
          Cumulative cost of {breakEven.onPremServersNeeded} On-Premise
          server(s) (₹2,40,000 CapEx + ₹3,000/mo upkeep + storage/egress) vs
          cheapest cloud plan.
        </p>
        <BreakEvenChart breakEven={breakEven} />
      </section>
    </div>
  );
}
