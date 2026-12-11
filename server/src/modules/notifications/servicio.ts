import type {
  CurrentUser,
  NotificationCategory,
  NotificationItem,
  NotificationSeverity,
  NotificationsResponse,
} from "@parautos/shared";
import { getPool } from "../../db/pool.js";
import { snapshotIdentityColumn } from "../orders/captura-recepcion.js";

type Queryable = {
  query<T = any>(sql: string, values?: unknown[]): Promise<T>;
};

type PersistedNotificationInput = {
  key: string;
  category: NotificationCategory;
  eventType: string;
  severity: NotificationSeverity;
  title: string;
  message?: string;
  entityType?: string;
  entityId?: number;
  orderId?: number | null;
  partsRequestId?: number | null;
  partsRequestLineId?: number | null;
  assigneeUserId?: number | null;
  metadata?: Record<string, unknown>;
};

type PartsRequestIdentity = {
  id: number;
  requestNumber: string;
  orderId?: number | null;
  ownerUserId: number;
  clientName?: string | null;
  plate: string;
};

const categoryOrder: NotificationCategory[] = [
  "ORDENES",
  "DIAGNOSTICO",
  "COTIZACIONES",
  "REPUESTOS",
  "CONTROL",
];

const severityRank: Record<NotificationSeverity, number> = {
  CRITICAL: 0,
  WARNING: 1,
  INFO: 2,
  SUCCESS: 3,
};

function parseMetadata(value: unknown): Record<string, unknown> | undefined {
  if (!value) return undefined;
  if (typeof value !== "string") return value as Record<string, unknown>;
  try {
    return JSON.parse(value) as Record<string, unknown>;
  } catch {
    return undefined;
  }
}

function numberOrUndefined(value: unknown): number | undefined {
  return value === null || value === undefined ? undefined : Number(value);
}

function toItem(row: Record<string, any>): NotificationItem {
  return {
    key: String(row.notificationKey),
    category: row.category as NotificationCategory,
    eventType: String(row.eventType),
    severity: row.severity as NotificationSeverity,
    title: String(row.title),
    message: row.message || undefined,
    entityType: row.entityType || undefined,
    entityId: numberOrUndefined(row.entityId),
    orderId: numberOrUndefined(row.orderId),
    orderNumber: row.orderNumber || undefined,
    partsRequestId: numberOrUndefined(row.partsRequestId),
    partsRequestLineId: numberOrUndefined(row.partsRequestLineId),
    requestNumber: row.requestNumber || undefined,
    plate: row.plate || undefined,
    client: row.client || undefined,
    assigneeUserId: numberOrUndefined(row.assigneeUserId),
    metadata: parseMetadata(row.metadata),
    createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt),
  };
}

export async function upsertNotification(db: Queryable, input: PersistedNotificationInput): Promise<void> {
  await db.query(
    `INSERT INTO notifications
      (notification_key, category, event_type, severity, title, message, entity_type, entity_id, order_id, parts_request_id, parts_request_line_id, assignee_user_id, metadata)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
      category=VALUES(category), event_type=VALUES(event_type), severity=VALUES(severity),
      title=VALUES(title), message=VALUES(message), entity_type=VALUES(entity_type),
      entity_id=VALUES(entity_id), order_id=VALUES(order_id), parts_request_id=VALUES(parts_request_id),
      parts_request_line_id=VALUES(parts_request_line_id), assignee_user_id=VALUES(assignee_user_id),
      metadata=VALUES(metadata), updated_at=CURRENT_TIMESTAMP(6)`,
    [
      input.key,
      input.category,
      input.eventType,
      input.severity,
      input.title.slice(0, 180),
      input.message ? input.message.slice(0, 500) : null,
      input.entityType || null,
      input.entityId ?? null,
      input.orderId ?? null,
      input.partsRequestId ?? null,
      input.partsRequestLineId ?? null,
      input.assigneeUserId ?? null,
      input.metadata ? JSON.stringify(input.metadata) : null,
    ],
  );
}

