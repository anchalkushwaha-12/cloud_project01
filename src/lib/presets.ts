import type { WorkloadInput } from "./types";

export interface WorkloadPreset {
  id: string;
  label: string;
  badge: string;
  description: string;
  input: WorkloadInput;
}

export const WORKLOAD_PRESETS: WorkloadPreset[] = [
  {
    id: "college-erp",
    label: "College ERP",
    badge: "Campus Hybrid",
    description:
      "ABES student portal with 9 AM–4 PM lecture spikes, exam attendance sync, and strict on-campus database residency.",
    input: {
      name: "ABES College ERP Portal",
      presetId: "college-erp",
      users: 2400,
      trafficCurve: [
        15, 12, 10, 10, 14, 22, 48, 120, 290, 440, 510, 480,
        360, 430, 470, 410, 310, 210, 145, 110, 85, 60, 38, 22,
      ],
      storageGb: 350,
      dataOutGb: 220,
      needsOsControl: false,
      dataMustStayOnCampus: true,
      isSharedCampusConsortium: false,
      iaasTier: "medium",
    },
  },
  {
    id: "food-delivery",
    label: "Food Delivery",
    badge: "Dual Peak Burst",
    description:
      "Campus & Ghaziabad hyperlocal food delivery app with steep lunch (12–2 PM) and dinner (7–10 PM) traffic surges.",
    input: {
      name: "HostelBite Food Delivery",
      presetId: "food-delivery",
      users: 1500,
      trafficCurve: [
        30, 20, 15, 12, 12, 18, 35, 75, 130, 155, 220, 460,
        620, 540, 260, 180, 210, 290, 520, 740, 690, 430, 190, 75,
      ],
      storageGb: 180,
      dataOutGb: 450,
      needsOsControl: false,
      dataMustStayOnCampus: false,
      isSharedCampusConsortium: false,
      iaasTier: "medium",
    },
  },
  {
    id: "edtech-saas",
    label: "EdTech Collaboration",
    badge: "Low-Ops SaaS",
    description:
      "Small 80-member faculty & incubation workspace with modest steady load where managed SaaS beats running VM fleets.",
    input: {
      name: "ABES Incubation Portal",
      presetId: "edtech-saas",
      users: 60,
      trafficCurve: [
        10, 10, 10, 10, 12, 15, 25, 45, 85, 110, 125, 120,
        105, 115, 120, 105, 85, 65, 50, 40, 30, 22, 15, 12,
      ],
      storageGb: 80,
      dataOutGb: 90,
      needsOsControl: false,
      dataMustStayOnCampus: false,
      isSharedCampusConsortium: false,
      iaasTier: "small",
    },
  },
  {
    id: "ml-inference",
    label: "Custom Kernel Lab",
    badge: "OS-Level IaaS",
    description:
      "Computer vision & GPU/container runtime service requiring custom Linux kernel modules and full root access.",
    input: {
      name: "VisionLab Custom Runtime",
      presetId: "ml-inference",
      users: 900,
      trafficCurve: [
        80, 75, 70, 70, 75, 90, 140, 210, 310, 380, 420, 410,
        390, 415, 440, 430, 360, 290, 240, 210, 180, 145, 115, 95,
      ],
      storageGb: 600,
      dataOutGb: 320,
      needsOsControl: true,
      dataMustStayOnCampus: false,
      isSharedCampusConsortium: false,
      iaasTier: "large",
    },
  },
];
