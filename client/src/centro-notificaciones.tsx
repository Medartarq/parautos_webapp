import { useEffect, useRef, useState, type ReactNode } from "react";
import type { NotificationCategory, NotificationItem, NotificationsResponse } from "@parautos/shared";
import { solicitarApi } from "./cliente-api";
import { usarConsultaContextual } from "./consulta-contextual";

const emptyNotifications: NotificationsResponse = { total: 0, categories: [], items: [] };

function IconoOrdenes() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 5h9a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h3" /><path d="M9 3h6v4H9z" /><path d="M8 12h8M8 16h5" /></svg>;
}
function IconoDiagnostico() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 5h10l4 4v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" /><path d="M14 5v4h4" /><path d="m8 15 2 2 4-4" /></svg>;
}
function IconoCotizaciones() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" /><path d="M9 8h6M9 12h6M9 16h3" /></svg>;
}
function IconoRepuestos() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3h.1a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9v.1a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></svg>;
}
function IconoControl() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 16V6h11v10" /><path d="M14 9h4l3 4v3h-7z" /><circle cx="7" cy="18" r="2" /><circle cx="17" cy="18" r="2" /><path d="M9 18h6" /></svg>;
}
function IconoCampana() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" /><path d="M10 21h4" /></svg>;
}

const categoryMeta: Record<NotificationCategory, { label: string; tone: string; icon: ReactNode }> = {
  ORDENES: { label: "Órdenes y recepción", tone: "ordenes", icon: <IconoOrdenes /> },
  DIAGNOSTICO: { label: "Diagnóstico", tone: "diagnostico", icon: <IconoDiagnostico /> },
  COTIZACIONES: { label: "Cotizaciones", tone: "cotizaciones", icon: <IconoCotizaciones /> },
  REPUESTOS: { label: "Repuestos", tone: "repuestos", icon: <IconoRepuestos /> },
  CONTROL: { label: "Control y entrega", tone: "control", icon: <IconoControl /> },
};

function relativeTime(value: string) {
  const elapsed = Date.now() - new Date(value).getTime();
  const minutes = Math.floor(elapsed / 60_000);
  if (minutes < 1) return "Ahora";
  if (minutes < 60) return `Hace ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `Hace ${hours} h`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `Hace ${days} día${days === 1 ? "" : "s"}`;
  return new Date(value).toLocaleDateString("es-PE");
}

export function CentroNotificaciones({ onOpen }: Readonly<{ onOpen: (item: NotificationItem) => void }>) {
  const query = usarConsultaContextual<NotificationsResponse>("notifications", "/notifications");
  const data = query.data ?? emptyNotifications;
  const [openCategory, setOpenCategory] = useState<NotificationCategory>();
  const [busy, setBusy] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const activeCategories = data.categories.filter((entry) => entry.count > 0);

  useEffect(() => {
    if (!openCategory) return;
    const onClickOutside = (event: MouseEvent) => {
      if (event.target instanceof Node && !container.current?.contains(event.target)) setOpenCategory(undefined);
    };
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, [openCategory]);

  const dismiss = async (keys: string[]) => {
    if (!keys.length) return;
    setBusy(true);
    try {
      await solicitarApi("/notifications/dismiss", { method: "POST", body: JSON.stringify({ keys }) });
      await query.refetch();
    } finally {
      setBusy(false);
    }
  };

  const dismissAll = async (category: NotificationCategory) => {
    setBusy(true);
    try {
      await solicitarApi("/notifications/dismiss-category", { method: "POST", body: JSON.stringify({ category }) });
      await query.refetch();
    } finally {
      setBusy(false);
    }
  };

  const selected = openCategory ? categoryMeta[openCategory] : undefined;
  const selectedItems = openCategory ? data.items.filter((item) => item.category === openCategory) : [];

  return <div className="notification-center typed" ref={container}>
    {activeCategories.length ? activeCategories.map(({ category, count }) => {
      const meta = categoryMeta[category];
      return <button
        key={category}
        type="button"
        className={`notification-trigger ${meta.tone}`}
        title={`${meta.label}: ${count} pendiente${count === 1 ? "" : "s"}`}
        aria-label={`${count} ${meta.label}`}
        aria-expanded={openCategory === category}
        onClick={() => setOpenCategory((current) => current === category ? undefined : category)}
      >
        {meta.icon}
        <b>{count > 99 ? "99+" : count}</b>
      </button>;
    }) : <button
      type="button"
      className="notification-trigger empty"
      title="Sin notificaciones"
      aria-label="Sin notificaciones"
      aria-expanded={openCategory === "REPUESTOS"}
      onClick={() => setOpenCategory((current) => current ? undefined : "REPUESTOS")}
    >
      <IconoCampana />
    </button>}
    {openCategory && selected && <dialog open className="notifications-panel typed" aria-label={selected.label} onKeyDown={(event) => { if (event.key === "Escape") setOpenCategory(undefined); }}>
      <header>
        <div><strong>{selected.label}</strong><small>{selectedItems.length} notificación{selectedItems.length === 1 ? "" : "es"}</small></div>
        <div className="notification-panel-actions">
          {selectedItems.length > 0 && <button className="btn small" type="button" disabled={busy} onClick={() => void dismissAll(openCategory)}>Ocultar todas</button>}
          <button className="btn small" type="button" onClick={() => setOpenCategory(undefined)} aria-label="Cerrar notificaciones">×</button>
        </div>
      </header>
      {selectedItems.length ? <div className="notifications-list">{selectedItems.map((item) => <article key={item.key} className={`notification-item typed ${item.severity.toLowerCase()}`}>
        <button type="button" className="notification-body" onClick={() => { setOpenCategory(undefined); onOpen(item); }}>
          <strong>{item.title}</strong>
          {item.message && <span>{item.message}</span>}
          <small>{relativeTime(item.createdAt)}</small>
        </button>
        <button type="button" className="notification-dismiss" title="Ocultar esta notificación" aria-label={`Ocultar ${item.title}`} disabled={busy} onClick={() => void dismiss([item.key])}>×</button>
      </article>)}</div> : <p className="notification-empty">No hay notificaciones en esta categoría.</p>}
    </dialog>}
  </div>;
}
