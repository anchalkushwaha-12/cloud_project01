import {
  ABES_RATE_CARD,
  SYSTEM_PARAMETERS,
  type IaasTierId,
} from "@/config/cloudwise.config";
import type {
  BreakEvenAnalysis,
  BreakEvenPoint,
  CostLineItem,
  DeploymentModel,
  ElasticitySummary,
  EstimateResponse,
  HourlyElasticityPoint,
  MixedPlanResult,
  RecommendationResult,
  ServiceModel,
  SlaBreachEvent,
  WorkloadInput,
} from "./types";

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function validateWorkloadInput(raw: unknown): {
  valid: boolean;
  errors: string[];
  normalized?: WorkloadInput;
} {
  const errors: string[] = [];
  if (!raw || typeof raw !== "object") {
    return { valid: false, errors: ["Request body must be a JSON object."] };
  }

  const body = raw as Record<string, unknown>;
  const name =
    typeof body.name === "string" && body.name.trim().length > 0
      ? body.name.trim().slice(0, 100)
      : "Untitled Workload";

  const users = Number(body.users);
  if (!Number.isFinite(users) || users < 1 || users > 1_000_000) {
    errors.push("users must be a number between 1 and 1,000,000.");
  }

  if (!Array.isArray(body.trafficCurve) || body.trafficCurve.length !== 24) {
    errors.push("trafficCurve must be an array of exactly 24 hourly RPS numbers.");
  }
  const trafficCurve: number[] = Array.isArray(body.trafficCurve)
    ? body.trafficCurve.map((val, idx) => {
        const num = Number(val);
        if (!Number.isFinite(num) || num < 0 || num > 1_000_000) {
          errors.push(`trafficCurve[${idx}] must be a finite number >= 0.`);
          return 0;
        }
        return num;
      })
    : new Array(24).fill(0);

  const storageGb = Number(body.storageGb ?? 0);
  if (!Number.isFinite(storageGb) || storageGb < 0 || storageGb > 1_000_000) {
    errors.push("storageGb must be a finite number >= 0.");
  }

  const dataOutGb = Number(body.dataOutGb ?? 0);
  if (!Number.isFinite(dataOutGb) || dataOutGb < 0 || dataOutGb > 1_000_000) {
    errors.push("dataOutGb must be a finite number >= 0.");
  }

  const needsOsControl = Boolean(body.needsOsControl);
  const dataMustStayOnCampus = Boolean(body.dataMustStayOnCampus);
  const isSharedCampusConsortium = Boolean(body.isSharedCampusConsortium);

  const tierCandidate =
    typeof body.iaasTier === "string" ? body.iaasTier.toLowerCase() : "medium";
  const iaasTier: IaasTierId =
    tierCandidate === "small" || tierCandidate === "medium" || tierCandidate === "large"
      ? tierCandidate
      : "medium";

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: [],
    normalized: {
      name,
      users: Math.round(users),
      trafficCurve,
      storageGb,
      dataOutGb,
      needsOsControl,
      dataMustStayOnCampus,
      isSharedCampusConsortium,
      iaasTier,
      presetId: typeof body.presetId === "string" ? body.presetId : undefined,
    },
  };
}

/**
 * Simulates 24-hour elastic scaling using Page 1 system parameters:
 * - Instances needed = ceil(rps / (capacity * targetUtilisation)), clamped >= minInstances
 * - Scale-up delay = 1 hour: a newly launched instance only serves traffic starting the next hour.
 */
