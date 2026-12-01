import { getEnvironment } from "../config/env.js";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { closePool, getDemoPool, getProductionPool } from "../db/pool.js";
import { technicalLogger } from "../logging/technical-logger.js";

type QueryResult = { affectedRows?: number };
type Queryable = { query<T>(sql: string): Promise<T> };

export type MaintenanceResult = {
  expiredSessions: number;
  expiredRateLimits: number;
};

function affectedRows(result: QueryResult): number {
  const value = result.affectedRows;
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : 0;
}

export async function runMaintenance(database: Queryable): Promise<MaintenanceResult> {
  const expiredSessions = affectedRows(await database.query<QueryResult>(
    "DELETE FROM sessions WHERE expires_at < UTC_TIMESTAMP(6) LIMIT 1000",
  ));
  const expiredRateLimits = affectedRows(await database.query<QueryResult>(
    "DELETE FROM api_rate_limits WHERE window_started_at < DATE_SUB(UTC_TIMESTAMP(6), INTERVAL 2 HOUR) LIMIT 1000",
  ));
  return { expiredSessions, expiredRateLimits };
}

export async function executeMaintenanceJob(): Promise<boolean> {
  try {
    const production = await runMaintenance(getProductionPool());
    const demo = getEnvironment().DEMO_MODE_ENABLED ? await runMaintenance(getDemoPool()) : undefined;
    technicalLogger.maintenanceCompleted({
      productionSessions: production.expiredSessions,
      productionRateLimits: production.expiredRateLimits,
      demoSessions: demo?.expiredSessions ?? 0,
      demoRateLimits: demo?.expiredRateLimits ?? 0,
    });
    return true;
  } catch (error) {
    technicalLogger.failure("maintenance_failed", error);
    return false;
  } finally {
    await closePool();
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1]))
  if (!await executeMaintenanceJob()) process.exitCode = 1;
