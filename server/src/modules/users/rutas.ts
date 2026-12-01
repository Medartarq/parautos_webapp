import { Router } from "express";
import { z } from "zod";
import { managedUserSchema, updateManagedUserSchema } from "@parautos/shared";
import { requireAuthentication, requireRoles } from "../../middleware/auth.js";
import { AppError } from "../../errors/app-error.js";
import { cambiarContrasenaPropia, crearUsuarioGestionado, eliminarUsuarioGestionado, listarUsuariosGestionados, establecerUsuarioGestionadoActivo, actualizarUsuarioGestionado } from "./servicio.js";

export const enrutadorUsuarios = Router();
enrutadorUsuarios.use(requireAuthentication);

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(12).max(128),
});

enrutadorUsuarios.put("/me/password", async (request, response) => {
  await cambiarContrasenaPropia(
    request.currentUser!.id,
    changePasswordSchema.parse(request.body),
    request.requestId,
    request.ip,
    request.get("user-agent"),
  );
  response.status(204).end();
});

enrutadorUsuarios.use(requireRoles("SUPERADMINISTRADOR"));
enrutadorUsuarios.get("/", async (_request, response) => response.json({ users: await listarUsuariosGestionados() }));
enrutadorUsuarios.post("/", async (request, response) => response.status(201).json({ user: await crearUsuarioGestionado(managedUserSchema.parse(request.body), request.currentUser!.id, request.requestId, request.ip, request.get("user-agent")) }));
enrutadorUsuarios.put("/:userId", async (request, response) => {
  const userId = Number(request.params.userId);
  if (!Number.isSafeInteger(userId) || userId < 1) throw new AppError(400, "INVALID_USER", "El usuario no es válido.");
  await actualizarUsuarioGestionado(userId, updateManagedUserSchema.parse(request.body), request.currentUser!.id, request.requestId, request.ip, request.get("user-agent"));
  response.status(204).end();
});
enrutadorUsuarios.patch("/:userId/active", async (request, response) => {
  const userId = Number(request.params.userId);
  if (!Number.isSafeInteger(userId) || userId < 1) throw new AppError(400, "INVALID_USER", "El usuario no es válido.");
  await establecerUsuarioGestionadoActivo(userId, z.object({ active: z.boolean() }).parse(request.body).active, request.currentUser!.id, request.requestId, request.ip, request.get("user-agent"));
  response.status(204).end();
});
enrutadorUsuarios.delete("/:userId", async (request, response) => {
  const userId = Number(request.params.userId);
  if (!Number.isSafeInteger(userId) || userId < 1) throw new AppError(400, "INVALID_USER", "El usuario no es válido.");
  await eliminarUsuarioGestionado(userId, request.currentUser!.id, request.requestId, request.ip, request.get("user-agent"));
  response.status(204).end();
});
