import { describe, expect, it, vi } from "vitest";
import { reopenFinalControl } from "./servicio-control-final.js";
import type { FinalControlReopenRepository } from "./repositorio-reapertura-control-final.js";
describe("final control reopen repository port", () => { it("delegates the reason and context", async () => { const repository: FinalControlReopenRepository = { reopen: vi.fn() }; await reopenFinalControl(1, "motivo", { actorUserId: 2, requestId: "r" }, repository); expect(repository.reopen).toHaveBeenCalledWith(1, "motivo", { actorUserId: 2, requestId: "r" }, expect.anything()); }); });
