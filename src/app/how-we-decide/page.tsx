import Link from "next/link";
import { ArrowLeft, BookOpen, Cpu, GitBranch, Scale, Server } from "lucide-react";
import { ABES_RATE_CARD, SYSTEM_PARAMETERS } from "@/config/cloudwise.config";

const DEPLOYMENT_RULES = [
  {
    id: "D1",
    condition:
      "dataMustStayOnCampus = true AND (peak-to-avg traffic ratio >= 2.0 OR dataOutGb >= 200 GB)",
    outcome: "Hybrid Cloud",
    rationale:
      "Sensitive campus data remains on institutional private infrastructure while spiky external traffic bursts to the public cloud.",
  },
  {
    id: "D2",
    condition: "dataMustStayOnCampus = true AND steady traffic (ratio < 2.0)",
    outcome: "Private Cloud",
    rationale:
      "All compute and storage stay isolated inside campus infrastructure when bursting is not required.",
  },
  {
    id: "D3",
    condition: "dataMustStayOnCampus = false AND isSharedCampusConsortium = true",
    outcome: "Community Cloud",
    rationale:
      "Shared multi-college consortium infrastructure pools cost and governance across member institutions.",
  },
  {
    id: "D4",
    condition: "Default (dataMustStayOnCampus = false)",
    outcome: "Public Cloud",
    rationale:
      "Delivers maximum on-demand elasticity and pay-as-you-go savings with zero hardware lock-in.",
  },
];

const SERVICE_RULES = [
  {
    id: "S1",
    condition: "needsOsControl = true",
    outcome: "IaaS",
    rationale:
      "Only IaaS gives full root SSH, kernel tuning, and custom VM runtime control.",
  },
  {
    id: "S2",
    condition:
      "needsOsControl = false AND users <= 300 AND SaaS total <= PaaS & On-Demand IaaS",
    outcome: "SaaS",
    rationale:
      "Turnkey per-user pricing (₹150/user/mo) wins cleanly for smaller teams without OS customization.",
  },
  {
    id: "S3",
    condition:
      "needsOsControl = false AND PaaS monthly total <= On-Demand IaaS monthly total",
    outcome: "PaaS",
    rationale:
      "Managed application scaling (₹6/hr per 150 req/s instance) beats or ties raw IaaS while eliminating OS patching.",
  },
  {
    id: "S4",
    condition:
      "needsOsControl = false AND On-Demand IaaS monthly total < PaaS monthly total",
    outcome: "IaaS",
    rationale:
      "Selects IaaS purely on cost economics when VM granularity aligns better with peak traffic.",
  },
];

