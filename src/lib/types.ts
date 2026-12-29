import type { IaasTierId } from "@/config/cloudwise.config";

export type ServiceModel = "IaaS" | "PaaS" | "SaaS";
export type DeploymentModel = "Public" | "Private" | "Hybrid" | "Community";

export interface WorkloadInput {
  name: string;
  users: number;
  /** 24 hourly request-per-second values (hour 0 to hour 23) */
  trafficCurve: number[];
  storageGb: number;
  dataOutGb: number;
  needsOsControl: boolean;
  dataMustStayOnCampus: boolean;
  /** Optional unit-1 institutional indicator for multi-college shared services */
  isSharedCampusConsortium?: boolean;
  iaasTier: IaasTierId;
  presetId?: string;
}

export interface CostLineItem {
  id: string;
  optionName: string;
  category: "IaaS" | "PaaS" | "SaaS" | "On-Premise" | "Mixed";
  computeInr: number;
  storageInr: number;
  transferInr: number;
  totalInr: number;
  notes: string;
}

export interface HourlyElasticityPoint {
  hour: number;
  rps: number;
  neededInstances: number;
  activeInstances: number;
  fixedPeakInstances: number;
  effectiveCapacityRps: number;
  slaBreach: boolean;
  breachDeficitInstances: number;
}

export interface SlaBreachEvent {
  hour: number;
  rps: number;
  neededInstances: number;
  activeInstances: number;
  reason: string;
}

export interface ElasticitySummary {
  instanceLabel: string;
  instanceCapacityRps: number;
  effectiveCapacityPerInstanceRps: number;
  hourlyRateInr: number;
  peakRps: number;
  avgRps: number;
  peakInstances: number;
  dailyElasticInstanceHours: number;
  dailyFixedPeakInstanceHours: number;
  overProvisioningWastePct: number;
  monthlyMoneySavedInr: number;
  slaBreachCount: number;
  slaBreachHours: SlaBreachEvent[];
  hourlySeries: HourlyElasticityPoint[];
}

export interface MixedPlanResult {
  vmTier: IaasTierId;
  optimalReservedInstances: number;
  reservedBaseComputeInr: number;
  onDemandBurstComputeInr: number;
  storageInr: number;
  transferInr: number;
  totalMonthlyInr: number;
  savingsVsOnDemandInr: number;
  savingsVsFullReservedInr: number;
}

export interface BreakEvenPoint {
  month: number;
  onPremiseCumulativeInr: number;
  cloudCumulativeInr: number;
}

export interface BreakEvenAnalysis {
  onPremServersNeeded: number;
  onPremUpfrontCapexInr: number;
  onPremMonthlyUpkeepInr: number;
  cloudMonthlyBaselineName: string;
  cloudMonthlyCostInr: number;
  breakEvenMonth: number | null;
  points: BreakEvenPoint[];
}

export interface RecommendationResult {
  serviceModel: ServiceModel;
  deploymentModel: DeploymentModel;
  serviceRuleId: string;
  deploymentRuleId: string;
  reason: string;
  triggeredSignals: string[];
}

export interface EstimateResponse {
  input: WorkloadInput;
  recommendation: RecommendationResult;
  monthlyCosts: CostLineItem[];
  elasticity: ElasticitySummary;
  paasElasticity: ElasticitySummary;
  mixedPlan: MixedPlanResult;
  breakEven: BreakEvenAnalysis;
  systemParameters: {
    targetUtilisationPct: number;
    minInstances: number;
    scaleUpDelayHours: number;
    daysPerMonth: number;
  };
}

export interface SavedScenario {
  id: string;
  createdAt: string;
  input: WorkloadInput;
  estimate: EstimateResponse;
}
