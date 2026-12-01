import { afterEach, expect, it, vi } from "vitest";
import { solicitarApi } from "./cliente-api";
import { clienteConsultas, claveRecurso } from "./cliente-consultas";
afterEach(() => { vi.unstubAllGlobals(); clienteConsultas.clear(); });
it("leaves multipart boundaries to fetch and preserves custom headers", async () => {
  const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({ ok: true })));
  vi.stubGlobal("fetch", fetch);
  const form = new FormData();
  form.set("category", "RECEPCION");
  await solicitarApi("/attachments/orders/1", { method: "POST", body: form, headers: new Headers({ "X-Test": "audit" }) });
  const init = fetch.mock.calls[0][1];
  expect(new Headers(init.headers).get("Content-Type")).toBeNull();
  expect(new Headers(init.headers).get("X-Test")).toBe("audit");
  expect(init.credentials).toBe("include");
});
it("preserves JSON defaults when adding request headers", async () => {
  const fetch = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
  vi.stubGlobal("fetch", fetch);
  await expect(solicitarApi("/orders/1/claim", { method: "PATCH", headers: { "X-Test": "audit" }, body: "{}" })).resolves.toBeUndefined();
  expect(new Headers(fetch.mock.calls[0][1].headers).get("Content-Type")).toBe("application/json");
});
it("retains HTTP status for draft conflict handling", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: { message: "Conflicto" } }), { status: 409 })));
  await expect(solicitarApi("/orders/reception-draft")).rejects.toMatchObject({ message: "Conflicto", status: 409 });
});

it("invalidates order data only after a successful write", async () => {
  const key = claveRecurso({ userId: 1, mode: "production" }, "orders");
  clienteConsultas.setQueryData(key, ["original"]);
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: { message: "Conflicto" } }), { status: 409 })));
  await expect(solicitarApi("/orders/1/claim", { method: "PATCH" })).rejects.toMatchObject({ status: 409 });
  expect(clienteConsultas.getQueryState(key)?.isInvalidated).toBe(false);
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 204 })));
  await solicitarApi("/orders/1/claim", { method: "PATCH" });
  expect(clienteConsultas.getQueryState(key)?.isInvalidated).toBe(true);
});

it("preserves the session cache when logout fails and clears it after revocation succeeds", async () => {
  clienteConsultas.setQueryData(claveRecurso({ userId: 1, mode: "demo" }, "orders"), ["private"]);
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 500 })));
  await expect(solicitarApi("/auth/logout", { method: "POST" })).rejects.toMatchObject({ status: 500 });
  expect(clienteConsultas.getQueryCache().getAll()).toHaveLength(1);
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 204 })));
  await solicitarApi("/auth/logout", { method: "POST" });
  expect(clienteConsultas.getQueryCache().getAll()).toHaveLength(0);
});

it("clears cached real data after switching the demo cookie", async () => {
  clienteConsultas.setQueryData(claveRecurso({ userId: 1, mode: "production" }, "orders"), ["private"]);
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 204 })));
  await solicitarApi("/demo/enter", { method: "POST" });
  expect(clienteConsultas.getQueryCache().getAll()).toHaveLength(0);
});
