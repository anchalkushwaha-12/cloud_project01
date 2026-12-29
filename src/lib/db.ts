import crypto from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { Pool } from "pg";
import { estimateWorkload } from "./cloudwise-engine";
import { WORKLOAD_PRESETS } from "./presets";
import type { SavedScenario, WorkloadInput } from "./types";

declare global {
  // eslint-disable-next-line no-var
  var __cloudwisePool: Pool | undefined;
}

const LOCAL_STORE_PATH = process.env.VERCEL
  ? path.join(os.tmpdir(), "cloudwise-scenarios.json")
  : path.join(process.cwd(), ".data", "scenarios.json");

function getPool(): Pool | null {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) return null;

  if (!global.__cloudwisePool) {
    const isLocalHost =
      connectionString.includes("localhost") || connectionString.includes("127.0.0.1");
    global.__cloudwisePool = new Pool({
      connectionString,
      max: 5,
      ssl: isLocalHost ? undefined : { rejectUnauthorized: false },
    });
  }
  return global.__cloudwisePool;
}

function createScenarioId(): string {
  return crypto.randomBytes(5).toString("hex");
}

function buildSeedScenarios(): SavedScenario[] {
  const erp = WORKLOAD_PRESETS[0].input;
  const food = WORKLOAD_PRESETS[1].input;
  return [
    {
      id: "abes-erp-demo",
      createdAt: "2026-12-29T10:00:00.000Z",
      input: erp,
      estimate: estimateWorkload(erp),
    },
    {
      id: "hostelbite-demo",
      createdAt: "2026-12-29T10:05:00.000Z",
      input: food,
      estimate: estimateWorkload(food),
    },
  ];
}

async function ensurePostgresSchema(pool: Pool): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS scenarios (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      input_json JSONB NOT NULL,
      estimate_json JSONB NOT NULL
    );
  `);

  const countRes = await pool.query<{ count: string }>(
    `SELECT COUNT(*)::text AS count FROM scenarios`
  );
  if (Number(countRes.rows[0]?.count ?? 0) === 0) {
    for (const seed of buildSeedScenarios()) {
      await pool.query(
        `INSERT INTO scenarios (id, name, created_at, input_json, estimate_json)
         VALUES ($1, $2, $3, $4::jsonb, $5::jsonb)
         ON CONFLICT (id) DO NOTHING`,
        [
          seed.id,
          seed.input.name,
          seed.createdAt,
          JSON.stringify(seed.input),
          JSON.stringify(seed.estimate),
        ]
      );
    }
  }
}

async function readLocalStore(): Promise<SavedScenario[]> {
  try {
    const raw = await fs.readFile(LOCAL_STORE_PATH, "utf-8");
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed as SavedScenario[];
    }
  } catch {
    // Initialize local store below
  }

  const seeded = buildSeedScenarios();
  await fs.mkdir(path.dirname(LOCAL_STORE_PATH), { recursive: true });
  await fs.writeFile(LOCAL_STORE_PATH, JSON.stringify(seeded, null, 2), "utf-8");
  return seeded;
}

async function writeLocalStore(scenarios: SavedScenario[]): Promise<void> {
  await fs.mkdir(path.dirname(LOCAL_STORE_PATH), { recursive: true });
  await fs.writeFile(LOCAL_STORE_PATH, JSON.stringify(scenarios, null, 2), "utf-8");
}

export async function listScenarios(): Promise<SavedScenario[]> {
  const pool = getPool();
  if (pool) {
    await ensurePostgresSchema(pool);
    const res = await pool.query<{
      id: string;
      created_at: Date;
      input_json: WorkloadInput;
    }>(`SELECT id, created_at, input_json FROM scenarios ORDER BY created_at DESC LIMIT 50`);

    // Always recompute estimate with current SYSTEM_PARAMETERS so live viva parameter
    // edits immediately reflect across saved scenarios as well!
    return res.rows.map((row) => ({
      id: row.id,
      createdAt: new Date(row.created_at).toISOString(),
      input: row.input_json,
      estimate: estimateWorkload(row.input_json),
    }));
  }

  const local = await readLocalStore();
  return local.map((item) => ({
    ...item,
    estimate: estimateWorkload(item.input),
  }));
}

export async function getScenarioById(id: string): Promise<SavedScenario | null> {
  const cleanId = id.trim();
  if (!cleanId) return null;

  const pool = getPool();
  if (pool) {
    await ensurePostgresSchema(pool);
    const res = await pool.query<{
      id: string;
      created_at: Date;
      input_json: WorkloadInput;
    }>(`SELECT id, created_at, input_json FROM scenarios WHERE id = $1 LIMIT 1`, [
      cleanId,
    ]);
    const row = res.rows[0];
    if (!row) return null;
    return {
      id: row.id,
      createdAt: new Date(row.created_at).toISOString(),
      input: row.input_json,
      estimate: estimateWorkload(row.input_json),
    };
  }

  const local = await readLocalStore();
  const match = local.find((s) => s.id === cleanId);
  if (!match) return null;
  return {
    ...match,
    estimate: estimateWorkload(match.input),
  };
}

export async function saveScenario(input: WorkloadInput): Promise<SavedScenario> {
  const id = createScenarioId();
  const createdAt = new Date().toISOString();
  const estimate = estimateWorkload(input);
  const scenario: SavedScenario = { id, createdAt, input, estimate };

  const pool = getPool();
  if (pool) {
    await ensurePostgresSchema(pool);
    await pool.query(
      `INSERT INTO scenarios (id, name, created_at, input_json, estimate_json)
       VALUES ($1, $2, $3, $4::jsonb, $5::jsonb)`,
      [id, input.name, createdAt, JSON.stringify(input), JSON.stringify(estimate)]
    );
    return scenario;
  }

  const local = await readLocalStore();
  local.unshift(scenario);
  await writeLocalStore(local.slice(0, 50));
  return scenario;
}