async function requestIdentity(db: Queryable, requestId: number): Promise<PartsRequestIdentity | undefined> {
  return (await db.query<any[]>(
    `SELECT r.id, r.request_number AS requestNumber, r.order_id AS orderId, r.owner_user_id AS ownerUserId,
            r.client_name AS clientName, v.plate
     FROM parts_requests r JOIN parts_vehicle_profiles v ON v.id=r.vehicle_profile_id
     WHERE r.id=?`,
    [requestId],
  ))[0];
}

function requestLabel(identity: PartsRequestIdentity): string {
  return [identity.requestNumber, identity.plate, identity.clientName].filter(Boolean).join(" · ");
}

export async function notificarSolicitudCreada(db: Queryable, requestId: number, actorUserId: number): Promise<void> {
  const identity = await requestIdentity(db, requestId);
  if (!identity) return;
  await upsertNotification(db, {
    key: `PARTS_REQUEST_CREATED:request:${requestId}`,
    category: "REPUESTOS",
    eventType: "PARTS_REQUEST_CREATED",
    severity: "INFO",
    title: "Nueva solicitud de repuestos",
    message: requestLabel(identity),
    entityType: "parts_request",
    entityId: requestId,
    orderId: identity.orderId ?? null,
    partsRequestId: requestId,
    assigneeUserId: identity.ownerUserId,
    metadata: { requestNumber: identity.requestNumber, plate: identity.plate, actorUserId },
  });
}

export async function notificarLineaActualizada(
  db: Queryable,
  lineId: number,
  change: {
    previousManagementStatus: string;
    managementStatus: string;
    previousProviderId?: number | null;
    providerId?: number | null;
    providerName?: string | null;
  },
): Promise<void> {
  const row = (await db.query<any[]>(
    `SELECT l.id, l.description, r.id AS requestId, r.request_number AS requestNumber, r.order_id AS orderId,
            r.owner_user_id AS ownerUserId, r.client_name AS clientName, v.plate
     FROM parts_request_lines l
     JOIN parts_requests r ON r.id=l.request_id
     JOIN parts_vehicle_profiles v ON v.id=r.vehicle_profile_id
     WHERE l.id=?`,
    [lineId],
  ))[0];
  if (!row) return;
  const identity: PartsRequestIdentity = {
    id: Number(row.requestId),
    requestNumber: row.requestNumber,
    orderId: row.orderId,
    ownerUserId: Number(row.ownerUserId),
    clientName: row.clientName,
    plate: row.plate,
  };
  const detail = [row.requestNumber, row.plate, row.description].filter(Boolean).join(" · ");
  if (change.previousManagementStatus !== "PEDIDO" && change.managementStatus === "PEDIDO") {
    await upsertNotification(db, {
      key: `PARTS_LINE_ORDERED:line:${lineId}:${Date.now()}`,
      category: "REPUESTOS",
      eventType: "PARTS_LINE_ORDERED",
      severity: "INFO",
      title: "Repuesto pedido al proveedor",
      message: change.providerName ? `${detail} · ${change.providerName}` : detail,
      entityType: "parts_request_line",
      entityId: lineId,
      orderId: identity.orderId ?? null,
      partsRequestId: identity.id,
      partsRequestLineId: lineId,
      assigneeUserId: identity.ownerUserId,
      metadata: { requestNumber: identity.requestNumber, plate: identity.plate },
    });
    return;
  }
  if (change.providerId && change.providerId !== change.previousProviderId) {
    await upsertNotification(db, {
      key: `PARTS_PROVIDER_ASSIGNED:line:${lineId}:${Date.now()}`,
      category: "REPUESTOS",
      eventType: "PARTS_PROVIDER_ASSIGNED",
      severity: "INFO",
      title: "Proveedor asignado a repuesto",
      message: change.providerName ? `${detail} · ${change.providerName}` : detail,
      entityType: "parts_request_line",
      entityId: lineId,
      orderId: identity.orderId ?? null,
      partsRequestId: identity.id,
      partsRequestLineId: lineId,
      assigneeUserId: identity.ownerUserId,
      metadata: { requestNumber: identity.requestNumber, plate: identity.plate },
    });
  }
}

