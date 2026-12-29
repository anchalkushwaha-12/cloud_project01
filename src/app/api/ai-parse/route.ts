import { NextResponse } from "next/server";
import { validateWorkloadInput } from "@/lib/cloudwise-engine";
import { WORKLOAD_PRESETS } from "@/lib/presets";
import type { WorkloadInput } from "@/lib/types";

function parseWithHeuristic(description: string): WorkloadInput {
  const lower = description.toLowerCase();

  let base = { ...WORKLOAD_PRESETS[0].input };
  if (lower.includes("food") || lower.includes("delivery") || lower.includes("restaurant")) {
    base = { ...WORKLOAD_PRESETS[1].input };
  } else if (lower.includes("saas") || lower.includes("edtech") || lower.includes("startup")) {
    base = { ...WORKLOAD_PRESETS[2].input };
  } else if (lower.includes("ml") || lower.includes("gpu") || lower.includes("kernel") || lower.includes("linux")) {
    base = { ...WORKLOAD_PRESETS[3].input };
  }

  const usersMatch = lower.match(/(\d[\d,]*)\s*(?:users?|students?|members?|customers?)/);
  const storageMatch = lower.match(/(\d+(?:\.\d+)?)\s*gb\s*(?:of\s*)?(?:storage|disk|db)/);
  const transferMatch = lower.match(/(\d+(?:\.\d+)?)\s*gb\s*(?:of\s*)?(?:egress|transfer|bandwidth|out)/);
  const peakMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:req\/s|rps|requests)/);

  const users = usersMatch ? Number(usersMatch[1].replaceAll(",", "")) : base.users;
  const storageGb = storageMatch ? Number(storageMatch[1]) : base.storageGb;
  const dataOutGb = transferMatch ? Number(transferMatch[1]) : base.dataOutGb;

  let trafficCurve = [...base.trafficCurve];
  if (peakMatch) {
    const requestedPeak = Math.max(10, Number(peakMatch[1]));
    const currentPeak = Math.max(...trafficCurve);
    const scale = currentPeak > 0 ? requestedPeak / currentPeak : 1;
    trafficCurve = trafficCurve.map((v) => Math.max(5, Math.round(v * scale)));
  }

  const needsOsControl =
    lower.includes("os control") ||
    lower.includes("root access") ||
    lower.includes("kernel") ||
    lower.includes("custom runtime")
      ? true
      : lower.includes("no os") || lower.includes("managed")
      ? false
      : base.needsOsControl;

  const dataMustStayOnCampus =
    lower.includes("on campus") ||
    lower.includes("on-campus") ||
    lower.includes("campus residency") ||
    lower.includes("local campus") ||
    lower.includes("stay private")
      ? true
      : lower.includes("public cloud")
      ? false
      : base.dataMustStayOnCampus;

  const iaasTier =
    lower.includes("large") || (peakMatch && Number(peakMatch[1]) >= 600)
      ? "large"
      : lower.includes("small")
      ? "small"
      : "medium";

  const trimmedTitle = description.trim().split(/[.!?]/)[0].slice(0, 48).trim();

  return {
    name: trimmedTitle.length >= 4 ? trimmedTitle : base.name,
    users,
    trafficCurve,
    storageGb,
    dataOutGb,
    needsOsControl,
    dataMustStayOnCampus,
    isSharedCampusConsortium: lower.includes("consortium") || lower.includes("shared university"),
    iaasTier,
  };
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { description?: unknown };
    const description =
      typeof body?.description === "string" ? body.description.trim() : "";

    if (description.length < 5) {
      return NextResponse.json(
        { error: "Please enter at least 5 characters describing your workload." },
        { status: 400 }
      );
    }

    const hfKey = process.env.HUGGINGFACE_API_KEY?.trim();
    const modelId = process.env.HF_MODEL_ID?.trim() || "Qwen/Qwen2.5-7B-Instruct";

    if (hfKey) {
      try {
        const prompt = `Extract a JSON workload object with keys: name (string), users (number), trafficCurve (array of 24 hourly req/s integers), storageGb (number), dataOutGb (number), needsOsControl (boolean), dataMustStayOnCampus (boolean), iaasTier ("small"|"medium"|"large"). Output ONLY raw JSON. Description: "${description}"`;

        const hfRes = await fetch(
          `https://router.huggingface.co/v1/chat/completions`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${hfKey}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              model: modelId,
              messages: [{ role: "user", content: prompt }],
              temperature: 0.1,
              max_tokens: 400,
            }),
          }
        );

        if (hfRes.ok) {
          const data = await hfRes.json();
          const content: string = data?.choices?.[0]?.message?.content ?? "";
          const jsonMatch = content.match(/\{[\s\S]*\}/);
          if (jsonMatch) {
            const parsed = JSON.parse(jsonMatch[0]);
            const checked = validateWorkloadInput(parsed);
            if (checked.valid && checked.normalized) {
              return NextResponse.json({
                mode: `huggingface (${modelId})`,
                workload: checked.normalized,
              });
            }
          }
        }
      } catch {
        // Fall through cleanly to local parser if HF API rate-limits or returns unparseable text
      }
    }

    return NextResponse.json({
      mode: "rule-based-nlp-fallback",
      workload: parseWithHeuristic(description),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to parse prompt";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
