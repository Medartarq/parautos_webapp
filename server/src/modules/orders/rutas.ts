import { Router } from "express";
import { createOrderSchema, operationalDataSchema } from "@parautos/shared";
import { requireAuthentication, requireRoles } from "../../middleware/auth.js";
import { AppError } from "../../errors/app-error.js";
import { z } from "zod";
import { listQuerySchema, listPage, orderListSummary, partsPage, recentOrders } from "./listas-paginadas.js";
import {
  createOrder,
  getNavigationSummary,
  getOrderDetail,
  completePendingClaim,
  correctOperationalData,
  createQuote,
  createQuoteVersionFromDraft,
  deleteQuote,
  deleteReceptionDraft,
  getQuoteDraft,
  updateQuote,
  saveQuoteDraft,
  listQuotes,
  transitionQuote,
  getReceptionCatalog,
  getReceptionDraft,
  getOperationalPendingNotifications,
  listParts,
  listPartProviders,
  getPartsLogistics,
  startRepair,
  forceStartRepair,
  saveReceptionDraft,
  updatePart,
  updatePartsLogistics,
  getFinalControl,
  setLaborVerification,
  setAllLaborVerifications,
  completeFinalControl,
  reopenFinalControl,
  publishReadyForPickup,
  deliverOrder,
  cancelOrderAsSuperadmin,
  revertOrderToPendingAsSuperadmin,
  resetOrderAsSuperadmin,
  completePendingChecklist,
} from "./servicio.js";

