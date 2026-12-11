import cors from "cors";
import express from "express";
import helmet from "helmet";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { getEnvironment } from "./config/env.js";
import { errorHandler } from "./middleware/error-handler.js";
import { requestId } from "./middleware/request-id.js";
import { createRequestLog } from "./middleware/request-log.js";
import { enrutadorConfiguracion } from "./modules/setup/rutas.js";
import { enrutadorAutenticacion } from "./modules/auth/rutas.js";
import { enrutadorOrdenes } from "./modules/orders/rutas.js";
import { auditRouter } from "./modules/audit/routes.js";
import { enrutadorReportes } from "./modules/reports/rutas.js";
import { enrutadorAdjuntos } from "./modules/attachments/rutas.js";
import { enrutadorSeguimiento } from "./modules/tracking/rutas.js";
import { enrutadorUsuarios } from "./modules/users/rutas.js";
import { demoRouter } from "./modules/demo/routes.js";
import { demoContext } from "./middleware/demo-context.js";
import { lookupsRouter } from "./modules/lookups/routes.js";
import { enrutadorRepuestos } from "./modules/parts/rutas.js";
import { enrutadorNotificaciones } from "./modules/notifications/rutas.js";
import { enrutadorAsistente } from "./modules/assistant/rutas.js";

export function createApp(): express.Express {
  const env = getEnvironment();
  const app = express();
  app.set("trust proxy", 1);
  app.use(helmet());
  app.use(cors({ origin: env.APP_ORIGIN, credentials: true }));
  app.use(requestId);
  app.use(createRequestLog());
  app.use(express.json({ limit: "1mb" }));

  app.get("/api/v1/health", (_request, response) => {
    response.json({ status: "ok" });
  });
  app.use("/api/v1/setup", enrutadorConfiguracion);
  app.use("/api/v1/auth", enrutadorAutenticacion);
  app.use("/api/v1/demo", demoRouter);
  app.use("/api/v1/tracking", enrutadorSeguimiento);
  app.use("/api/v1/lookups", demoContext, lookupsRouter);
  app.use("/api/v1/orders", demoContext, enrutadorOrdenes);
  app.use("/api/v1/parts", demoContext, enrutadorRepuestos);
  app.use("/api/v1/notifications", demoContext, enrutadorNotificaciones);
  app.use("/api/v1/assistant", enrutadorAsistente);
  app.use("/api/v1/audit", demoContext, auditRouter);
  app.use("/api/v1/reports", demoContext, enrutadorReportes);
  app.use("/api/v1/attachments", demoContext, enrutadorAdjuntos);
  app.use("/api/v1/users", demoContext, enrutadorUsuarios);

  // In production the API and the compiled React application share one origin.
  const clientDist = join(dirname(fileURLToPath(import.meta.url)), "../../client/dist");
  if (existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.get(/^(?!\/api\/).*/, (_request, response) => {
      response.sendFile(join(clientDist, "index.html"));
    });
  }

  app.use(errorHandler);
  return app;
}
