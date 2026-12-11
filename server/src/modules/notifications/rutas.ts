import { Router } from "express";
import { notificationCategorySchema } from "@parautos/shared";
import { z } from "zod";
import { requireAuthentication, requireRoles } from "../../middleware/auth.js";
import { dismissCategory, dismissNotifications, getNotifications } from "./servicio.js";

export const enrutadorNotificaciones = Router();
enrutadorNotificaciones.use(requireAuthentication, requireRoles("SUPERADMINISTRADOR", "ADMINISTRADOR", "ASESOR"));

enrutadorNotificaciones.get("/", async (request, response) => {
  response.json(await getNotifications(request.currentUser!));
});

enrutadorNotificaciones.get("/summary", async (request, response) => {
  const result = await getNotifications(request.currentUser!);
  response.json({ total: result.total, categories: result.categories });
});

const dismissSchema = z.object({
  keys: z.array(z.string().trim().min(1).max(191)).min(1).max(500),
});

enrutadorNotificaciones.post("/dismiss", async (request, response) => {
  const { keys } = dismissSchema.parse(request.body);
  response.json(await dismissNotifications(request.currentUser!.id, keys));
});

enrutadorNotificaciones.post("/dismiss-category", async (request, response) => {
  const { category } = z.object({ category: notificationCategorySchema }).parse(request.body);
  response.json(await dismissCategory(request.currentUser!, category));
});
