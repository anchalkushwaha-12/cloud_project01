import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Calendar, GitCompare, Users } from "lucide-react";
import { ScenarioReportView } from "@/components/ScenarioReportView";
import { getScenarioById } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function SavedScenarioPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const scenario = await getScenarioById(id);

  if (!scenario) {
    notFound();
  }

  return (
    <div>
      <section className="hero-banner">
        <div>
          <div style={{ display: "flex", gap: "0.5rem", marginBlockEnd: "0.4rem", flexWrap: "wrap" }}>
            <span className="badge badge-brand">Saved Scenario #{scenario.id}</span>
            <span className="param-chip">
              <Calendar size={13} aria-hidden="true" />
              {new Date(scenario.createdAt).toLocaleDateString()}
            </span>
            <span className="param-chip tabular-nums">
              <Users size={13} aria-hidden="true" />
              {scenario.input.users.toLocaleString("en-IN")} users
            </span>
          </div>
          <h1 className="hero-title">{scenario.input.name}</h1>
          <p className="hero-subtitle">
            Shareable cloud workload report persisted in PostgreSQL with
            live ABES Cloud rate-card calculations.
          </p>
        </div>

        <div className="btn-row">
          <Link href="/" className="btn btn-secondary">
            <ArrowLeft size={16} aria-hidden="true" />
            <span>Back to Advisor</span>
          </Link>
          <Link
            href={`/compare?a=${encodeURIComponent(scenario.id)}`}
            className="btn btn-primary"
          >
            <GitCompare size={16} aria-hidden="true" />
            <span>Compare This Scenario</span>
          </Link>
        </div>
      </section>

      <ScenarioReportView
        estimate={scenario.estimate}
        scenarioId={scenario.id}
      />
    </div>
  );
}
