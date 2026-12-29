import { listScenarios } from "@/lib/db";
import { CompareView } from "@/components/CompareView";

export const dynamic = "force-dynamic";

export default async function ComparePage({
  searchParams,
}: {
  searchParams: Promise<{ a?: string; b?: string }>;
}) {
  const scenarios = await listScenarios();
  const params = await searchParams;

  return (
    <div>
      <section className="hero-banner">
        <div>
          <h1 className="hero-title">Side-by-Side Scenario Comparison</h1>
          <p className="hero-subtitle">
            Compare any two saved cloud workloads stored in PostgreSQL across
            monthly cost, over-provisioning waste, and SLA resilience.
          </p>
        </div>
      </section>

      <CompareView
        scenarios={scenarios}
        initialAId={params.a}
        initialBId={params.b}
      />
    </div>
  );
}
