import { getPool } from "../../db/pool.js";

export interface QuoteQueryRepository { listVersions(orderId: number): Promise<any[]>; listLines(quoteVersionId: number): Promise<any[]>; }
export const mariaDbQuoteQueryRepository: QuoteQueryRepository = {
  listVersions: (orderId) => getPool().query<any[]>("SELECT id, version_number AS versionNumber, status, currency, no_parts AS noParts, apply_igv AS applyIgv, adjustment_reason AS adjustmentReason, igv_rate AS igvRate, subtotal, tax_amount AS igv, total_amount AS total, created_at AS createdAt, sent_at AS sentAt, approved_at AS approvedAt FROM quote_versions WHERE order_id = ? ORDER BY version_number DESC", [orderId]),
  listLines: (quoteVersionId) => getPool().query<any[]>("SELECT line_type AS type, labor_category AS category, description, quantity, unit_price AS unitPrice, unit_label AS unitLabel, discount_percent AS discountPercent, value_amount AS value, discount_amount AS discount, tax_amount AS igv, total_amount AS total FROM quote_lines WHERE quote_version_id = ? ORDER BY id", [quoteVersionId]),
};
