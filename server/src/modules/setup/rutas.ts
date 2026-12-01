import { Router } from "express";
import { bootstrapAdminSchema } from "@parautos/shared";
import { inicializarAdministrador, obtenerEstadoConfiguracion } from "./servicio.js";
import { limpiarLimiteTasa, consumirLimiteTasa } from "../tracking/limite-tasa.js";
import { bootstrapEmailPolicy, bootstrapIpPolicy, normalizedIdentifier, progressiveAuthDelay, recordRateLimitedAttempt } from "../auth/seguridad.js";
import { AppError } from "../../errors/app-error.js";

export const enrutadorConfiguracion = Router();

enrutadorConfiguracion.get("/status", async (_request, response) => {
  response.json(await obtenerEstadoConfiguracion());
});

enrutadorConfiguracion.post("/initial", async (request, response) => {
  const input = bootstrapAdminSchema.parse(request.body);
  const email = normalizedIdentifier(input.email);
  const ip = request.ip || "unknown";
  const [ipRate, emailRate] = await Promise.all([
    consumirLimiteTasa("bootstrap_ip", ip, bootstrapIpPolicy),
    consumirLimiteTasa("bootstrap_email", email, bootstrapEmailPolicy),
  ]);
  if (ipRate.limited || emailRate.limited) {
    const rate = ipRate.limited ? ipRate : emailRate;
    await recordRateLimitedAttempt(ipRate.limited ? "bootstrap_ip" : "bootstrap_email", rate.attempts, request.requestId, request.ip, request.get("user-agent"));
    throw new AppError(429, "BOOTSTRAP_RATE_LIMITED", "Espera un momento antes de volver a intentar la configuración inicial.");
  }
  await progressiveAuthDelay(Math.max(ipRate.attempts, emailRate.attempts));
  await inicializarAdministrador(input, request.requestId, request.ip, request.get("user-agent"));
  await limpiarLimiteTasa("bootstrap_email", email);
  response.status(201).json({ message: "Administrador inicial creado." });
});
