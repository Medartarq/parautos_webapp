// Hostinger expands Node cron commands to absolute paths and enforces 255 chars.
// This short launcher keeps the command within that platform limit.
import { executeMaintenanceJob } from "./server/dist/jobs/cron-maintenance.js";

if (!await executeMaintenanceJob()) process.exitCode = 1;
