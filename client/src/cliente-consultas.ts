import { QueryClient } from "@tanstack/react-query";

export type AmbitoDatos = { userId: number; mode: "production" | "demo" };
export const claveSesion = (scope: AmbitoDatos) => ["session", scope.userId, scope.mode] as const;
export const claveRecurso = (scope: AmbitoDatos, resource: string) => [...claveSesion(scope), resource] as const;

export function crearClienteConsultas() {
  return new QueryClient({ defaultOptions: { queries: {
    staleTime: 15_000, gcTime: 5 * 60_000,
    retry: (attempt, error) => attempt < 1 && !("status" in error && typeof error.status === "number" && error.status < 500),
    refetchOnWindowFocus: true,
  }, mutations: { retry: false } } });
}

export const clienteConsultas = crearClienteConsultas();

export async function limpiarConsultasSesion(client = clienteConsultas) {
  await client.cancelQueries();
  client.clear();
}

export async function invalidarConsultasOrden(path: string, method: string, client = clienteConsultas) {
  if (["GET", "HEAD", "OPTIONS"].includes(method)) return;
  const pathname = path.split("?")[0];
  if (!/^\/(orders(?:\/|$)|parts(?:\/|$)|notifications(?:\/|$)|attachments\/orders\/)/.test(pathname)) return;
  if (/\/(reception-draft|quote-draft)$/.test(pathname)) return;
  const resources = pathname.startsWith("/notifications")
    ? ["notifications"]
    : ["orders", "reports", "navigation-summary", "pending-notifications", "notifications", "parts"];
  const predicate = (query: { queryKey: readonly unknown[] }) => query.queryKey[0] === "session"
    && resources.includes(String(query.queryKey[3]));
  await client.cancelQueries({ predicate });
  await client.invalidateQueries({ predicate });
}