export default function HowWeDecidePage() {
  return (
    <div>
      <section className="hero-banner">
        <div>
          <div className="hero-eyebrow">Transparent Decision Architecture</div>
          <h1 className="hero-title">How CloudWise Decides</h1>
          <p className="hero-subtitle">
            Complete specification of Page 1 System Parameters, the ABES Cloud
            Rate Card, our Service &amp; Deployment decision trees, and elasticity
            math.
          </p>
        </div>
        <Link href="/" className="btn btn-primary">
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Back to Advisor</span>
        </Link>
      </section>

      {/* Visual Decision Tree */}
      <section className="card" aria-labelledby="tree-heading">
        <h2 id="tree-heading" className="card-title">
          <GitBranch size={18} aria-hidden="true" />
          Visual Rule Engine Flowchart
        </h2>
        <p className="card-subtitle">
          Two independent rule chains evaluate every workload input
          deterministically.
        </p>

        <div className="chart-surface">
          <svg
            viewBox="0 0 820 260"
            role="img"
            aria-label="Decision tree flowchart for Service Model (IaaS, SaaS, PaaS) and Deployment Model (Hybrid, Private, Community, Public)"
            style={{ width: "100%", height: "auto", display: "block" }}
          >
            {/* Service Model Row */}
            <text x="16" y="26" fontSize="13" fontWeight="700" fill="var(--brand)">
              SERVICE MODEL CHAIN (S1 → S4)
            </text>
            <rect x="16" y="42" width="175" height="58" rx="10" fill="var(--surface)" stroke="var(--border-strong)" strokeWidth="1.5" />
            <text x="103" y="66" textAnchor="middle" fontSize="12" fontWeight="700" fill="currentColor">Needs OS Control?</text>
            <text x="103" y="84" textAnchor="middle" fontSize="11" fill="var(--brand)">Yes → S1: IaaS</text>

            <line x1="191" y1="71" x2="225" y2="71" stroke="currentColor" strokeOpacity="0.5" strokeWidth="2" />
            <text x="208" y="63" textAnchor="middle" fontSize="10" fill="currentColor" opacity="0.7">No</text>

            <rect x="225" y="42" width="195" height="58" rx="10" fill="var(--surface)" stroke="var(--border-strong)" strokeWidth="1.5" />
            <text x="322" y="66" textAnchor="middle" fontSize="12" fontWeight="700" fill="currentColor">Users ≤ 300 &amp; Cheapest?</text>
            <text x="322" y="84" textAnchor="middle" fontSize="11" fill="var(--teal)">Yes → S2: SaaS</text>

            <line x1="420" y1="71" x2="454" y2="71" stroke="currentColor" strokeOpacity="0.5" strokeWidth="2" />
            <text x="437" y="63" textAnchor="middle" fontSize="10" fill="currentColor" opacity="0.7">No</text>

            <rect x="454" y="42" width="185" height="58" rx="10" fill="var(--surface)" stroke="var(--border-strong)" strokeWidth="1.5" />
            <text x="546" y="66" textAnchor="middle" fontSize="12" fontWeight="700" fill="currentColor">PaaS Cost ≤ IaaS?</text>
            <text x="546" y="84" textAnchor="middle" fontSize="11" fill="var(--brand)">Yes → S3: PaaS</text>

            <line x1="639" y1="71" x2="670" y2="71" stroke="currentColor" strokeOpacity="0.5" strokeWidth="2" />
            <text x="654" y="63" textAnchor="middle" fontSize="10" fill="currentColor" opacity="0.7">No</text>

            <rect x="670" y="42" width="134" height="58" rx="10" fill="var(--brand-soft)" stroke="var(--brand)" strokeWidth="1.8" />
            <text x="737" y="67" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--brand)">S4 Fallback</text>
            <text x="737" y="85" textAnchor="middle" fontSize="11" fill="currentColor">IaaS (Cost Win)</text>

            {/* Deployment Model Row */}
            <text x="16" y="148" fontSize="13" fontWeight="700" fill="var(--teal)">
              DEPLOYMENT MODEL CHAIN (D1 → D4)
            </text>
            <rect x="16" y="164" width="190" height="62" rx="10" fill="var(--surface)" stroke="var(--border-strong)" strokeWidth="1.5" />
            <text x="111" y="188" textAnchor="middle" fontSize="12" fontWeight="700" fill="currentColor">Campus Data + Bursty?</text>
            <text x="111" y="206" textAnchor="middle" fontSize="11" fill="var(--teal)">Yes → D1: Hybrid</text>

            <line x1="206" y1="195" x2="236" y2="195" stroke="currentColor" strokeOpacity="0.5" strokeWidth="2" />
            <text x="221" y="187" textAnchor="middle" fontSize="10" fill="currentColor" opacity="0.7">No</text>

            <rect x="236" y="164" width="180" height="62" rx="10" fill="var(--surface)" stroke="var(--border-strong)" strokeWidth="1.5" />
            <text x="326" y="188" textAnchor="middle" fontSize="12" fontWeight="700" fill="currentColor">Campus Data Lock?</text>
            <text x="326" y="206" textAnchor="middle" fontSize="11" fill="var(--teal)">Yes → D2: Private</text>

            <line x1="416" y1="195" x2="446" y2="195" stroke="currentColor" strokeOpacity="0.5" strokeWidth="2" />
            <text x="431" y="187" textAnchor="middle" fontSize="10" fill="currentColor" opacity="0.7">No</text>

            <rect x="446" y="164" width="190" height="62" rx="10" fill="var(--surface)" stroke="var(--border-strong)" strokeWidth="1.5" />
            <text x="541" y="188" textAnchor="middle" fontSize="12" fontWeight="700" fill="currentColor">Shared Consortium?</text>
            <text x="541" y="206" textAnchor="middle" fontSize="11" fill="var(--purple)">Yes → D3: Community</text>

            <line x1="636" y1="195" x2="670" y2="195" stroke="currentColor" strokeOpacity="0.5" strokeWidth="2" />
            <text x="653" y="187" textAnchor="middle" fontSize="10" fill="currentColor" opacity="0.7">No</text>

            <rect x="670" y="164" width="134" height="62" rx="10" fill="var(--teal-soft)" stroke="var(--teal)" strokeWidth="1.8" />
            <text x="737" y="189" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--teal)">D4 Default</text>
            <text x="737" y="207" textAnchor="middle" fontSize="11" fill="currentColor">Public Cloud</text>
          </svg>
        </div>
      </section>

      {/* System Parameters */}
      <section className="card" aria-labelledby="sys-params-heading">
        <h2 id="sys-params-heading" className="card-title">
          <Scale size={18} aria-hidden="true" />
          1. System Parameters (Single Config:{" "}
          <code>src/config/cloudwise.config.ts</code>)
        </h2>
        <div
          className="table-wrapper"
          tabIndex={0}
          role="region"
          aria-labelledby="sys-params-heading"
        >
          <table className="data-table">
            <thead>
              <tr>
                <th>Parameter</th>
                <th>Value</th>
                <th>Formula &amp; Simulation Effect</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              <tr>
                <th>Target Utilisation</th>
                <td>
                  {Math.round(SYSTEM_PARAMETERS.targetUtilisation * 100)}% per
                  instance
                </td>
                <td>Effective capacity = instance capacity × 0.70</td>
              </tr>
              <tr>
                <th>Minimum Instances</th>
                <td>{SYSTEM_PARAMETERS.minInstances} at every hour</td>
                <td>
                  <code>instances = max(1, ceil(rps ÷ (capacity × 0.70)))</code>
                </td>
              </tr>
              <tr>
                <th>Scale-Up Delay</th>
                <td>{SYSTEM_PARAMETERS.scaleUpDelayHours} hour</td>
                <td>
                  A newly launched instance only serves traffic starting the
                  next hour; any spike creates an SLA breach hour during warm-up.
                </td>
              </tr>
              <tr>
                <th>Monthly Horizon</th>
                <td>
                  {SYSTEM_PARAMETERS.daysPerMonth} days (
                  {SYSTEM_PARAMETERS.hoursPerMonth} hours)
                </td>
                <td>
                  On-demand scales hourly × 30 days; Reserved bills all 720
                  hours.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Decision Rules */}
      <section className="card" aria-labelledby="rules-heading">
        <h2 id="rules-heading" className="card-title">
          <Cpu size={18} aria-hidden="true" />
          2. Recommendation Engine Decision Rules
        </h2>
        <p className="card-subtitle">
          Evaluated deterministically in priority order from top to bottom.
        </p>

        <h3 style={{ fontSize: "1rem", marginBlock: "0.75rem 0.5rem" }}>
          Service Model Rules (IaaS / PaaS / SaaS)
        </h3>
        <div
          className="table-wrapper"
          tabIndex={0}
          role="region"
          aria-label="Service Model Rules"
        >
          <table className="data-table">
            <thead>
              <tr>
                <th>Rule ID</th>
                <th>Condition Evaluated</th>
                <th>Recommendation</th>
                <th>Reasoning</th>
              </tr>
            </thead>
            <tbody>
              {SERVICE_RULES.map((rule) => (
                <tr key={rule.id}>
                  <th>
                    <span className="badge badge-brand">{rule.id}</span>
                  </th>
                  <td>
                    <code>{rule.condition}</code>
                  </td>
                  <td>
                    <strong>{rule.outcome}</strong>
                  </td>
                  <td>{rule.rationale}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <h3 style={{ fontSize: "1rem", marginBlock: "1.25rem 0.5rem" }}>
          Deployment Model Rules (Public / Private / Hybrid / Community)
        </h3>
        <div
          className="table-wrapper"
          tabIndex={0}
          role="region"
          aria-label="Deployment Model Rules"
        >
          <table className="data-table">
            <thead>
              <tr>
                <th>Rule ID</th>
                <th>Condition Evaluated</th>
                <th>Recommendation</th>
                <th>Reasoning</th>
              </tr>
            </thead>
            <tbody>
              {DEPLOYMENT_RULES.map((rule) => (
                <tr key={rule.id}>
                  <th>
                    <span className="badge badge-teal">{rule.id}</span>
                  </th>
                  <td>
                    <code>{rule.condition}</code>
                  </td>
                  <td>
                    <strong>{rule.outcome}</strong>
                  </td>
                  <td>{rule.rationale}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* ABES Rate Card */}
      <section className="card" aria-labelledby="rate-card-heading">
        <h2 id="rate-card-heading" className="card-title">
          <Server size={18} aria-hidden="true" />
          3. ABES Cloud Rate Card (Simulated INR Pricing)
        </h2>
        <div
          className="table-wrapper"
          tabIndex={0}
          role="region"
          aria-labelledby="rate-card-heading"
        >
          <table className="data-table">
            <thead>
              <tr>
                <th>Option</th>
                <th>Price</th>
                <th>Throughput Capacity</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {Object.values(ABES_RATE_CARD.iaasTiers).map((tier) => (
                <tr key={tier.id}>
                  <th>
                    {tier.label} ({tier.specs})
                  </th>
                  <td>₹{tier.hourlyRateInr} per hour</td>
                  <td>{tier.capacityRps} req/s</td>
                </tr>
              ))}
              <tr>
                <th>Reserved IaaS (any size)</th>
                <td>40% off, charged for all 720 hours of the month</td>
                <td>Same as on-demand</td>
              </tr>
              <tr>
                <th>{ABES_RATE_CARD.paas.label}</th>
                <td>
                  ₹{ABES_RATE_CARD.paas.hourlyRateInr} per hour, scales 1
                  instance at a time
                </td>
                <td>{ABES_RATE_CARD.paas.capacityRps} req/s</td>
              </tr>
              <tr>
                <th>{ABES_RATE_CARD.saas.label}</th>
                <td>₹{ABES_RATE_CARD.saas.monthlyPerUserInr} per user per month</td>
                <td>Unlimited</td>
              </tr>
              <tr>
                <th>{ABES_RATE_CARD.onPremise.label}</th>
                <td>
                  ₹
                  {ABES_RATE_CARD.onPremise.oneTimeCapexInr.toLocaleString(
                    "en-IN"
                  )}{" "}
                  one-time over{" "}
                  {ABES_RATE_CARD.onPremise.amortizationMonths} months + ₹
                  {ABES_RATE_CARD.onPremise.monthlyPowerAndUpkeepInr.toLocaleString(
                    "en-IN"
                  )}
                  /mo power &amp; upkeep
                </td>
                <td>{ABES_RATE_CARD.onPremise.capacityRps} req/s</td>
              </tr>
              <tr>
                <th>Storage</th>
                <td>₹{ABES_RATE_CARD.storageMonthlyPerGbInr} per GB-month</td>
                <td>—</td>
              </tr>
              <tr>
                <th>Data Transfer Out</th>
                <td>₹{ABES_RATE_CARD.dataTransferOutPerGbInr} per GB</td>
                <td>—</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Syllabus Alignment */}
      <section className="card" aria-labelledby="syllabus-heading">
        <h2 id="syllabus-heading" className="card-title">
          <BookOpen size={18} aria-hidden="true" />
          4. Fundamental Cloud Computing (25VA302 · Units 1–3) Mapping
        </h2>
        <ul
          style={{
            margin: 0,
            paddingInlineStart: "1.25rem",
            display: "grid",
            gap: "0.45rem",
          }}
        >
          <li>
            <strong>Elasticity &amp; On-Demand Self-Service:</strong> Modeled via
            hourly dynamic provisioning vs fixed peak capacity and 1-hour
            warm-up SLA impact.
          </li>
          <li>
            <strong>Measured Service &amp; Cloud Economics:</strong> Pay-as-you-go
            hourly compute + storage + egress vs CapEx amortization and 48-month
            break-even point.
          </li>
          <li>
            <strong>Service Models (IaaS, PaaS, SaaS):</strong> Evaluated across
            control requirements, ops trade-offs, and per-user vs per-instance
            billing.
          </li>
          <li>
            <strong>Deployment Models (Public, Private, Hybrid, Community):</strong>{" "}
            Driven by campus residency constraints, burst ratios, and consortium
            sharing.
          </li>
        </ul>
      </section>
    </div>
  );
}
