import { expect, it } from "vitest";
import { runMaintenance } from "./cron-maintenance.js";

it("removes only expired sessions and stale rate-limit windows in bounded batches", async () => {
  const calls: string[] = [];
  const database = {
    query: async <T>(sql: string) => {
      calls.push(sql);
      return (calls.length === 1 ? { affectedRows: 4 } : { affectedRows: 7 }) as T;
    },
  };

  await expect(runMaintenance(database)).resolves.toEqual({ expiredSessions: 4, expiredRateLimits: 7 });
  expect(calls[0]).toContain("DELETE FROM sessions WHERE expires_at < UTC_TIMESTAMP(6) LIMIT 1000");
  expect(calls[1]).toContain("DELETE FROM api_rate_limits");
  expect(calls[1]).toContain("INTERVAL 2 HOUR");
  expect(calls.join("\n")).not.toContain("attachments");
});
