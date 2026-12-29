import { jsPDF } from "jspdf";
import { STUDENT_INFO } from "@/config/cloudwise.config";
import type { EstimateResponse } from "./types";

function inr(n: number): string {
  return `INR ${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

export function exportScenarioPdf(estimate: EstimateResponse, scenarioId?: string): void {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const margin = 42;
  let y = 46;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text("CloudWise — ABES Cloud Cost & Elasticity Report", margin, y);
  y += 18;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(90, 96, 110);
  doc.text(
    `Scenario: ${estimate.input.name}${scenarioId ? ` (ID: ${scenarioId})` : ""}  |  Generated: ${new Date().toLocaleString()}`,
    margin,
    y
  );
  y += 14;
  doc.text(
    `Author: ${STUDENT_INFO.fullName} (${STUDENT_INFO.rollNo}, ${STUDENT_INFO.section})  |  System Params: ${estimate.systemParameters.targetUtilisationPct}% target, min ${estimate.systemParameters.minInstances}, ${estimate.systemParameters.scaleUpDelayHours}h delay`,
    margin,
    y
  );
  y += 22;

  // Recommendation box
  doc.setDrawColor(37, 99, 235);
  doc.setFillColor(239, 246, 255);
  doc.roundedRect(margin, y, 510, 68, 6, 6, "FD");
  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text(
    `Recommended Architecture: ${estimate.recommendation.serviceModel} on ${estimate.recommendation.deploymentModel} Cloud`,
    margin + 12,
    y + 20
  );
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  const wrappedReason = doc.splitTextToSize(estimate.recommendation.reason, 486);
  doc.text(wrappedReason.slice(0, 3), margin + 12, y + 36);
  y += 86;

  // Workload summary
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("1. Workload Profile", margin, y);
  y += 16;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(
    `Users: ${estimate.input.users}   |   Storage: ${estimate.input.storageGb} GB   |   Egress: ${estimate.input.dataOutGb} GB   |   Peak Load: ${estimate.elasticity.peakRps} req/s`,
    margin,
    y
  );
  y += 14;
  doc.text(
    `OS Control: ${estimate.input.needsOsControl ? "Required" : "Not Required"}   |   Data on Campus: ${estimate.input.dataMustStayOnCampus ? "Yes" : "No"}   |   Selected IaaS Tier: ${estimate.input.iaasTier.toUpperCase()}`,
    margin,
    y
  );
  y += 22;

  // Cost comparison table
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("2. 30-Day Monthly Cost Comparison (ABES Cloud Rate Card)", margin, y);
  y += 16;

  doc.setFontSize(9.5);
  doc.setFillColor(241, 245, 249);
  doc.rect(margin, y - 10, 510, 18, "F");
  doc.text("Option", margin + 6, y + 2);
  doc.text("Compute", margin + 215, y + 2);
  doc.text("Storage", margin + 305, y + 2);
  doc.text("Transfer", margin + 380, y + 2);
  doc.text("Total / mo", margin + 448, y + 2);
  y += 18;

  doc.setFont("helvetica", "normal");
  for (const row of estimate.monthlyCosts) {
    doc.text(row.optionName.slice(0, 36), margin + 6, y);
    doc.text(inr(row.computeInr), margin + 215, y);
    doc.text(inr(row.storageInr), margin + 305, y);
    doc.text(inr(row.transferInr), margin + 380, y);
    doc.setFont("helvetica", "bold");
    doc.text(inr(row.totalInr), margin + 448, y);
    doc.setFont("helvetica", "normal");
    y += 16;
  }

  y += 14;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("3. Elasticity & Mixed Plan Summary", margin, y);
  y += 16;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(
    `Peak Instances Needed: ${estimate.elasticity.peakInstances}   |   Daily Elastic Instance-Hours: ${estimate.elasticity.dailyElasticInstanceHours} vs Fixed ${estimate.elasticity.dailyFixedPeakInstanceHours}`,
    margin,
    y
  );
  y += 14;
  doc.text(
    `Over-Provisioning Waste Avoided: ${estimate.elasticity.overProvisioningWastePct}%   |   Monthly Savings: ${inr(estimate.elasticity.monthlyMoneySavedInr)}`,
    margin,
    y
  );
  y += 14;
  doc.text(
    `Optimal Mixed Plan: ${estimate.mixedPlan.optimalReservedInstances} Reserved Base VMs + On-Demand Burst = ${inr(estimate.mixedPlan.totalMonthlyInr)}/mo`,
    margin,
    y
  );
  y += 14;
  doc.text(
    `On-Premise Break-Even Month vs ${estimate.breakEven.cloudMonthlyBaselineName}: ${
      estimate.breakEven.breakEvenMonth
        ? `Month ${estimate.breakEven.breakEvenMonth}`
        : "> 48 months (Cloud stays cheaper)"
    }`,
    margin,
    y
  );
  y += 22;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text(
    `4. SLA Breach Hours Caused by ${estimate.systemParameters.scaleUpDelayHours}h Scale-Up Delay (${estimate.elasticity.slaBreachCount} hours)`,
    margin,
    y
  );
  y += 16;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  if (estimate.elasticity.slaBreachHours.length === 0) {
    doc.text("No SLA breaches detected across the 24-hour curve.", margin, y);
  } else {
    for (const breach of estimate.elasticity.slaBreachHours.slice(0, 8)) {
      doc.text(
        `- Hour ${String(breach.hour).padStart(2, "0")}:00 — ${breach.rps} req/s (Active: ${breach.activeInstances}, Needed: ${breach.neededInstances})`,
        margin,
        y
      );
      y += 14;
    }
  }

  const safeSlug = estimate.input.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  doc.save(`cloudwise-${safeSlug || "report"}.pdf`);
}
