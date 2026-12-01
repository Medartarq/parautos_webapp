import { describe, expect, it, vi } from "vitest";
import { getReceptionCatalog, listOrders } from "./servicio-ordenes.js";
import type { OrdersListRepository } from "./repositorio-lista-ordenes.js";
describe("orders list repository port", () => { it("delegates catalog and list reads", async () => { const repository: OrdersListRepository = { listBodyTypes: vi.fn().mockResolvedValue([]), listChecklist: vi.fn().mockResolvedValue([]), listOrders: vi.fn().mockResolvedValue([{ id: 1 }]) }; await expect(getReceptionCatalog(repository)).resolves.toEqual({ bodyTypes: [], checklist: [] }); await expect(listOrders(repository)).resolves.toEqual([{ id: 1 }]); }); });
