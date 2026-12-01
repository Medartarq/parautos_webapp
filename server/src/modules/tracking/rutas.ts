import { Router } from "express";
import { z } from "zod";
import { AppError } from "../../errors/app-error.js";
import { obtenerSeguimientoPublico } from "./servicio.js";
import { consumirLimiteTasa } from "./limite-tasa.js";

const lookupSchema = z.object({
  plate: z.string().trim().min(1).max(16),
  code: z.string().trim().regex(/^\d{6}$/),
});

export const enrutadorSeguimiento = Router();
enrutadorSeguimiento.get("/", async (request, response) => {
  response.set("Cache-Control", "no-store");
  const rate = await consumirLimiteTasa("public_tracking", request.ip || "unknown");
  if (rate.limited)
    throw new AppError(429, "TRACKING_RATE_LIMITED", "Espera un momento antes de volver a consultar.");
  const parsed = lookupSchema.safeParse(request.query);
  if (!parsed.success)
    throw new AppError(400, "INVALID_TRACKING_LOOKUP", "Ingresa una placa y un código de consulta válidos.");

  const plate = parsed.data.plate.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (!plate)
    throw new AppError(400, "INVALID_TRACKING_LOOKUP", "Ingresa una placa y un código de consulta válidos.");
  const tracking = await obtenerSeguimientoPublico({ plate, code: parsed.data.code });
  if (!tracking)
    throw new AppError(404, "TRACKING_NOT_FOUND", "No encontramos una orden con esos datos. Verifica la placa y el código exactamente como aparecen en tu constancia.");

  response.json({ tracking });
});