export const enrutadorOrdenes = Router();
enrutadorOrdenes.use(requireAuthentication, requireRoles("SUPERADMINISTRADOR", "ADMINISTRADOR", "ASESOR"));
enrutadorOrdenes.get("/reception-catalog", async (_request, response) =>
  response.json(await getReceptionCatalog()),
);
enrutadorOrdenes.get("/navigation-summary", async (_request, response) =>
  response.json(await getNavigationSummary()),
);
enrutadorOrdenes.get("/pending-notifications", async (request, response) =>
  response.json(await getOperationalPendingNotifications(request.currentUser!.role === "ASESOR" ? request.currentUser!.id : undefined)),
);
const receptionDraftSchema = z.object({ revision: z.number().int().positive().optional(), currentStep: z.number().int().min(0).max(6), payload: z.record(z.string(), z.unknown()) });
const adminCorrectionSchema = z.object({ reason: z.string().trim().min(8).max(1000) });
const adminContext = (request: import("express").Request) => ({ actorUserId: request.currentUser!.id, requestId: request.requestId, ipAddress: request.ip, userAgent: request.get("user-agent") });
enrutadorOrdenes.get("/reception-draft", async (request, response) => response.json({ draft: await getReceptionDraft(request.currentUser!.id) }));
enrutadorOrdenes.put("/reception-draft", async (request, response) => response.json({ draft: await saveReceptionDraft(request.currentUser!.id, receptionDraftSchema.parse(request.body)) }));
enrutadorOrdenes.delete("/reception-draft", async (request, response) => { await deleteReceptionDraft(request.currentUser!.id); response.status(204).end(); });
enrutadorOrdenes.get("/recent", async (_request, response) => response.json(await recentOrders()));
enrutadorOrdenes.get("/", async (request, response) => {
  const result = await listPage("orders", listQuerySchema.parse(request.query));
  response.json({ orders: result.rows, pagination: result.pagination, ...await orderListSummary() });
});
enrutadorOrdenes.get("/:orderId", async (request, response) => {
  const orderId = Number(request.params.orderId);
  if (!Number.isSafeInteger(orderId) || orderId < 1)
    throw new AppError(400, "INVALID_ORDER", "La orden no es válida.");
  const order = await getOrderDetail(orderId);
  if (!order) throw new AppError(404, "ORDER_NOT_FOUND", "La orden no existe.");
  response.json({ order });
});
enrutadorOrdenes.patch("/:orderId/claim", async (request, response) => {
  const orderId = Number(request.params.orderId);
  if (!Number.isSafeInteger(orderId) || orderId < 1)
    throw new AppError(400, "INVALID_ORDER", "La orden no es válida.");
  const claimNumber = z.string().trim().min(1).max(60).parse(request.body.claimNumber);
  await completePendingClaim(orderId, claimNumber, request.currentUser!.id, request.requestId, request.ip, request.get("user-agent"));
  response.status(204).end();
});
const checklistCompletionSchema = z.object({
  checklist: z.array(z.object({
    itemId: z.coerce.number().int().positive(),
    answer: z.enum(["SI", "NO"]),
    observation: z.string().trim().max(300).optional(),
  })),
});
enrutadorOrdenes.put("/:orderId/reception/checklist", async (request, response) => {
  const orderId = Number(request.params.orderId);
  if (!Number.isSafeInteger(orderId) || orderId < 1) throw new AppError(400, "INVALID_ORDER", "La orden no es válida.");
  await completePendingChecklist(orderId, checklistCompletionSchema.parse(request.body).checklist, request.currentUser!.id, request.requestId, request.ip, request.get("user-agent"));
  response.status(204).end();
});
enrutadorOrdenes.patch("/:orderId/operational-data", async (request, response) => {
  const orderId = Number(request.params.orderId);
  if (!Number.isSafeInteger(orderId) || orderId < 1)
    throw new AppError(400, "INVALID_ORDER", "La orden no es válida.");
  await correctOperationalData(orderId, operationalDataSchema.parse(request.body), request.currentUser!.id, request.requestId, request.ip, request.get("user-agent"));
  response.status(204).end();
});
enrutadorOrdenes.post("/:orderId/admin/revert-to-pending", requireRoles("SUPERADMINISTRADOR"), async (request, response) => { const orderId = Number(request.params.orderId); if (!Number.isSafeInteger(orderId) || orderId < 1) throw new AppError(400, "INVALID_ORDER", "La orden no es válida."); await revertOrderToPendingAsSuperadmin(orderId, adminCorrectionSchema.parse(request.body).reason, adminContext(request)); response.status(204).end(); });
enrutadorOrdenes.post("/:orderId/admin/archive", requireRoles("SUPERADMINISTRADOR"), async (request, response) => { const orderId = Number(request.params.orderId); if (!Number.isSafeInteger(orderId) || orderId < 1) throw new AppError(400, "INVALID_ORDER", "La orden no es válida."); await cancelOrderAsSuperadmin(orderId, adminCorrectionSchema.parse(request.body).reason, adminContext(request)); response.status(204).end(); });
enrutadorOrdenes.post("/:orderId/admin/reset", requireRoles("SUPERADMINISTRADOR"), async (request, response) => { const orderId = Number(request.params.orderId); if (!Number.isSafeInteger(orderId) || orderId < 1) throw new AppError(400, "INVALID_ORDER", "La orden no es válida."); await resetOrderAsSuperadmin(orderId, adminCorrectionSchema.parse(request.body).reason, adminContext(request)); response.status(204).end(); });
enrutadorOrdenes.post("/:orderId/admin/force-repair", requireRoles("SUPERADMINISTRADOR"), async (request, response) => { const orderId = Number(request.params.orderId); if (!Number.isSafeInteger(orderId) || orderId < 1) throw new AppError(400, "INVALID_ORDER", "La orden no es válida."); await forceStartRepair(orderId, adminCorrectionSchema.parse(request.body).reason, request.currentUser!.id, request.requestId, request.ip, request.get("user-agent")); response.status(204).end(); });
const quoteLineSchema = z.object({ type: z.enum(["MANO_OBRA", "REPUESTO"]), category: z.enum(["PLANCHADO", "PINTURA", "MECANICA"]).optional(), description: z.string().trim().min(1).max(500), quantity: z.number().positive(), unitPrice: z.number().min(0), discountPercent: z.number().min(0).max(100).default(0) }).superRefine((line, context) => { if ((line.type === "MANO_OBRA") !== Boolean(line.category)) context.addIssue({ code: z.ZodIssueCode.custom, message: "La categoría solo corresponde a mano de obra." }); });
const quoteSchema = z.object({ currency: z.enum(["PEN", "USD"]), noParts: z.boolean(), applyIgv: z.boolean().default(true), adjustmentReason: z.string().trim().max(500).optional(), lines: z.array(quoteLineSchema).min(1) }).superRefine((quote, context) => { if (quote.noParts && quote.lines.some((line) => line.type === "REPUESTO")) context.addIssue({ code: z.ZodIssueCode.custom, message: "No puede incluir repuestos si marcó sin repuestos." }); });
const quoteDraftSchema = z.object({ currency: z.enum(["PEN", "USD"]), noParts: z.boolean(), applyIgv: z.boolean().default(true), lines: z.array(quoteLineSchema).min(1) }).superRefine((quote, context) => { if (quote.noParts && quote.lines.some((line) => line.type === "REPUESTO")) context.addIssue({ code: z.ZodIssueCode.custom, message: "No puede incluir repuestos si marcó sin repuestos." }); });
enrutadorOrdenes.get("/:orderId/quote-draft", async (request, response) => {
  const orderId = Number(request.params.orderId); if (!Number.isSafeInteger(orderId) || orderId < 1) throw new AppError(400, "INVALID_ORDER", "La orden no es válida.");
  response.json({ draft: await getQuoteDraft(orderId) });
});
enrutadorOrdenes.put("/:orderId/quote-draft", async (request, response) => {
  const orderId = Number(request.params.orderId); if (!Number.isSafeInteger(orderId) || orderId < 1) throw new AppError(400, "INVALID_ORDER", "La orden no es válida.");
  const draft = quoteDraftSchema.parse(request.body);
  response.json({ draft: await saveQuoteDraft(orderId, draft, request.currentUser!.id, request.requestId, request.ip, request.get("user-agent")) });
});
enrutadorOrdenes.post("/:orderId/quotes/from-draft", async (request, response) => {
  const orderId = Number(request.params.orderId); if (!Number.isSafeInteger(orderId) || orderId < 1) throw new AppError(400, "INVALID_ORDER", "La orden no es válida.");
  const adjustmentReason = z.object({ adjustmentReason: z.string().trim().max(500).optional() }).parse(request.body).adjustmentReason;
  response.status(201).json({ quote: await createQuoteVersionFromDraft(orderId, adjustmentReason, request.currentUser!.id, request.requestId, request.ip, request.get("user-agent")) });
});
enrutadorOrdenes.get("/:orderId/quotes", async (request, response) => {
  const orderId = Number(request.params.orderId);
  if (!Number.isSafeInteger(orderId) || orderId < 1) throw new AppError(400, "INVALID_ORDER", "La orden no es válida.");
  response.json({ quotes: await listQuotes(orderId) });
});
enrutadorOrdenes.post("/:orderId/quotes", async (request, response) => {
  const orderId = Number(request.params.orderId);
  if (!Number.isSafeInteger(orderId) || orderId < 1) throw new AppError(400, "INVALID_ORDER", "La orden no es válida.");
  const quote = quoteSchema.parse(request.body);
  response.status(201).json({ quote: await createQuote(orderId, quote, request.currentUser!.id, request.requestId, request.ip, request.get("user-agent")) });
});
enrutadorOrdenes.put("/:orderId/quotes/:quoteId", async (request, response) => {
  const orderId = Number(request.params.orderId); const quoteId = Number(request.params.quoteId);
  if (!Number.isSafeInteger(orderId) || !Number.isSafeInteger(quoteId) || orderId < 1 || quoteId < 1) throw new AppError(400, "INVALID_QUOTE", "La cotización no es válida.");
  const quote = quoteSchema.parse(request.body);
  response.json({ quote: await updateQuote(orderId, quoteId, { currency: quote.currency, noParts: quote.noParts, applyIgv: quote.applyIgv, lines: quote.lines }, request.currentUser!.id, request.requestId, request.ip, request.get("user-agent")) });
});
enrutadorOrdenes.delete("/:orderId/quotes/:quoteId", async (request, response) => {
  const orderId = Number(request.params.orderId); const quoteId = Number(request.params.quoteId);
  if (!Number.isSafeInteger(orderId) || !Number.isSafeInteger(quoteId) || orderId < 1 || quoteId < 1) throw new AppError(400, "INVALID_QUOTE", "La cotización no es válida.");
  await deleteQuote(orderId, quoteId, request.currentUser!.id, request.requestId, request.ip, request.get("user-agent"));
  response.status(204).end();
});
async function quoteTransition(request: import("express").Request, response: import("express").Response, action: "SEND" | "APPROVE") {
  const orderId = Number(request.params.orderId); const quoteId = Number(request.params.quoteId);
  if (!Number.isSafeInteger(orderId) || !Number.isSafeInteger(quoteId) || orderId < 1 || quoteId < 1) throw new AppError(400, "INVALID_QUOTE", "La cotización no es válida.");
  response.json({ quote: await transitionQuote(orderId, quoteId, action, request.currentUser!.id, request.requestId, request.ip, request.get("user-agent")) });
}
enrutadorOrdenes.post("/:orderId/quotes/:quoteId/send", (request, response) => quoteTransition(request, response, "SEND"));
enrutadorOrdenes.post("/:orderId/quotes/:quoteId/approve", (request, response) => quoteTransition(request, response, "APPROVE"));
const partUpdateSchema = z.object({ receivedQuantity: z.number().min(0), partialReceived: z.boolean().optional(), managementStatus: z.enum(["POR_GESTIONAR", "PEDIDO", "EN_TALLER"]), quality: z.enum(["ORIGINAL", "ALTERNATIVO"]), partCode: z.string().trim().max(120).optional(), expectedDate: z.string().date().optional().or(z.literal("")), providerId: z.number().int().positive().optional().nullable(), notes: z.string().trim().max(4000).optional() });
enrutadorOrdenes.get("/parts/workbench", async (request, response) => response.json({ ...await partsPage(listQuerySchema.parse(request.query)), providers: await listPartProviders(typeof request.query.brand === "string" ? request.query.brand : undefined, typeof request.query.quality === "string" ? request.query.quality : undefined) }));
enrutadorOrdenes.get("/:orderId/parts", async (request, response) => {
  const orderId = Number(request.params.orderId); if (!Number.isSafeInteger(orderId) || orderId < 1) throw new AppError(400, "INVALID_ORDER", "La orden no es válida.");
  response.json({ parts: await listParts(orderId), logistics: await getPartsLogistics(orderId) });
});
enrutadorOrdenes.patch("/parts/:partId", async (request, response) => {
  const partId = Number(request.params.partId); if (!Number.isSafeInteger(partId) || partId < 1) throw new AppError(400, "INVALID_PART", "El repuesto no es válido.");
  response.json({ part: await updatePart(partId, partUpdateSchema.parse(request.body), request.currentUser!.id, request.requestId, request.ip, request.get("user-agent")) });
});
const logisticsSchema = z.object({ freightRequested: z.boolean(), freightAmount: z.number().min(0).optional().nullable(), freightPayment: z.enum(["PENDIENTE", "PARCIAL", "PAGADO"]), expansionRequired: z.boolean(), owner: z.string().trim().max(180).optional(), notes: z.string().trim().max(4000).optional() });
enrutadorOrdenes.put("/:orderId/parts/logistics", async (request, response) => {
  const orderId = Number(request.params.orderId); if (!Number.isSafeInteger(orderId) || orderId < 1) throw new AppError(400, "INVALID_ORDER", "La orden no es válida.");
  response.json({ logistics: await updatePartsLogistics(orderId, logisticsSchema.parse(request.body), request.currentUser!.id, request.requestId, request.ip, request.get("user-agent")) });
});
enrutadorOrdenes.post("/:orderId/start-repair", async (request, response) => {
  const orderId = Number(request.params.orderId); if (!Number.isSafeInteger(orderId) || orderId < 1) throw new AppError(400, "INVALID_ORDER", "La orden no es válida.");
  await startRepair(orderId, request.currentUser!.id, request.requestId, request.ip, request.get("user-agent")); response.status(204).end();
});
const finalControlContext = (request: import("express").Request) => ({ actorUserId: request.currentUser!.id, requestId: request.requestId, ipAddress: request.ip, userAgent: request.get("user-agent") });
const finalControlOrderId = (request: import("express").Request) => { const orderId = Number(request.params.orderId); if (!Number.isSafeInteger(orderId) || orderId < 1) throw new AppError(400, "INVALID_ORDER", "La orden no es válida."); return orderId; };
enrutadorOrdenes.get("/:orderId/final-control", async (request, response) => response.json({ control: await getFinalControl(finalControlOrderId(request)) }));
enrutadorOrdenes.put("/:orderId/final-control/labor/:quoteLineId", async (request, response) => { const quoteLineId = Number(request.params.quoteLineId); if (!Number.isSafeInteger(quoteLineId) || quoteLineId < 1) throw new AppError(400, "INVALID_LABOR_LINE", "La partida no es válida."); await setLaborVerification(finalControlOrderId(request), quoteLineId, z.object({ verified: z.boolean() }).parse(request.body).verified, finalControlContext(request)); response.status(204).end(); });
enrutadorOrdenes.put("/:orderId/final-control/labor", async (request, response) => { await setAllLaborVerifications(finalControlOrderId(request), z.object({ verified: z.boolean() }).parse(request.body).verified, finalControlContext(request)); response.status(204).end(); });
enrutadorOrdenes.post("/:orderId/final-control/complete", async (request, response) => { await completeFinalControl(finalControlOrderId(request), finalControlContext(request)); response.status(204).end(); });
enrutadorOrdenes.post("/:orderId/final-control/reopen", async (request, response) => { await reopenFinalControl(finalControlOrderId(request), z.object({ reason: z.string().trim().min(1).max(1000) }).parse(request.body).reason, finalControlContext(request)); response.status(204).end(); });
enrutadorOrdenes.post("/:orderId/final-control/publish", async (request, response) => { await publishReadyForPickup(finalControlOrderId(request), z.object({ channel: z.string().trim().max(80).optional(), note: z.string().trim().max(1000).optional() }).parse(request.body), finalControlContext(request)); response.status(204).end(); });
enrutadorOrdenes.post("/:orderId/final-control/deliver", async (request, response) => { z.object({ conformityAcknowledged: z.literal(true) }).parse(request.body); await deliverOrder(finalControlOrderId(request), finalControlContext(request)); response.status(204).end(); });
enrutadorOrdenes.post("/", async (request, response) => {
  const input = createOrderSchema.parse(request.body);
  const order = await createOrder(
    input,
    request.currentUser!.id,
    request.requestId,
    request.ip,
    request.get("user-agent"),
  );
  response.status(201).json({ order });
});
