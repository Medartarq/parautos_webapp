import { beforeEach, describe, expect, it, vi } from "vitest";

const database = vi.hoisted(() => ({ pool: { query: vi.fn() } }));
vi.mock("../../db/pool.js", () => ({ getPool: () => database.pool }));

import { dismissNotifications, getNotifications, upsertNotification } from "./servicio.js";

const asesor = { id: 7, names: "Asesor Uno", username: "asesor", email: "asesor@parautos.pe", role: "ASESOR" as const };

describe("typed notifications", () => {
  beforeEach(() => vi.clearAllMocks());

  it("upserts parts events with a stable key and truncates long messages", async () => {
    database.pool.query.mockResolvedValue({ affectedRows: 1 });
    await upsertNotification(database.pool as never, {
      key: "PARTS_REQUEST_CREATED:request:10",
      category: "REPUESTOS",
      eventType: "PARTS_REQUEST_CREATED",
      severity: "INFO",
      title: "Nueva solicitud",
      message: "x".repeat(700),
      partsRequestId: 10,
      assigneeUserId: 7,
      metadata: { plate: "ABC-123" },
    });
    const [sql, values] = database.pool.query.mock.calls[0]!;
    expect(String(sql)).toContain("ON DUPLICATE KEY UPDATE");
    expect(values[0]).toBe("PARTS_REQUEST_CREATED:request:10");
    expect(String(values[5])).toHaveLength(500);
    expect(values[12]).toBe(JSON.stringify({ plate: "ABC-123" }));
  });

  it("combines persisted and derived notifications, removes dismissals and sorts by severity", async () => {
    database.pool.query.mockImplementation((sql: string) => {
      const text = String(sql);
      if (text.includes("FROM notification_dismissals")) return Promise.resolve([{ notificationKey: "dismissed-key" }]);
      if (text.includes("FROM notifications n")) return Promise.resolve([
        {
          notificationKey: "PARTS_MOVEMENT:movement:1", category: "REPUESTOS", eventType: "PARTS_RECEIVED_DAMAGED",
          severity: "CRITICAL", title: "Repuesto dañado", message: "REP-1 · ABC-123",
          entityType: "parts_line_movement", entityId: 1, partsRequestId: 3, orderId: 4,
          assigneeUserId: 7, createdAt: new Date("2026-12-10T10:00:00Z"),
        },
        {
          notificationKey: "dismissed-key", category: "REPUESTOS", eventType: "PARTS_RECEIVED",
          severity: "INFO", title: "Oculta", createdAt: new Date("2026-12-10T09:00:00Z"),
        },
      ]);
      if (text.includes("ORDER_DIAGNOSIS_PENDING")) return Promise.resolve([{
        notificationKey: "ORDER_DIAGNOSIS_PENDING:order:4", category: "DIAGNOSTICO",
        eventType: "ORDER_DIAGNOSIS_PENDING", severity: "WARNING", title: "Diagnóstico pendiente",
        orderId: 4, assigneeUserId: 7, createdAt: "2026-12-10T08:00:00Z",
      }]);
      if (text.includes("PARTS_LINE_PENDING_MANAGEMENT")) return Promise.resolve([{
        notificationKey: "PARTS_LINE_PENDING_MANAGEMENT:line:9", category: "REPUESTOS",
        eventType: "PARTS_LINE_PENDING_MANAGEMENT", severity: "WARNING", title: "Repuesto por gestionar",
        partsRequestId: 3, partsRequestLineId: 9, orderId: 4, assigneeUserId: 7,
        createdAt: "2026-12-10T07:00:00Z",
      }]);
      if (text.includes("receivedQuantity")) return Promise.resolve([{
        partsRequestId: 3, requestNumber: "REP-1", orderId: 4, totalQuantity: "2", receivedQuantity: "2",
        deliveredQuantity: "0", completedLines: 1, totalLines: 1, plate: "ABC-123", updatedAt: new Date("2026-12-10T06:00:00Z"),
      }]);
      return Promise.resolve([]);
    });

    const result = await getNotifications(asesor);

    expect(result.total).toBe(4);
    expect(result.items.map((item) => item.key)).toEqual([
      "PARTS_MOVEMENT:movement:1",
      "ORDER_DIAGNOSIS_PENDING:order:4",
      "PARTS_LINE_PENDING_MANAGEMENT:line:9",
      "PARTS_READY_FOR_REPAIR:request:3",
    ]);
    expect(result.categories).toContainEqual({ category: "DIAGNOSTICO", count: 1 });
    expect(result.categories).toContainEqual({ category: "REPUESTOS", count: 3 });
    expect(result.items.some((item) => item.key === "dismissed-key")).toBe(false);
    expect(result.items.find((item) => item.key === "PARTS_READY_FOR_REPAIR:request:3")?.severity).toBe("SUCCESS");
  });

  it("dismisses unique keys in one bulk statement for the current user only", async () => {
    database.pool.query.mockResolvedValue({ affectedRows: 2 });
    const result = await dismissNotifications(7, ["a", "a", " b ", ""]);
    expect(result.dismissed).toBe(2);
    const [sql, values] = database.pool.query.mock.calls[0]!;
    expect(String(sql)).toContain("INSERT INTO notification_dismissals");
    expect(values).toEqual([7, "a", 7, "b"]);
  });
});
