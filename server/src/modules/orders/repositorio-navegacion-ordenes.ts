import { snapshotIdentityColumn } from "./captura-recepcion.js";
import { getPool } from "../../db/pool.js";
export interface OrdersNavigationRepository { pendingClaims(): Promise<{ pendingClaims: number }[]>; pendingNotifications(advisorUserId?: number): Promise<[any[], any[], any[]]>; }
export const mariaDbOrdersNavigationRepository: OrdersNavigationRepository = {
  pendingClaims: () => getPool().query<{ pendingClaims: number }[]>("SELECT COUNT(*) AS pendingClaims FROM service_orders WHERE claim_pending_reminder = 1 AND internal_status NOT IN ('ENTREGADA', 'CANCELADA')"),
  pendingNotifications: (advisorUserId?: number) => {
    const columns = `COUNT(*) OVER() AS groupTotal, o.id, o.order_number AS orderNumber, o.created_at AS createdAt, ${snapshotIdentityColumn("client", "c.full_name")} AS client, ${snapshotIdentityColumn("plate", "v.plate")} AS plate, ${snapshotIdentityColumn("brand", "v.brand")} AS brand, ${snapshotIdentityColumn("model", "v.model")} AS model`;
    const joins = "FROM service_orders o JOIN client_vehicles cv ON cv.id = o.client_vehicle_id JOIN clients c ON c.id = cv.client_id JOIN vehicles v ON v.id = cv.vehicle_id LEFT JOIN reception_snapshots rs ON rs.order_id = o.id";
    const advisorFilter = advisorUserId ? " AND o.advisor_user_id = ?" : "";
    const values = advisorUserId ? [advisorUserId] : [];
    return Promise.all([
      getPool().query<any[]>(`SELECT ${columns} ${joins} WHERE o.diagnosis_pending_reminder = 1 AND o.internal_status NOT IN ('ENTREGADA', 'CANCELADA')${advisorFilter} ORDER BY o.created_at ASC, o.id ASC LIMIT 8`, values),
      getPool().query<any[]>(`SELECT ${columns} ${joins} WHERE o.diagnosis_pending_reminder = 0 AND o.internal_status = 'COTIZACION_PENDIENTE' AND NOT EXISTS (SELECT 1 FROM quote_versions q WHERE q.order_id = o.id)${advisorFilter} ORDER BY o.created_at ASC, o.id ASC LIMIT 8`, values),
      getPool().query<any[]>(`SELECT ${columns} ${joins} JOIN receptions r ON r.order_id = o.id WHERE r.checklist_pending = 1 AND o.internal_status NOT IN ('ENTREGADA', 'CANCELADA')${advisorFilter} ORDER BY o.created_at ASC, o.id ASC LIMIT 8`, values),
    ]);
  },
};