export function simulate24HourElasticity(
  trafficCurve: number[],
  instanceCapacityRps: number,
  hourlyRateInr: number,
  instanceLabel: string
): ElasticitySummary {
  const { targetUtilisation, minInstances, scaleUpDelayHours, daysPerMonth } =
    SYSTEM_PARAMETERS;

  const effectiveCapacity = instanceCapacityRps * targetUtilisation;
  const neededByHour = trafficCurve.map((rps) =>
    Math.max(minInstances, Math.ceil(rps / effectiveCapacity))
  );

  const peakInstances = Math.max(...neededByHour);
  const peakRps = Math.max(...trafficCurve);
  const avgRps = round2(
    trafficCurve.reduce((sum, v) => sum + v, 0) / trafficCurve.length
  );

  // Schedule of instances that become ready at each hour due to scale-up delay.
  // Hour 0 begins warmed up at hour 0's overnight baseline; subsequent increases
  // only become active after `scaleUpDelayHours`.
  const readyByHour = new Array<number>(24).fill(neededByHour[0]);
  const hourlySeries: HourlyElasticityPoint[] = [];
  const slaBreachHours: SlaBreachEvent[] = [];

  for (let h = 0; h < 24; h++) {
    const needed = neededByHour[h];
    // Scale-down happens promptly, while upward capacity is capped at what finished booting.
    const availableBeforeStep = h === 0 ? needed : readyByHour[h];
    const active = Math.min(needed, availableBeforeStep);

    // If we need more than currently active, trigger scale-up; ready after `scaleUpDelayHours`.
    if (needed > availableBeforeStep) {
      const targetReadyHour = h + scaleUpDelayHours;
      for (let future = targetReadyHour; future < 24; future++) {
        readyByHour[future] = Math.max(readyByHour[future], needed);
      }
    } else if (needed < availableBeforeStep) {
      for (let future = h + 1; future < 24; future++) {
        readyByHour[future] = Math.min(readyByHour[future], needed);
      }
    }

    const slaBreach = active < needed;
    const deficit = Math.max(0, needed - active);

    if (slaBreach) {
      slaBreachHours.push({
        hour: h,
        rps: trafficCurve[h],
        neededInstances: needed,
        activeInstances: active,
        reason: `Traffic jumped to ${trafficCurve[h]} req/s (needs ${needed} instances), but only ${active} active due to ${scaleUpDelayHours}h scale-up delay.`,
      });
    }

    hourlySeries.push({
      hour: h,
      rps: trafficCurve[h],
      neededInstances: needed,
      activeInstances: active,
      fixedPeakInstances: peakInstances,
      effectiveCapacityRps: round2(active * effectiveCapacity),
      slaBreach,
      breachDeficitInstances: deficit,
    });
  }

  const dailyElasticInstanceHours = neededByHour.reduce((s, n) => s + n, 0);
  const dailyFixedPeakInstanceHours = peakInstances * 24;

  const overProvisioningWastePct =
    dailyFixedPeakInstanceHours > 0
      ? round2(
          ((dailyFixedPeakInstanceHours - dailyElasticInstanceHours) /
            dailyFixedPeakInstanceHours) *
            100
        )
      : 0;

  const monthlyMoneySavedInr = round2(
    (dailyFixedPeakInstanceHours - dailyElasticInstanceHours) *
      daysPerMonth *
      hourlyRateInr
  );

  return {
    instanceLabel,
    instanceCapacityRps,
    effectiveCapacityPerInstanceRps: round2(effectiveCapacity),
    hourlyRateInr,
    peakRps,
    avgRps,
    peakInstances,
    dailyElasticInstanceHours,
    dailyFixedPeakInstanceHours,
    overProvisioningWastePct,
    monthlyMoneySavedInr,
    slaBreachCount: slaBreachHours.length,
    slaBreachHours,
    hourlySeries,
  };
}

/**
 * Bonus Feature: Mixed Plan Optimizer
 * Finds the exact integer count `r` (0..peakInstances) of Reserved IaaS instances
 * for base load + On-Demand IaaS instances for bursts that minimizes monthly compute cost.
 */
export function computeOptimalMixedPlan(
  hourlySeries: HourlyElasticityPoint[],
  vmTier: IaasTierId,
  storageInr: number,
  transferInr: number,
  onDemandComputeInr: number,
  fullReservedComputeInr: number
): MixedPlanResult {
  const vm = ABES_RATE_CARD.iaasTiers[vmTier];
  const { daysPerMonth } = SYSTEM_PARAMETERS;
  const { discountFraction, billedHoursPerMonth } = ABES_RATE_CARD.reservedIaas;

  const peakInstances = Math.max(...hourlySeries.map((p) => p.neededInstances));
  const reservedHourlyRate = vm.hourlyRateInr * (1 - discountFraction);

  let bestReserved = 0;
  let bestReservedCompute = 0;
  let bestBurstCompute = Infinity;
  let bestTotalCompute = Infinity;

  for (let r = 0; r <= peakInstances; r++) {
    const reservedCompute = r * billedHoursPerMonth * reservedHourlyRate;
    const dailyBurstInstanceHours = hourlySeries.reduce(
      (sum, point) => sum + Math.max(0, point.neededInstances - r),
      0
    );
    const burstCompute = dailyBurstInstanceHours * daysPerMonth * vm.hourlyRateInr;
    const totalCompute = reservedCompute + burstCompute;

    if (totalCompute < bestTotalCompute) {
      bestTotalCompute = totalCompute;
      bestReserved = r;
      bestReservedCompute = reservedCompute;
      bestBurstCompute = burstCompute;
    }
  }

  return {
    vmTier,
    optimalReservedInstances: bestReserved,
    reservedBaseComputeInr: round2(bestReservedCompute),
    onDemandBurstComputeInr: round2(bestBurstCompute),
    storageInr: round2(storageInr),
    transferInr: round2(transferInr),
    totalMonthlyInr: round2(bestTotalCompute + storageInr + transferInr),
    savingsVsOnDemandInr: round2(onDemandComputeInr - bestTotalCompute),
    savingsVsFullReservedInr: round2(fullReservedComputeInr - bestTotalCompute),
  };
}

