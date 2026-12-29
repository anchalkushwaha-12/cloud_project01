import { SYSTEM_PARAMETERS } from "@/config/cloudwise.config";
import { estimateWorkload } from "@/lib/cloudwise-engine";
import { WORKLOAD_PRESETS } from "@/lib/presets";
import { AdvisorWorkbench } from "@/components/AdvisorWorkbench";

export default function HomePage() {
  const initialEstimate = estimateWorkload(WORKLOAD_PRESETS[0].input);

  return (
    <div>
      <section className="hero-banner" aria-labelledby="hero-title">
        <div>
          <div className="hero-eyebrow">
            Problem 2 · ABES Cloud Architecture &amp; Economics Console
          </div>
          <h1 id="hero-title" className="hero-title">
            ABES Cloud Service-Model &amp; Elasticity Advisor
          </h1>
          <p className="hero-subtitle">
            Compare IaaS, PaaS, SaaS, Mixed Reserved plans, and On-Premise using
            the ABES Cloud rate card, simulate 24-hour auto-scaling with 1-hour
            warm-up delay, and find your hardware break-even month.
          </p>
        </div>
        <div className="param-chips" aria-label="Active system parameters">
          <span className="param-chip tabular-nums">
            Target Util: {Math.round(SYSTEM_PARAMETERS.targetUtilisation * 100)}%
          </span>
          <span className="param-chip tabular-nums">
            Min Instances: {SYSTEM_PARAMETERS.minInstances}
          </span>
          <span className="param-chip tabular-nums">
            Scale-Up Delay: {SYSTEM_PARAMETERS.scaleUpDelayHours}h
          </span>
        </div>
      </section>

      <AdvisorWorkbench initialEstimate={initialEstimate} />
    </div>
  );
}