const movementLabels: Record<string, { eventType: string; severity: NotificationSeverity; title: string }> = {
  RECEPCION_CONFORME: { eventType: "PARTS_RECEIVED", severity: "INFO", title: "Recepción de repuesto registrada" },
  RECEPCION_DANADO: { eventType: "PARTS_RECEIVED_DAMAGED", severity: "CRITICAL", title: "Repuesto recibido dañado" },
  RECEPCION_EQUIVOCADO: { eventType: "PARTS_RECEIVED_WRONG", severity: "CRITICAL", title: "Repuesto recibido no corresponde" },
  ENTREGA_TECNICO: { eventType: "PARTS_DELIVERED_TO_TECHNICIAN", severity: "SUCCESS", title: "Repuesto entregado al técnico" },
  INSTALACION: { eventType: "PARTS_INSTALLED", severity: "SUCCESS", title: "Repuesto instalado" },
  DEVOLUCION_TECNICO: { eventType: "PARTS_RETURNED_BY_TECHNICIAN", severity: "WARNING", title: "Repuesto devuelto por el técnico" },
  DEVOLUCION_PROVEEDOR: { eventType: "PARTS_RETURNED_BY_PROVIDER", severity: "WARNING", title: "Repuesto devuelto al proveedor" },
  REPOSICION: { eventType: "PARTS_REPLACEMENT_REQUESTED", severity: "WARNING", title: "Reposición de repuesto solicitada" },
  AJUSTE: { eventType: "PARTS_ADJUSTMENT", severity: "INFO", title: "Ajuste de repuesto registrado" },
};

export async function notificarMovimiento(db: Queryable, movementId: number, actorUserId: number): Promise<void> {
  const row = (await db.query<any[]>(
    `SELECT m.id, m.movement_type AS movementType, m.quantity, m.reason, t.name AS technicianName,
            l.id AS lineId, l.description, r.id AS requestId, r.request_number AS requestNumber,
            r.order_id AS orderId, r.owner_user_id AS ownerUserId, r.client_name AS clientName, v.plate
     FROM parts_line_movements m
     JOIN parts_request_lines l ON l.id=m.line_id
     JOIN parts_requests r ON r.id=l.request_id
     JOIN parts_vehicle_profiles v ON v.id=r.vehicle_profile_id
     LEFT JOIN part_technicians t ON t.id=m.technician_id
     WHERE m.id=?`,
    [movementId],
  ))[0];
  if (!row) return;
  const meta = movementLabels[row.movementType];
  if (!meta) return;
  const message = [
    row.requestNumber,
    row.plate,
    row.description,
    `${Number(row.quantity)} un.`,
    row.technicianName,
    row.reason,
  ].filter(Boolean).join(" · ");
  await upsertNotification(db, {
    key: `PARTS_MOVEMENT:movement:${movementId}`,
    category: "REPUESTOS",
    eventType: meta.eventType,
    severity: meta.severity,
    title: meta.title,
    message,
    entityType: "parts_line_movement",
    entityId: movementId,
    orderId: row.orderId ?? null,
    partsRequestId: Number(row.requestId),
    partsRequestLineId: Number(row.lineId),
    assigneeUserId: Number(row.ownerUserId),
    metadata: {
      requestNumber: row.requestNumber,
      plate: row.plate,
      movementType: row.movementType,
      quantity: Number(row.quantity),
      actorUserId,
    },
  });
}