/**
 * Bonus Feature: Break-even analysis comparing cumulative On-Premise expenditure
 * against the recommended/cheapest cloud monthly spend across months 1..48.
 */
export function computeBreakEvenAnalysis(
  peakRps: number,
  storageInr: number,
  transferInr: number,
  cloudOptions: CostLineItem[]
): BreakEvenAnalysis {
  const { targetUtilisation, minInstances } = SYSTEM_PARAMETERS;
  const onPrem = ABES_RATE_CARD.onPremise;
  const serversNeeded = Math.max(
    minInstances,
    Math.ceil(peakRps / (onPrem.capacityRps * targetUtilisation))
  );

  const upfrontCapex = serversNeeded * onPrem.oneTimeCapexInr;
  const monthlyUpkeep = serversNeeded * onPrem.monthlyPowerAndUpkeepInr;

  const cloudChoices = cloudOptions.filter(
    (c) => c.category !== "On-Premise" && c.category !== "Mixed"
  );
  const cheapestCloud = cloudChoices.reduce((min, cur) =>
    cur.totalInr < min.totalInr ? cur : min
  );

  const points: BreakEvenPoint[] = [];
  let breakEvenMonth: number | null = null;

  for (let month = 1; month <= 48; month++) {
    const onPremCumulative = round2(
      upfrontCapex + month * (monthlyUpkeep + storageInr + transferInr)
    );
    const cloudCumulative = round2(month * cheapestCloud.totalInr);

    if (breakEvenMonth === null && onPremCumulative <= cloudCumulative) {
      breakEvenMonth = month;
    }

    points.push({
      month,
      onPremiseCumulativeInr: onPremCumulative,
      cloudCumulativeInr: cloudCumulative,
    });
  }

  return {
    onPremServersNeeded: serversNeeded,
    onPremUpfrontCapexInr: round2(upfrontCapex),
    onPremMonthlyUpkeepInr: round2(monthlyUpkeep),
    cloudMonthlyBaselineName: cheapestCloud.optionName,
    cloudMonthlyCostInr: cheapestCloud.totalInr,
    breakEvenMonth,
    points,
  };
}

/**
 * Deterministic Recommendation Engine (every rule documented on /how-we-decide)
 */
