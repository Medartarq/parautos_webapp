import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClientProvider } from "@tanstack/react-query";
import { clienteConsultas } from "./cliente-consultas";
import { App } from "./app";
import { SeguimientoPublico } from "./seguimiento-publico";
import "./styles.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={clienteConsultas}>
      {window.location.pathname === "/seguimiento" ? <SeguimientoPublico /> : <App />}
    </QueryClientProvider>
  </StrictMode>
);
