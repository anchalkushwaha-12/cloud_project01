import { NextResponse } from "next/server";
import { estimateWorkload, validateWorkloadInput } from "@/lib/cloudwise-engine";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const validation = validateWorkloadInput(body);

    if (!validation.valid || !validation.normalized) {
      return NextResponse.json(
        {
          error: "Invalid workload input",
          details: validation.errors,
        },
        { status: 400 }
      );
    }

    const result = estimateWorkload(validation.normalized);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid JSON payload";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
