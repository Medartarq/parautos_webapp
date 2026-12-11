import { Router } from "express";
import { assistantQuerySchema } from "@parautos/shared";
import { requireAuthentication, requireRoles } from "../../middleware/auth.js";
import { obtenerSugerencias, responderConsulta } from "./servicio.js";

export const enrutadorAsistente = Router();

enrutadorAsistente.use(requireAuthentication, requireRoles("SUPERADMINISTRADOR", "ADMINISTRADOR", "ASESOR"));

enrutadorAsistente.get("/suggestions", (request, response) => {
  const ruta = typeof request.query.route === "string" ? request.query.route.slice(0, 60) : undefined;
  response.json({ suggestions: obtenerSugerencias(request.currentUser!, ruta) });
});

enrutadorAsistente.post("/query", (request, response) => {
  const entrada = assistantQuerySchema.parse(request.body);
  response.json(responderConsulta(entrada, request.currentUser!));
});
