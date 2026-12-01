import { access, mkdir } from "node:fs/promises";
import { constants } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { getEnvironment } from "../config/env.js";
import { closePool, getDemoPool, getProductionPool } from "../db/pool.js";
import { technicalLogger } from "../logging/technical-logger.js";
import { getLocalUploadRoot } from "../modules/attachments/almacenamiento-local.js";

type Queryable = { query<T>(sql: string): Promise<T> };

export type HealthcheckResult = {
  database: "ok";
  demoDatabase: "ok" | "disabled";
  storage: "ok" | "not_checked";
};

export async function checkDatabase(database: Queryable): Promise<"ok"> {
  await database.query("SELECT 1 AS healthcheck");
  return "ok";
}

export async function checkLocalStorage(root: string): Promise<"ok"> {
  await mkdir(root, { recursive: true, mode: 0o700 });
  await access(root, constants.R_OK | constants.W_OK);
  return "ok";
}

export async function runHealthcheck(
  productionDatabase: Queryable,
  options: {
    demoDatabase?: Queryable;
    checkStorage: () => Promise<"ok" | "not_checked">;
  },
): Promise<HealthcheckResult> {
  const database = await checkDatabase(productionDatabase);
  const demoDatabase = options.demoDatabase ? await checkDatabase(options.demoDatabase) : "disabled";
  const storage = await options.checkStorage();
  return { database, demoDatabase, storage };
}

async function checkConfiguredStorage(): Promise<"ok" | "not_checked"> {
  if (getEnvironment().STORAGE_PROVIDER !== "local") return "not_checked";
  return checkLocalStorage(getLocalUploadRoot());
}

export async function executeHealthcheckJob(): Promise<boolean> {
  const startedAt = performance.now();
  try {
    const env = getEnvironment();
    const result = await runHealthcheck(getProductionPool(), {
      demoDatabase: env.DEMO_MODE_ENABLED ? getDemoPool() : undefined,
      checkStorage: checkConfiguredStorage,
    });
    technicalLogger.healthcheckCompleted({
      database: result.database,
      demoDatabase: result.demoDatabase,
      storage: result.storage,
      durationMs: performance.now() - startedAt,
    });
    return true;
  } catch (error) {
    technicalLogger.failure("healthcheck_failed", error);
    return false;
  } finally {
    await closePool();
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1]))
  if (!await executeHealthcheckJob()) process.exitCode = 1;
