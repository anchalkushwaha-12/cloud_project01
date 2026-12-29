import { NextResponse } from "next/server";
import { validateWorkloadInput } from "@/lib/cloudwise-engine";
import { listScenarios, saveScenario } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const scenarios = await listScenarios();
    return NextResponse.json({ scenarios }, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load saved scenarios.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const validation = validateWorkloadInput(body);
    if (!validation.valid || !validation.normalized) {
      return NextResponse.json(
        { error: "Invalid scenario payload", details: validation.errors },
        { status: 400 }
      );
    }

    const saved = await saveScenario(validation.normalized);
    return NextResponse.json(saved, { status: 201 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to save scenario.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
