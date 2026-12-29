/**
 * CloudWise Single Source of Truth Configuration
 * Problem 2 · Fundamental Cloud Computing (25VA302) · Cloud Hackathon 2026
 *
 * Every system parameter and ABES Cloud rate card value from Page 1 lives here
 * so any parameter can be updated in one place during live evaluation.
 */

export const STUDENT_INFO = {
  fullName: "Anchal Kushwah",
  rollNo: process.env.STUDENT_ROLL_NO || "2500320100191",
  section: "CSE 12",
  problemNumber: Number(process.env.PROBLEM_NUMBER || 2),
  problemTitle: "CloudWise",
} as const;

export const SYSTEM_PARAMETERS = {
  /** Target CPU/throughput utilisation per instance (0.70 = 70%) */
  targetUtilisation: 0.7,
  /** Minimum running instances at every hour of the day */
  minInstances: 1,
  /** Hours required before a newly launched instance begins serving traffic */
  scaleUpDelayHours: 1,
  /** Standard billing month length */
  daysPerMonth: 30,
  hoursPerDay: 24,
  hoursPerMonth: 720,
} as const;

export type IaasTierId = "small" | "medium" | "large";

export interface IaasTierSpec {
  id: IaasTierId;
  label: string;
  specs: string;
  hourlyRateInr: number;
  capacityRps: number;
}

export const ABES_RATE_CARD = {
  currency: "INR",
  currencySymbol: "₹",
  iaasTiers: {
    small: {
      id: "small",
      label: "IaaS VM Small",
      specs: "2 vCPU, 4 GB RAM",
      hourlyRateInr: 4,
      capacityRps: 100,
    },
    medium: {
      id: "medium",
      label: "IaaS VM Medium",
      specs: "4 vCPU, 8 GB RAM",
      hourlyRateInr: 8,
      capacityRps: 200,
    },
    large: {
      id: "large",
      label: "IaaS VM Large",
      specs: "8 vCPU, 16 GB RAM",
      hourlyRateInr: 16,
      capacityRps: 400,
    },
  } satisfies Record<IaasTierId, IaasTierSpec>,
  reservedIaas: {
    discountFraction: 0.4, // 40% off on-demand rate
    billedHoursPerMonth: 720, // charged for all 720 hours of the month
  },
  paas: {
    label: "PaaS App Instance",
    hourlyRateInr: 6,
    capacityRps: 150,
  },
  saas: {
    label: "SaaS Subscription",
    monthlyPerUserInr: 150,
    capacityRps: Infinity,
  },
  onPremise: {
    label: "On-Premise Server (= VM Large)",
    oneTimeCapexInr: 240000,
    amortizationMonths: 36,
    monthlyPowerAndUpkeepInr: 3000,
    capacityRps: 400,
  },
  storageMonthlyPerGbInr: 2,
  dataTransferOutPerGbInr: 5,
} as const;
