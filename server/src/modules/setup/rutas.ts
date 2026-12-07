import { Router } from "express";
import { bootstrapAdminSchema } from "@parautos/shared";
import { inicializarAdministrador, obtenerEstadoConfiguracion } from "./servicio.js";
import { limpiarLimiteTasa, consumirLimiteTasa } from "../tracking/limite-tasa.js";
import { bootstrapEmailPolicy, bootstrapIpPolicy, normalizedIdentifier, progressiveAuthDelay, recordRateLimitedAttempt } from "../auth/seguridad.js";
import { AppError } from "../../errors/app-error.js";
import { getPool } from "../../db/pool.js";
import { requireAuthentication, requireRoles } from "../../middleware/auth.js";
import { z } from "zod";

export const enrutadorConfiguracion = Router();

const rateSchema = z.object({ hhPlanchado: z.number().min(0).max(999999999999.99), hhMecanica: z.number().min(0).max(999999999999.99), panoPintura: z.number().min(0).max(999999999999.99) });
const insurerSchema = z.object({ code: z.string().trim().min(2).max(80).regex(/^[A-Za-z0-9_ -]+$/), name: z.string().trim().min(2).max(120), active: z.boolean().optional(), rates: z.object({ PEN: rateSchema, USD: rateSchema }) });

enrutadorConfiguracion.get("/configuration", requireAuthentication, async (_request, response) => {
  const pool = getPool();
  const settings = await pool.query<any[]>("SELECT setting_key AS `key`, setting_value AS value FROM app_settings");
  const insurers = await pool.query<any[]>("SELECT i.id, i.code, i.name, i.active, r.currency, r.hh_planchado AS hhPlanchado, r.hh_mecanica AS hhMecanica, r.pano_pintura AS panoPintura FROM insurers i JOIN insurer_rates r ON r.insurer_id=i.id ORDER BY i.name, r.currency");
  response.json({ igvRate: Number(settings.find((item) => item.key === "igv_rate")?.value ?? 18), insurers: insurers.map((item) => ({ ...item, active: Boolean(item.active), hhPlanchado: Number(item.hhPlanchado), hhMecanica: Number(item.hhMecanica), panoPintura: Number(item.panoPintura) })) });
});

enrutadorConfiguracion.patch("/configuration/igv", requireAuthentication, requireRoles("SUPERADMINISTRADOR", "ADMINISTRADOR", "ASESOR"), async (request, response) => {
  const rate = z.object({ igvRate: z.number().min(0).max(100) }).parse(request.body).igvRate;
  await getPool().query("INSERT INTO app_settings (setting_key, setting_value, updated_by_user_id) VALUES ('igv_rate', ?, ?) ON DUPLICATE KEY UPDATE setting_value=VALUES(setting_value), updated_by_user_id=VALUES(updated_by_user_id)", [rate, request.currentUser!.id]);
  response.status(204).end();
});

enrutadorConfiguracion.post("/configuration/insurers", requireAuthentication, requireRoles("SUPERADMINISTRADOR", "ADMINISTRADOR", "ASESOR"), async (request, response) => {
  const input = insurerSchema.parse(request.body);
  const connection = await getPool().getConnection();
  try {
    await connection.beginTransaction();
    const result = await connection.query<any>("INSERT INTO insurers (code, name, active) VALUES (?, ?, ?)", [input.code.toUpperCase(), input.name, input.active === false ? 0 : 1]);
    const id = Number(result.insertId);
    for (const currency of ["PEN", "USD"] as const) { const rate = input.rates[currency]; await connection.query("INSERT INTO insurer_rates (insurer_id, currency, hh_planchado, hh_mecanica, pano_pintura, updated_by_user_id) VALUES (?, ?, ?, ?, ?, ?)", [id, currency, rate.hhPlanchado, rate.hhMecanica, rate.panoPintura, request.currentUser!.id]); }
    await connection.commit(); response.status(201).json({ id });
  } catch (error) { await connection.rollback(); throw error; } finally { await connection.release(); }
});

enrutadorConfiguracion.put("/configuration/insurers/:id", requireAuthentication, requireRoles("SUPERADMINISTRADOR", "ADMINISTRADOR", "ASESOR"), async (request, response) => {
  const id = z.coerce.number().int().positive().parse(request.params.id); const input = insurerSchema.parse(request.body);
  const connection = await getPool().getConnection();
  try {
    await connection.beginTransaction();
    const result = await connection.query("UPDATE insurers SET code=?, name=?, active=? WHERE id=?", [input.code.toUpperCase(), input.name, input.active === false ? 0 : 1, id]);
    if (!(result as any).affectedRows) throw new AppError(404, "INSURER_NOT_FOUND", "La aseguradora no existe.");
    for (const currency of ["PEN", "USD"] as const) { const rate = input.rates[currency]; await connection.query("UPDATE insurer_rates SET hh_planchado=?, hh_mecanica=?, pano_pintura=?, updated_by_user_id=? WHERE insurer_id=? AND currency=?", [rate.hhPlanchado, rate.hhMecanica, rate.panoPintura, request.currentUser!.id, id, currency]); }
    await connection.commit(); response.status(204).end();
  } catch (error) { await connection.rollback(); throw error; } finally { await connection.release(); }
});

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
