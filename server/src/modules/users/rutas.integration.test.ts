import express from "express";
import type { Server } from "node:http";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { errorHandler } from "../../middleware/error-handler.js";
import { requestId } from "../../middleware/request-id.js";

const auth = vi.hoisted(() => ({ getCurrentUser: vi.fn(), sessionCookieName: "parautos_session" }));
const users = vi.hoisted(() => ({ listarUsuariosGestionados: vi.fn(), crearUsuarioGestionado: vi.fn(), establecerUsuarioGestionadoActivo: vi.fn() }));
vi.mock("../auth/servicio.js", () => auth);
vi.mock("./servicio.js", () => users);

import { enrutadorUsuarios } from "./rutas.js";

const userFor = (role: "SUPERADMINISTRADOR" | "ADMINISTRADOR" | "ASESOR") => ({
  id: 17,
  names: "Usuario de prueba",
  username: "prueba",
  email: "prueba@parautos.pe",
  role,
});

let server: Server;
let origin: string;
beforeEach(async () => {
  vi.clearAllMocks();
  const app = express();
  app.use(express.json(), requestId, enrutadorUsuarios, errorHandler);
  server = await new Promise<Server>((resolve) => { const listening = app.listen(0, () => resolve(listening)); });
  const address = server.address();
  origin = `http://127.0.0.1:${typeof address === "object" && address ? address.port : 0}`;
});
afterEach(async () => { await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve())); });

const authenticated = { cookie: "parautos_session=valid-session" };

describe("user management HTTP authorization", () => {
  it("allows a superadministrator to list accounts", async () => {
    auth.getCurrentUser.mockResolvedValue(userFor("SUPERADMINISTRADOR"));
    users.listarUsuariosGestionados.mockResolvedValue([{ ...userFor("SUPERADMINISTRADOR"), active: true, createdAt: new Date() }]);

    const response = await fetch(`${origin}/`, { headers: authenticated });

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({ users: [{ role: "SUPERADMINISTRADOR" }] });
    expect(users.listarUsuariosGestionados).toHaveBeenCalledOnce();
  });

  it.each(["ADMINISTRADOR", "ASESOR"] as const)("denies %s access to account management", async (role) => {
    auth.getCurrentUser.mockResolvedValue(userFor(role));

    const response = await fetch(`${origin}/`, { headers: authenticated });

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toMatchObject({ error: { code: "AUTHORIZATION_REQUIRED" } });
    expect(users.listarUsuariosGestionados).not.toHaveBeenCalled();
  });

  it("allows a superadministrator to create an administrator account", async () => {
    auth.getCurrentUser.mockResolvedValue(userFor("SUPERADMINISTRADOR"));
    users.crearUsuarioGestionado.mockResolvedValue({ ...userFor("ADMINISTRADOR"), active: true, createdAt: new Date() });
    const payload = { names: "Ana Pérez", username: "ana.perez", email: "ana@parautos.pe", role: "ADMINISTRADOR", password: "una-clave-segura" };

    const response = await fetch(`${origin}/`, { method: "POST", headers: { ...authenticated, "content-type": "application/json" }, body: JSON.stringify(payload) });

    expect(response.status).toBe(201);
    expect(users.crearUsuarioGestionado).toHaveBeenCalledWith(payload, 17, expect.any(String), expect.any(String), expect.any(String));
  });

  it("allows a superadministrator to change an account state", async () => {
    auth.getCurrentUser.mockResolvedValue(userFor("SUPERADMINISTRADOR"));
    users.establecerUsuarioGestionadoActivo.mockResolvedValue(undefined);

    const response = await fetch(`${origin}/25/active`, { method: "PATCH", headers: { ...authenticated, "content-type": "application/json" }, body: JSON.stringify({ active: false }) });

    expect(response.status).toBe(204);
    expect(users.establecerUsuarioGestionadoActivo).toHaveBeenCalledWith(25, false, 17, expect.any(String), expect.any(String), expect.any(String));
  });
});
