import { execSync } from "node:child_process";
import { NextResponse } from "next/server";
import { STUDENT_INFO } from "@/config/cloudwise.config";

export const dynamic = "force-dynamic";

function resolveCommitSha(): string {
  const envSha =
    process.env.VERCEL_GIT_COMMIT_SHA ||
    process.env.RENDER_GIT_COMMIT ||
    process.env.GITHUB_SHA ||
    process.env.NEXT_PUBLIC_GIT_COMMIT;

  if (envSha && envSha.trim().length > 0) {
    return envSha.trim().slice(0, 7);
  }

  try {
    const sha = execSync("git rev-parse --short HEAD", {
      stdio: ["ignore", "pipe", "ignore"],
    })
      .toString()
      .trim();
    if (sha) return sha.slice(0, 7);
  } catch {
    // Fallback when running outside a git checkout
  }

  return "uncommitted";
}

export async function GET() {
  return NextResponse.json(
    {
      roll_no: STUDENT_INFO.rollNo,
      problem: STUDENT_INFO.problemNumber,
      commit: resolveCommitSha(),
    },
    { status: 200 }
  );
}