export function recommendArchitecture(
  input: WorkloadInput,
  costs: CostLineItem[],
  elasticity: ElasticitySummary
): RecommendationResult {
  const peakToAvgRatio =
    elasticity.avgRps > 0 ? round2(elasticity.peakRps / elasticity.avgRps) : 1;

  // 1. Deployment Model Decision Rules (D1 -> D4)
  let deploymentModel: DeploymentModel = "Public";
  let deploymentRuleId = "D4";
  let deploymentReason =
    "No campus data-residency lock was requested, so Public Cloud maximizes elasticity and eliminates idle overhead.";

  const signals: string[] = [];
  if (input.dataMustStayOnCampus) signals.push("Data must stay on campus");
  if (input.needsOsControl) signals.push("OS-level control required");
  if (input.isSharedCampusConsortium) signals.push("Shared multi-institution consortium");
  signals.push(`Peak-to-avg traffic ratio ${peakToAvgRatio}x`);

  if (input.dataMustStayOnCampus && (peakToAvgRatio >= 2.0 || input.dataOutGb >= 200)) {
    deploymentModel = "Hybrid";
    deploymentRuleId = "D1";
    deploymentReason = `Sensitive data must remain on campus while traffic exhibits high burstiness (${peakToAvgRatio}x peak-to-average) or external egress (${input.dataOutGb} GB); Hybrid Cloud keeps core data private on campus and bursts stateless compute to the public cloud.`;
  } else if (input.dataMustStayOnCampus) {
    deploymentModel = "Private";
    deploymentRuleId = "D2";
    deploymentReason = `Data must remain on campus and traffic is relatively steady (${peakToAvgRatio}x ratio); a Private Cloud keeps all data and compute within institutional infrastructure.`;
  } else if (input.isSharedCampusConsortium) {
    deploymentModel = "Community";
    deploymentRuleId = "D3";
    deploymentReason =
      "Workload serves a shared academic/consortium group with common compliance needs, fitting a Community Cloud deployment.";
  }

  // 2. Service Model Decision Rules (S1 -> S4)
  const onDemandIaas = costs.find((c) => c.id === "iaas-on-demand")!;
  const paas = costs.find((c) => c.id === "paas")!;
  const saas = costs.find((c) => c.id === "saas")!;

  let serviceModel: ServiceModel = "PaaS";
  let serviceRuleId = "S2";
  let serviceReason = "";

  if (input.needsOsControl) {
    serviceModel = "IaaS";
    serviceRuleId = "S1";
    serviceReason =
      "OS-level control (custom kernel, OS packages, or VM tuning) is required, which only IaaS provides.";
  } else if (
    saas.totalInr <= paas.totalInr &&
    saas.totalInr <= onDemandIaas.totalInr &&
    input.users <= 300
  ) {
    serviceModel = "SaaS";
    serviceRuleId = "S2";
    serviceReason = `With ${input.users} users and no OS-control requirement, SaaS (₹${saas.totalInr.toLocaleString("en-IN")}/mo) is the lowest-cost option with zero infrastructure management.`;
  } else if (paas.totalInr <= onDemandIaas.totalInr) {
    serviceModel = "PaaS";
    serviceRuleId = "S3";
    serviceReason = `Without OS-control constraints, PaaS (₹${paas.totalInr.toLocaleString("en-IN")}/mo, ₹6/hr @ 150 req/s) costs less than or equal to on-demand IaaS (₹${onDemandIaas.totalInr.toLocaleString("en-IN")}/mo) while removing server patching overhead.`;
  } else {
    serviceModel = "IaaS";
    serviceRuleId = "S4";
    serviceReason = `On-demand IaaS (₹${onDemandIaas.totalInr.toLocaleString("en-IN")}/mo) edges out PaaS (₹${paas.totalInr.toLocaleString("en-IN")}/mo) for this traffic profile while still supporting elastic VM scaling.`;
  }

  return {
    serviceModel,
    deploymentModel,
    serviceRuleId,
    deploymentRuleId,
    reason: `${serviceReason} ${deploymentReason}`,
    triggeredSignals: signals,
  };
}

