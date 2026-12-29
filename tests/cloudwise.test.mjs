import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";

const PORT = 3199;
const BASE_URL = `http://127.0.0.1:${PORT}`;
let serverProc;

async function waitForServer(timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${BASE_URL}/health`);
      if (res.ok) return;
    } catch {
      // keep polling briefly until next start binds
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error("Timed out waiting for Next.js production server to listen");
}

test.before(async () => {
  const nextBin = path.join(process.cwd(), "node_modules", "next", "dist", "bin", "next");
  serverProc = spawn(process.execPath, [nextBin, "start", "-p", String(PORT)], {
    cwd: process.cwd(),
    stdio: "ignore",
    env: { ...process.env, DATABASE_URL: "" },
  });
  await waitForServer();
});

test.after(async () => {
  if (serverProc && !serverProc.killed) {
    serverProc.kill();
  }
  // Keep repo clean of test artifact data
  await fs.rm(path.join(process.cwd(), ".data"), { recursive: true, force: true });
});

test("GET /health returns mandatory hackathon JSON with roll_no, problem: 2, and commit", async () => {
  const res = await fetch(`${BASE_URL}/health`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.roll_no, "2500320100191");
  assert.equal(body.problem, 2);
  assert.equal(typeof body.commit, "string");
  assert.ok(body.commit.length > 0);
});

test("POST /api/estimate enforces Page 1 parameters, 1h scale-up delay SLA breaches, and cost math", async () => {
  // Small VM capacity = 100 req/s -> 70% = 70 req/s effective per VM.
  // Hour 0: 50 req/s -> 1 VM. Hour 1 spikes to 200 req/s -> needs ceil(200/70) = 3 VMs,
  // but active = 1 due to 1h scale-up delay -> Hour 1 SLA breach!
  const curve = new Array(24).fill(50);
  curve[1] = 200;
  curve[2] = 200;

  const res = await fetch(`${BASE_URL}/api/estimate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Test Food App",
      users: 500,
      trafficCurve: curve,
      storageGb: 100,
      dataOutGb: 50,
      needsOsControl: false,
      dataMustStayOnCampus: false,
      iaasTier: "small",
    }),
  });

  assert.equal(res.status, 200);
  const data = await res.json();

  assert.equal(data.systemParameters.targetUtilisationPct, 70);
  assert.equal(data.systemParameters.minInstances, 1);
  assert.equal(data.systemParameters.scaleUpDelayHours, 1);

  assert.equal(data.elasticity.slaBreachCount, 1);
  assert.equal(data.elasticity.slaBreachHours[0].hour, 1);
  assert.equal(data.elasticity.peakInstances, 3);

  const storageExpected = 100 * 2;
  const transferExpected = 50 * 5;
  assert.equal(data.monthlyCosts.length, 6);
  for (const row of data.monthlyCosts) {
    assert.equal(row.storageInr, storageExpected);
    assert.equal(row.transferInr, transferExpected);
    assert.equal(Number((row.computeInr + row.storageInr + row.transferInr).toFixed(2)), row.totalInr);
  }

  const onDemand = data.monthlyCosts.find((c) => c.id === "iaas-on-demand");
  assert.ok(data.mixedPlan.totalMonthlyInr <= onDemand.totalInr + 0.01);
});

test("POST /api/estimate rejects malformed payload with 400", async () => {
  const res = await fetch(`${BASE_URL}/api/estimate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "Bad", users: 10, trafficCurve: [1, 2] }),
  });
  assert.equal(res.status, 400);
});

test("POST /api/scenarios persists and renders shareable /scenario/{id} + /compare + /how-we-decide", async () => {
  const curve = new Array(24).fill(120);
  curve[12] = 520;
  curve[13] = 520;

  const createRes = await fetch(`${BASE_URL}/api/scenarios`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Saved E2E Workload",
      users: 1200,
      trafficCurve: curve,
      storageGb: 200,
      dataOutGb: 250,
      needsOsControl: false,
      dataMustStayOnCampus: true,
      iaasTier: "medium",
    }),
  });
  assert.equal(createRes.status, 201);
  const created = await createRes.json();
  assert.ok(created.id);
  assert.equal(created.estimate.recommendation.deploymentModel, "Hybrid");

  const getApiRes = await fetch(`${BASE_URL}/api/scenarios/${created.id}`);
  assert.equal(getApiRes.status, 200);
  const fetched = await getApiRes.json();
  assert.equal(fetched.id, created.id);

  for (const route of ["/", `/scenario/${created.id}`, "/compare", "/how-we-decide"]) {
    const pageRes = await fetch(`${BASE_URL}${route}`);
    assert.equal(pageRes.status, 200, `Expected 200 for ${route}`);
  }
});

test("POST /api/ai-parse fills structured workload from plain English", async () => {
  const res = await fetch(`${BASE_URL}/api/ai-parse`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      description:
        "College ERP for 1800 students with 450 req/s peak, 200 GB storage, 100 GB transfer, data must stay on campus",
    }),
  });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.workload.users, 1800);
  assert.equal(data.workload.storageGb, 200);
  assert.equal(data.workload.dataMustStayOnCampus, true);
  assert.equal(data.workload.trafficCurve.length, 24);
});
