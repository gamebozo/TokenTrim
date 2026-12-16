import { randomBytes } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { Pool } from "pg";
import type { FullCostReport } from "@/lib/cost-engine";
import type { WorkloadLine } from "@/lib/types";

export interface StoredReportRecord {
  id: string;
  createdAt: string;
  email: string;
  companyName: string;
  role: string;
  monthlySpendBand: string;
  workloads: WorkloadLine[];
  report: FullCostReport;
}

/** Public view explicitly omits PII (email, companyName, role, monthlySpendBand). */
export interface PublicReportRecord {
  id: string;
  createdAt: string;
  workloads: WorkloadLine[];
  report: FullCostReport;
}

let pgPool: Pool | null = null;
let schemaReady = false;

function getPool(): Pool | null {
  const url = process.env.DATABASE_URL;
  if (!url) return null;
  if (!pgPool) {
    pgPool = new Pool({
      connectionString: url,
      max: 5,
      ssl: url.includes("localhost") ? undefined : { rejectUnauthorized: false },
    });
  }
  return pgPool;
}

async function ensurePgSchema(pool: Pool): Promise<void> {
  if (schemaReady) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS reports (
      id TEXT PRIMARY KEY,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      email TEXT NOT NULL,
      company_name TEXT NOT NULL DEFAULT '',
      role TEXT NOT NULL DEFAULT '',
      monthly_spend_band TEXT NOT NULL DEFAULT '',
      workloads JSONB NOT NULL,
      report JSONB NOT NULL
    );
  `);
  schemaReady = true;
}

const LOCAL_DATA_PATH = path.join(process.cwd(), ".data", "reports.json");

async function readLocalStore(): Promise<Record<string, StoredReportRecord>> {
  try {
    const raw = await readFile(LOCAL_DATA_PATH, "utf8");
    return JSON.parse(raw) as Record<string, StoredReportRecord>;
  } catch {
    return {};
  }
}

async function writeLocalStore(store: Record<string, StoredReportRecord>): Promise<void> {
  await mkdir(path.dirname(LOCAL_DATA_PATH), { recursive: true });
  await writeFile(LOCAL_DATA_PATH, JSON.stringify(store, null, 2), "utf8");
}

export async function saveReportRecord(input: {
  email: string;
  companyName: string;
  role: string;
  monthlySpendBand: string;
  workloads: WorkloadLine[];
  report: FullCostReport;
}): Promise<PublicReportRecord> {
  const id = randomBytes(5).toString("hex");
  const createdAt = new Date().toISOString();

  const pool = getPool();
  if (pool) {
    await ensurePgSchema(pool);
    await pool.query(
      `INSERT INTO reports (id, created_at, email, company_name, role, monthly_spend_band, workloads, report)
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8::jsonb)`,
      [
        id,
        createdAt,
        input.email,
        input.companyName,
        input.role,
        input.monthlySpendBand,
        JSON.stringify(input.workloads),
        JSON.stringify(input.report),
      ]
    );
  } else {
    const store = await readLocalStore();
    store[id] = {
      id,
      createdAt,
      email: input.email,
      companyName: input.companyName,
      role: input.role,
      monthlySpendBand: input.monthlySpendBand,
      workloads: input.workloads,
      report: input.report,
    };
    await writeLocalStore(store);
  }

  return {
    id,
    createdAt,
    workloads: input.workloads,
    report: input.report,
  };
}

export async function getPublicReportById(id: string): Promise<PublicReportRecord | null> {
  if (!/^[a-zA-Z0-9_-]{4,32}$/.test(id)) return null;

  const pool = getPool();
  if (pool) {
    await ensurePgSchema(pool);
    const result = await pool.query<{
      id: string;
      created_at: Date | string;
      workloads: WorkloadLine[];
      report: FullCostReport;
    }>(`SELECT id, created_at, workloads, report FROM reports WHERE id = $1 LIMIT 1`, [id]);

    const row = result.rows[0];
    if (!row) return null;
    return {
      id: row.id,
      createdAt:
        row.created_at instanceof Date
          ? row.created_at.toISOString()
          : String(row.created_at),
      workloads: row.workloads,
      report: row.report,
    };
  }

  const store = await readLocalStore();
  const row = store[id];
  if (!row) return null;

  return {
    id: row.id,
    createdAt: row.createdAt,
    workloads: row.workloads,
    report: row.report,
  };
}
