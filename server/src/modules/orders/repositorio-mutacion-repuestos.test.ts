import { describe, expect, it, vi } from "vitest";
import { startRepair } from "./servicio-repuestos.js";
import type { PartsMutationRepository } from "./repositorio-mutacion-repuestos.js";

describe("parts mutation repository port", () => {
  it("delegates repair start without a database", async () => {
    const repository: PartsMutationRepository = { updatePart: vi.fn(), updateLogistics: vi.fn(), startRepair: vi.fn() };
    await startRepair(1, 2, "request", undefined, undefined, repository);
    expect(repository.startRepair).toHaveBeenCalledWith(1, 2, "request", undefined, undefined);
  });
});