async function notifyRequestStatus(
  db: Queryable,
  requestId: number,
  actorUserId: number,
  eventType: "PARTS_REQUEST_CLOSED" | "PARTS_REQUEST_CANCELLED",
): Promise<void> {
  const identity = await requestIdentity(db, requestId);
  if (!identity) return;
  const closed = eventType === "PARTS_REQUEST_CLOSED";
  await upsertNotification(db, {
    key: `${eventType}:request:${requestId}`,
    category: "REPUESTOS",
    eventType,
    severity: closed ? "SUCCESS" : "WARNING",
    title: closed ? "Solicitud de repuestos cerrada" : "Solicitud de repuestos cancelada",
    message: requestLabel(identity),
    entityType: "parts_request",
    entityId: requestId,
    orderId: identity.orderId ?? null,
    partsRequestId: requestId,
    assigneeUserId: identity.ownerUserId,
    metadata: { requestNumber: identity.requestNumber, plate: identity.plate, actorUserId },
  });
}

export async function notificarSolicitudCerrada(db: Queryable, requestId: number, actorUserId: number): Promise<void> {
  await notifyRequestStatus(db, requestId, actorUserId, "PARTS_REQUEST_CLOSED");
}

export async function notificarSolicitudCancelada(db: Queryable, requestId: number, actorUserId: number): Promise<void> {
  await notifyRequestStatus(db, requestId, actorUserId, "PARTS_REQUEST_CANCELLED");
}

function orderNotificationQuery(options: {
  keyPrefix: string;
  eventType: string;
  category: NotificationCategory;
  severity: NotificationSeverity;
  title: string;
  where: string;
  joins?: string;
}): string {
  const client = snapshotIdentityColumn("client", "c.full_name");
  const plate = snapshotIdentityColumn("plate", "v.plate");
  return `SELECT CONCAT('${options.keyPrefix}', o.id) AS notificationKey,
                 '${options.category}' AS category, '${options.eventType}' AS eventType, '${options.severity}' AS severity,
                 '${options.title}' AS title,
                 CONCAT(COALESCE(o.order_number, o.public_code), ' · ', ${plate}, ' · ', ${client}) AS message,
                 'service_order' AS entityType, o.id AS entityId, o.id AS orderId,
                 o.advisor_user_id AS assigneeUserId, ${client} AS client, ${plate} AS plate,
                 COALESCE(o.order_number, o.public_code) AS orderNumber, o.created_at AS createdAt
          FROM service_orders o
          JOIN client_vehicles cv ON cv.id=o.client_vehicle_id
          JOIN clients c ON c.id=cv.client_id
          JOIN vehicles v ON v.id=cv.vehicle_id
          LEFT JOIN reception_snapshots rs ON rs.order_id=o.id
          ${options.joins || ""}
          WHERE ${options.where} AND (? = 1 OR o.advisor_user_id = ?)
          ORDER BY o.created_at ASC, o.id ASC
          LIMIT 200`;
}

async function derivedOrderNotifications(pool: Queryable, isAdmin: boolean, viewerId: number): Promise<NotificationItem[]> {
  const admin = isAdmin ? 1 : 0;
  const queries = [
    orderNotificationQuery({
      keyPrefix: "ORDER_DIAGNOSIS_PENDING:order:",
      eventType: "ORDER_DIAGNOSIS_PENDING",
      category: "DIAGNOSTICO",
      severity: "WARNING",
      title: "Diagnóstico pendiente de subir",
      where: "o.diagnosis_pending_reminder = 1 AND o.internal_status NOT IN ('ENTREGADA', 'CANCELADA')",
    }),
    orderNotificationQuery({
      keyPrefix: "ORDER_QUOTE_PENDING:order:",
      eventType: "ORDER_QUOTE_PENDING",
      category: "COTIZACIONES",
      severity: "WARNING",
      title: "Cotización pendiente de crear",
      where: "o.diagnosis_pending_reminder = 0 AND o.internal_status = 'COTIZACION_PENDIENTE' AND NOT EXISTS (SELECT 1 FROM quote_versions q WHERE q.order_id = o.id)",
    }),
    orderNotificationQuery({
      keyPrefix: "ORDER_CHECKLIST_PENDING:order:",
      eventType: "ORDER_CHECKLIST_PENDING",
      category: "ORDENES",
      severity: "CRITICAL",
      title: "Checklist de recepción pendiente",
      joins: "JOIN receptions r ON r.order_id=o.id",
      where: "r.checklist_pending = 1 AND o.internal_status NOT IN ('ENTREGADA', 'CANCELADA')",
    }),
    orderNotificationQuery({
      keyPrefix: "ORDER_READY_FOR_DELIVERY:order:",
      eventType: "ORDER_READY_FOR_DELIVERY",
      category: "CONTROL",
      severity: "SUCCESS",
      title: "Vehículo listo para entrega",
      where: "o.internal_status = 'LISTA_PARA_ENTREGA'",
    }),
  ];
  const rows = (await Promise.all(queries.map((sql) => pool.query<any[]>(sql, [admin, viewerId])))).flat();
  return rows.map(toItem);
}