export function estimateWorkload(input: WorkloadInput): EstimateResponse {
  const { daysPerMonth, hoursPerMonth, targetUtilisation, minInstances } =
    SYSTEM_PARAMETERS;

  const vm = ABES_RATE_CARD.iaasTiers[input.iaasTier];
  const storageInr = round2(input.storageGb * ABES_RATE_CARD.storageMonthlyPerGbInr);
  const transferInr = round2(input.dataOutGb * ABES_RATE_CARD.dataTransferOutPerGbInr);

  // 1. Elasticity simulations (IaaS selected VM tier & PaaS)
  const iaasElasticity = simulate24HourElasticity(
    input.trafficCurve,
    vm.capacityRps,
    vm.hourlyRateInr,
    `${vm.label} (${vm.specs})`
  );

  const paasElasticity = simulate24HourElasticity(
    input.trafficCurve,
    ABES_RATE_CARD.paas.capacityRps,
    ABES_RATE_CARD.paas.hourlyRateInr,
    ABES_RATE_CARD.paas.label
  );

  // 2. Monthly Cost Comparison (30-day month)
  const onDemandIaasCompute = round2(
    iaasElasticity.dailyElasticInstanceHours * daysPerMonth * vm.hourlyRateInr
  );

  const reservedHourlyRate =
    vm.hourlyRateInr * (1 - ABES_RATE_CARD.reservedIaas.discountFraction);
  const reservedIaasCompute = round2(
    iaasElasticity.peakInstances *
      ABES_RATE_CARD.reservedIaas.billedHoursPerMonth *
      reservedHourlyRate
  );

  const paasCompute = round2(
    paasElasticity.dailyElasticInstanceHours *
      daysPerMonth *
      ABES_RATE_CARD.paas.hourlyRateInr
  );

  const saasCompute = round2(input.users * ABES_RATE_CARD.saas.monthlyPerUserInr);

  const onPrem = ABES_RATE_CARD.onPremise;
  const onPremServers = Math.max(
    minInstances,
    Math.ceil(iaasElasticity.peakRps / (onPrem.capacityRps * targetUtilisation))
  );
  const onPremCompute = round2(
    onPremServers *
      (onPrem.oneTimeCapexInr / onPrem.amortizationMonths +
        onPrem.monthlyPowerAndUpkeepInr)
  );

  const mixedPlan = computeOptimalMixedPlan(
    iaasElasticity.hourlySeries,
    input.iaasTier,
    storageInr,
    transferInr,
    onDemandIaasCompute,
    reservedIaasCompute
  );

  const monthlyCosts: CostLineItem[] = [
    {
      id: "iaas-on-demand",
      optionName: `On-Demand ${vm.label}`,
      category: "IaaS",
      computeInr: onDemandIaasCompute,
      storageInr,
      transferInr,
      totalInr: round2(onDemandIaasCompute + storageInr + transferInr),
      notes: `${iaasElasticity.dailyElasticInstanceHours} instance-hrs/day × 30d × ₹${vm.hourlyRateInr}/hr`,
    },
    {
      id: "iaas-reserved",
      optionName: `Reserved ${vm.label} (40% off)`,
      category: "IaaS",
      computeInr: reservedIaasCompute,
      storageInr,
      transferInr,
      totalInr: round2(reservedIaasCompute + storageInr + transferInr),
      notes: `${iaasElasticity.peakInstances} peak VMs × ${hoursPerMonth}h × ₹${round2(reservedHourlyRate)}/hr`,
    },
    {
      id: "iaas-mixed",
      optionName: `Mixed Plan (${mixedPlan.optimalReservedInstances} Reserved + Burst)`,
      category: "Mixed",
      computeInr: round2(
        mixedPlan.reservedBaseComputeInr + mixedPlan.onDemandBurstComputeInr
      ),
      storageInr,
      transferInr,
      totalInr: mixedPlan.totalMonthlyInr,
      notes: `Optimal base of ${mixedPlan.optimalReservedInstances} reserved VMs + on-demand peak burst`,
    },
    {
      id: "paas",
      optionName: ABES_RATE_CARD.paas.label,
      category: "PaaS",
      computeInr: paasCompute,
      storageInr,
      transferInr,
      totalInr: round2(paasCompute + storageInr + transferInr),
      notes: `${paasElasticity.dailyElasticInstanceHours} instance-hrs/day × 30d × ₹${ABES_RATE_CARD.paas.hourlyRateInr}/hr`,
    },
    {
      id: "saas",
      optionName: ABES_RATE_CARD.saas.label,
      category: "SaaS",
      computeInr: saasCompute,
      storageInr,
      transferInr,
      totalInr: round2(saasCompute + storageInr + transferInr),
      notes: `${input.users.toLocaleString("en-IN")} users × ₹${ABES_RATE_CARD.saas.monthlyPerUserInr}/user/mo`,
    },
    {
      id: "on-premise",
      optionName: `On-Premise (${onPremServers}× Server)`,
      category: "On-Premise",
      computeInr: onPremCompute,
      storageInr,
      transferInr,
      totalInr: round2(onPremCompute + storageInr + transferInr),
      notes: `${onPremServers} server(s): ₹2,40,000/36m CapEx + ₹3,000/mo power & upkeep`,
    },
  ];

  const recommendation = recommendArchitecture(input, monthlyCosts, iaasElasticity);
  const breakEven = computeBreakEvenAnalysis(
    iaasElasticity.peakRps,
    storageInr,
    transferInr,
    monthlyCosts
  );

  return {
    input,
    recommendation,
    monthlyCosts,
    elasticity: iaasElasticity,
    paasElasticity,
    mixedPlan,
    breakEven,
    systemParameters: {
      targetUtilisationPct: Math.round(SYSTEM_PARAMETERS.targetUtilisation * 100),
      minInstances: SYSTEM_PARAMETERS.minInstances,
      scaleUpDelayHours: SYSTEM_PARAMETERS.scaleUpDelayHours,
      daysPerMonth: SYSTEM_PARAMETERS.daysPerMonth,
    },
  };
}
