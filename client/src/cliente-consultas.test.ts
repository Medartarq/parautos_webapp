import { expect, it } from "vitest";
import { limpiarConsultasSesion, crearClienteConsultas, invalidarConsultasOrden, claveRecurso } from "./cliente-consultas";

it("deduplicates simultaneous reads while separating users and real/demo data", async () => {
  const client = crearClienteConsultas();
  try {
    let requests = 0;
    const load = () => client.fetchQuery({ queryKey: claveRecurso({ userId: 1, mode: "production" }, "orders"), queryFn: async () => { requests++; return ["original"]; } });
    await Promise.all([load(), load()]);
    await load();
    expect(requests).toBe(1);
    expect(client.getQueryData(claveRecurso({ userId: 1, mode: "demo" }, "orders"))).toBeUndefined();
    expect(client.getQueryData(claveRecurso({ userId: 2, mode: "production" }, "orders"))).toBeUndefined();
  } finally { client.clear(); }
});

it("cancels old reads before clearing a session so late responses cannot restore its data", async () => {
  const client = crearClienteConsultas();
  let signal: AbortSignal | undefined;
  let complete!: (value: string[]) => void;
  const pending = client.fetchQuery({ queryKey: claveRecurso({ userId: 1, mode: "demo" }, "orders"), queryFn: (context) => {
    signal = context.signal;
    return new Promise<string[]>((resolve) => { complete = resolve; });
  } }).catch(() => undefined);
  await limpiarConsultasSesion(client);
  complete(["old private data"]);
  await pending;
  expect(signal?.aborted).toBe(true);
  expect(client.getQueryCache().getAll()).toHaveLength(0);
});

it("invalidates affected resources after a mutation but not during draft autosaves", async () => {
  const client = crearClienteConsultas();
  const key = claveRecurso({ userId: 1, mode: "production" }, "orders");
  try {
    client.setQueryData(key, ["before"]);
    await invalidarConsultasOrden("/orders/reception-draft", "PUT", client);
    await invalidarConsultasOrden("/orders/1/quote-draft", "PUT", client);
    expect(client.getQueryState(key)?.isInvalidated).toBe(false);
    await invalidarConsultasOrden("/orders/1/claim", "PATCH", client);
    expect(client.getQueryState(key)?.isInvalidated).toBe(true);
  } finally { client.clear(); }
});

it("refreshes typed notifications after parts changes and dismissals", async () => {
  const client = crearClienteConsultas();
  const scope = { userId: 1, mode: "production" } as const;
  const ordersKey = claveRecurso(scope, "orders");
  const notificationsKey = claveRecurso(scope, "notifications");
  try {
    client.setQueryData(ordersKey, ["before"]);
    client.setQueryData(notificationsKey, { total: 0 });
    await invalidarConsultasOrden("/notifications/dismiss", "POST", client);
    expect(client.getQueryState(notificationsKey)?.isInvalidated).toBe(true);
    expect(client.getQueryState(ordersKey)?.isInvalidated).toBe(false);

    client.setQueryData(ordersKey, ["before"]);
    await invalidarConsultasOrden("/parts/lines/1/movements", "POST", client);
    expect(client.getQueryState(notificationsKey)?.isInvalidated).toBe(true);
    expect(client.getQueryState(ordersKey)?.isInvalidated).toBe(true);
  } finally { client.clear(); }
});
