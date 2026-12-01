import { expect, it } from "vitest";
import { checkLocalStorage, runHealthcheck } from "./cron-healthcheck.js";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

it("checks primary/demo databases and local storage without reading business data", async () => {
  const queries: string[] = [];
  const database = { query: async <T>(sql: string) => { queries.push(sql); return [] as T; } };
  await expect(runHealthcheck(database, {
    demoDatabase: database,
    checkStorage: async () => "ok",
  })).resolves.toEqual({ database: "ok", demoDatabase: "ok", storage: "ok" });
  expect(queries).toEqual(["SELECT 1 AS healthcheck", "SELECT 1 AS healthcheck"]);
});

it("creates and checks a local storage directory without creating an attachment", async () => {
  const root = await mkdtemp(join(tmpdir(), "parautos-healthcheck-"));
  const target = join(root, "uploads");
  try {
    await expect(checkLocalStorage(target)).resolves.toBe("ok");
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
