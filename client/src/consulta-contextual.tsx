import { createContext, useContext } from "react";
import { useQuery } from "@tanstack/react-query";
import { solicitarApi } from "./cliente-api";
import { claveRecurso, type AmbitoDatos } from "./cliente-consultas";

export const ContextoAmbitoDatos = createContext<AmbitoDatos | undefined>(undefined);

export function usarConsultaContextual<T>(resource: string, path: string) {
  const scope = useContext(ContextoAmbitoDatos);
  if (!scope) throw new Error("La consulta necesita un contexto de sesión.");
  return useQuery({ queryKey: [...claveRecurso(scope, resource), path], queryFn: ({ signal }) => solicitarApi<T>(path, { signal }) });
}
