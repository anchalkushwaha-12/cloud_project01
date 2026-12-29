import { NextResponse } from "next/server";
import { getScenarioById } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const scenario = await getScenarioById(id);
    if (!scenario) {
      return NextResponse.json(
        { error: `Scenario '${id}' not found.` },
        { status: 404 }
      );
    }
    return NextResponse.json(scenario, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to fetch scenario.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