async function derivedPartsNotifications(pool: Queryable, isAdmin: boolean, viewerId: number): Promise<NotificationItem[]> {
  const admin = isAdmin ? 1 : 0;
  const visibility = "(? = 1 OR r.owner_user_id = ? OR o.advisor_user_id = ?)";
  const baseJoins = `FROM parts_request_lines l
    JOIN parts_requests r ON r.id=l.request_id
    JOIN parts_vehicle_profiles v ON v.id=r.vehicle_profile_id
    LEFT JOIN service_orders o ON o.id=r.order_id`;
  const [pendingManagement, overdue, progress] = await Promise.all([
    pool.query<any[]>(
      `SELECT CONCAT('PARTS_LINE_PENDING_MANAGEMENT:line:', l.id) AS notificationKey,
              'REPUESTOS' AS category, 'PARTS_LINE_PENDING_MANAGEMENT' AS eventType, 'WARNING' AS severity,
              'Repuesto por gestionar' AS title,
              CONCAT(r.request_number, ' · ', v.plate, ' · ', l.description, ' (', l.quantity, ' un.)') AS message,
              'parts_request_line' AS entityType, l.id AS entityId, r.id AS partsRequestId,
              l.id AS partsRequestLineId, COALESCE(o.advisor_user_id, r.owner_user_id) AS assigneeUserId,
              r.order_id AS orderId, COALESCE(o.order_number, o.public_code) AS orderNumber,
              r.request_number AS requestNumber, v.plate, r.client_name AS client, l.created_at AS createdAt
       ${baseJoins}
       WHERE r.status IN ('BORRADOR','ABIERTA') AND l.management_status='POR_GESTIONAR'
         AND ${visibility}
       ORDER BY l.created_at ASC LIMIT 200`,
      [admin, viewerId, viewerId],
    ),
    pool.query<any[]>(
      `SELECT CONCAT('PARTS_LINE_OVERDUE:line:', l.id) AS notificationKey,
              'REPUESTOS' AS category, 'PARTS_LINE_OVERDUE' AS eventType, 'CRITICAL' AS severity,
              'Repuesto vencido sin recibir' AS title,
              CONCAT(r.request_number, ' · ', v.plate, ' · ', l.description, ' · ETA ',
                DATE_FORMAT(l.expected_date, '%d/%m/%Y'), ' · ', DATEDIFF(CURDATE(), l.expected_date), ' día(s) de atraso') AS message,
              'parts_request_line' AS entityType, l.id AS entityId, r.id AS partsRequestId,
              l.id AS partsRequestLineId, COALESCE(o.advisor_user_id, r.owner_user_id) AS assigneeUserId,
              r.order_id AS orderId, COALESCE(o.order_number, o.public_code) AS orderNumber,
              r.request_number AS requestNumber, v.plate, r.client_name AS client, l.created_at AS createdAt
       ${baseJoins}
       WHERE r.status IN ('BORRADOR','ABIERTA') AND l.management_status='PEDIDO'
         AND l.expected_date IS NOT NULL AND l.expected_date < CURDATE()
         AND (SELECT COALESCE(SUM(m.quantity), 0) FROM parts_line_movements m
              WHERE m.line_id=l.id AND m.movement_type='RECEPCION_CONFORME') < l.quantity
         AND ${visibility}
       ORDER BY l.expected_date ASC LIMIT 200`,
      [admin, viewerId, viewerId],
    ),
    pool.query<any[]>(
      `SELECT r.id AS partsRequestId, r.request_number AS requestNumber, r.order_id AS orderId,
              COALESCE(o.order_number, o.public_code) AS orderNumber, o.internal_status AS orderStatus,
              COALESCE(o.advisor_user_id, r.owner_user_id) AS assigneeUserId,
              v.plate, r.client_name AS client, r.created_at AS createdAt, r.updated_at AS updatedAt,
              SUM(l.quantity) AS totalQuantity, SUM(COALESCE(rec.received, 0)) AS receivedQuantity,
              SUM(COALESCE(del.delivered, 0)) AS deliveredQuantity,
              SUM(CASE WHEN COALESCE(rec.received, 0) >= l.quantity THEN 1 ELSE 0 END) AS completedLines,
              COUNT(l.id) AS totalLines
       FROM parts_requests r
       JOIN parts_vehicle_profiles v ON v.id=r.vehicle_profile_id
       JOIN parts_request_lines l ON l.request_id=r.id AND l.management_status<>'CANCELADO'
       LEFT JOIN (SELECT line_id, SUM(quantity) AS received FROM parts_line_movements
                  WHERE movement_type='RECEPCION_CONFORME' GROUP BY line_id) rec ON rec.line_id=l.id
       LEFT JOIN (SELECT line_id,
                         SUM(CASE WHEN movement_type='ENTREGA_TECNICO' THEN quantity
                                  WHEN movement_type IN ('INSTALACION','DEVOLUCION_TECNICO') THEN -quantity
                                  ELSE 0 END) AS delivered
                  FROM parts_line_movements GROUP BY line_id) del ON del.line_id=l.id
       LEFT JOIN service_orders o ON o.id=r.order_id
       WHERE r.status IN ('BORRADOR','ABIERTA') AND ${visibility}
       GROUP BY r.id, o.internal_status
       HAVING COUNT(l.id) > 0
       ORDER BY r.updated_at DESC LIMIT 200`,
      [admin, viewerId, viewerId],
    ),
  ]);
  const items: NotificationItem[] = [
    ...pendingManagement.map(toItem),
    ...overdue.map(toItem),
  ];
  for (const row of progress) {
    const total = Number(row.totalQuantity);
    const received = Number(row.receivedQuantity);
    const delivered = Number(row.deliveredQuantity);
    const totalLines = Number(row.totalLines);
    const completedLines = Number(row.completedLines);
    if (total <= 0) continue;
    const base = {
      category: "REPUESTOS" as const,
      entityType: "parts_request",
      entityId: Number(row.partsRequestId),
      orderId: numberOrUndefined(row.orderId),
      orderNumber: row.orderNumber || undefined,
      partsRequestId: Number(row.partsRequestId),
      requestNumber: row.requestNumber,
      plate: row.plate,
      client: row.client || undefined,
      assigneeUserId: numberOrUndefined(row.assigneeUserId),
      createdAt: row.updatedAt instanceof Date ? row.updatedAt.toISOString() : String(row.updatedAt || row.createdAt),
    };
    if (completedLines >= totalLines) {
      if (["EN_REPARACION", "LISTA_PARA_ENTREGA", "ENTREGADA", "CANCELADA"].includes(row.orderStatus)) continue;
      if (delivered >= total) continue;
      items.push({
        ...base,
        key: `PARTS_READY_FOR_REPAIR:request:${row.partsRequestId}`,
        eventType: "PARTS_READY_FOR_REPAIR",
        severity: "SUCCESS",
        title: row.orderStatus === "ESPERA_REPUESTOS" ? "Repuestos listos: inicie la reparación" : "Repuestos listos para reparación",
        message: `${row.requestNumber} · ${row.plate} · todas las piezas están disponibles en taller`,
        metadata: { totalQuantity: total, receivedQuantity: received, orderStatus: row.orderStatus },
      });
    } else if (received > 0) {
      items.push({
        ...base,
        key: `PARTS_RECEIVED_PARTIAL:request:${row.partsRequestId}`,
        eventType: "PARTS_RECEIVED_PARTIAL",
        severity: "WARNING",
        title: "Recepción parcial de repuestos",
        message: `${row.requestNumber} · ${row.plate} · recibido ${received} de ${total} un.`,
        metadata: { totalQuantity: total, receivedQuantity: received },
      });
    }
  }
  return items;
}

