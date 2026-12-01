import { useState } from "react";
import "./paginacion.css";

export type InformacionPagina = { page: number; pageSize: number; total: number; pages: number };

export function usarPaginacion(filters: Record<string, string>) {
  const key = JSON.stringify(filters);
  const [state, setState] = useState({ key, page: 1, pageSize: 10 });
  if (state.key !== key) setState({ ...state, key, page: 1 });
  const page = state.key === key ? state.page : 1;
  const pageSize = state.pageSize;
  const setPage = (next: number) => setState({ key, page: next, pageSize });
  const setPageSize = (next: number) => setState({ key, page: 1, pageSize: next });
  const params = new URLSearchParams({ ...filters, page: String(page), pageSize: String(pageSize) });
  return { page, pageSize, setPage, setPageSize, params: params.toString() };
}

// Función auxiliar para generar los números de página con puntos suspensivos
const generatePageNumbers = (currentPage: number, totalPages: number) => {
  const pages = [];

  if (totalPages <= 7) {
    for (let i = 1; i <= totalPages; i++) pages.push(i);
  } else {
    if (currentPage <= 3) {
      // Cerca del inicio: 1 2 3 4 5 ... Última
      pages.push(1, 2, 3, 4, 5, "...", totalPages);
    } else if (currentPage >= totalPages - 2) {
      // Cerca del final: 1 ... Última-4 Última-3 Última-2 Última-1 Última
      pages.push(1, "...", totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages);
    } else {
      // En el medio: 1 ... actual-1 actual actual+1 ... Última
      pages.push(1, "...", currentPage - 1, currentPage, currentPage + 1, "...", totalPages);
    }
  }
  return pages;
};

export function Paginacion({ info, controls, busy = false }: { info?: InformacionPagina; controls: ReturnType<typeof usarPaginacion>; busy?: boolean }) {
  const total = info?.total ?? 0;
  const page = info?.page ?? controls.page;
  const pages = info?.pages ?? 1;

  const from = total === 0 ? 0 : (page - 1) * controls.pageSize + 1;
  const to = Math.min(page * controls.pageSize, total);

  const pageNumbers = generatePageNumbers(page, pages);

  return (
    <nav className="pagination" aria-label="Paginación de resultados">
      <span className="pagination-summary" aria-live="polite">
        {busy ? "Cargando resultados…" : `Mostrando ${from}–${to} de ${total}`}
      </span>
      <label className="pagination-size">
        Resultados por página
        <select value={controls.pageSize} onChange={(event) => {
          const size = Number(event.target.value);
          controls.setPageSize(Number.isNaN(size) ? 10 : size);
        }}
        >
          {[10, 20, 30].map((size) => <option key={size} value={size}>{size}</option>)}
        </select>
      </label>

      <div className="pagination-navigation">
          <button
            type="button"
            className="btn small pagination-first"
            disabled={busy || page <= 1}
            onClick={() => controls.setPage(1)}
            title="Primera página"
          >
            « Primera
          </button>

          <button
            type="button"
            className="btn small pagination-previous"
            disabled={busy || page <= 1}
            onClick={() => controls.setPage(page - 1)}
          >
            Anterior
          </button>

          <div className="pagination-numbers">
            {pageNumbers.map((p, index) => {
              if (p === "...") {
                return <span key={`ellipsis-${index}`} className="pagination-ellipsis">...</span>;
              }
              return (
                <button
                  key={p}
                  type="button"
                  className={`btn small ${p === page ? "active" : ""}`}
                  disabled={busy}
                  onClick={() => controls.setPage(Number(p))}
                >
                  {p}
                </button>
              );
            })}
          </div>
          <span className="pagination-current" aria-current="page">Página {page} de {pages}</span>

          <button
            type="button"
            className="btn small pagination-next"
            disabled={busy || page >= pages}
            onClick={() => controls.setPage(page + 1)}
          >
            Siguiente
          </button>

          <button
            type="button"
            className="btn small pagination-last"
            disabled={busy || page >= pages}
            onClick={() => controls.setPage(pages)}
            title="Última página"
          >
            Última »
          </button>
      </div>
    </nav>
  );
}
