// Hostinger expands Node cron commands to absolute paths and enforces 255 chars.
// This short launcher keeps the command within that platform limit.
import { executeHealthcheckJob } from "./server/dist/jobs/cron-healthcheck.js";

if (!await executeHealthcheckJob()) process.exitCode = 1;