export async function getNotifications(user: CurrentUser): Promise<NotificationsResponse> {
  const pool = getPool();
  const isAdmin = user.role !== "ASESOR";
  const admin = isAdmin ? 1 : 0;
  const [dismissedRows, persistedRows, orderItems, partsItems] = await Promise.all([
    pool.query<Array<{ notificationKey: string }>>(
      "SELECT notification_key AS notificationKey FROM notification_dismissals WHERE user_id=?",
      [user.id],
    ),
    pool.query<any[]>(
      `SELECT n.notification_key AS notificationKey, n.category, n.event_type AS eventType, n.severity,
              n.title, n.message, n.entity_type AS entityType, n.entity_id AS entityId,
              n.order_id AS orderId, n.parts_request_id AS partsRequestId,
              n.parts_request_line_id AS partsRequestLineId, n.assignee_user_id AS assigneeUserId,
              n.metadata, n.created_at AS createdAt,
              COALESCE(o.order_number, o.public_code) AS orderNumber,
              r.request_number AS requestNumber, v.plate, r.client_name AS client
       FROM notifications n
       LEFT JOIN parts_requests r ON r.id=n.parts_request_id
       LEFT JOIN parts_vehicle_profiles v ON v.id=r.vehicle_profile_id
       LEFT JOIN service_orders o ON o.id=COALESCE(n.order_id, r.order_id)
       WHERE (? = 1 OR n.assignee_user_id IS NULL OR n.assignee_user_id = ?
              OR EXISTS (
                SELECT 1 FROM parts_requests pr
                LEFT JOIN service_orders so ON so.id=pr.order_id
                WHERE pr.id=n.parts_request_id AND (pr.owner_user_id=? OR so.advisor_user_id=?)
              ))
       ORDER BY n.created_at DESC
       LIMIT 500`,
      [admin, user.id, user.id, user.id],
    ),
    derivedOrderNotifications(pool, isAdmin, user.id),
    derivedPartsNotifications(pool, isAdmin, user.id),
  ]);
  const dismissed = new Set(dismissedRows.map((row) => row.notificationKey));
  const unique = new Map<string, NotificationItem>();
  for (const item of [...persistedRows.map(toItem), ...orderItems, ...partsItems]) {
    if (dismissed.has(item.key) || unique.has(item.key)) continue;
    unique.set(item.key, item);
  }
  const items = [...unique.values()].sort((left, right) => {
    const severity = severityRank[left.severity] - severityRank[right.severity];
    if (severity !== 0) return severity;
    return new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime();
  });
  return {
    total: items.length,
    categories: categoryOrder.map((category) => ({
      category,
      count: items.filter((item) => item.category === category).length,
    })),
    items,
  };
}

export async function dismissNotifications(userId: number, keys: string[]): Promise<{ dismissed: number }> {
  const unique = [...new Set(keys.map((key) => key.trim()).filter(Boolean))];
  if (!unique.length) return { dismissed: 0 };
  const values = unique.map(() => "(?, ?)").join(",");
  await getPool().query(
    `INSERT INTO notification_dismissals (user_id, notification_key) VALUES ${values}
     ON DUPLICATE KEY UPDATE dismissed_at=CURRENT_TIMESTAMP(6)`,
    unique.flatMap((key) => [userId, key]),
  );
  return { dismissed: unique.length };
}

export async function dismissCategory(user: CurrentUser, category: NotificationCategory): Promise<{ dismissed: number }> {
  const current = await getNotifications(user);
  const keys = current.items.filter((item) => item.category === category).map((item) => item.key);
  return dismissNotifications(user.id, keys);
}
