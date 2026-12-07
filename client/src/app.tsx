import {
  lazy,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  type SubmitEvent,
  type ReactNode,
} from "react";
import type { CurrentUser } from "@parautos/shared";
import loginBackground from "./assets/login-background.webp";
import logo from "./assets/logo_parautos.svg";
import "./estilos-recepcion.css";
import "./orders.css";
import "./control-final.css";
import "./parts-workbench.css";
import { NuevaOrden } from "./nueva-orden-completa";
import { VistaCotizacionesIndependientes } from "./vista-cotizaciones-independientes";
import { VistaConfiguracion } from "./vista-configuracion";
import { solicitarApi } from "./cliente-api";
import { useQuery } from "@tanstack/react-query";
import { ContextoAmbitoDatos, usarConsultaContextual } from "./consulta-contextual";
import { Paginacion, usarPaginacion, type InformacionPagina } from "./paginacion";

const VistaReportes = lazy(() => import("./vista-reportes").then(({ VistaReportes }) => ({ default: VistaReportes })));
const DetalleOrden = lazy(() => import("./detalle-orden").then(({ DetalleOrden }) => ({ default: DetalleOrden })));
const VistaAuditoria = lazy(() => import("./vista-auditoria").then(({ VistaAuditoria }) => ({ default: VistaAuditoria })));
const VistaUsuarios = lazy(() => import("./vista-usuarios").then(({ VistaUsuarios }) => ({ default: VistaUsuarios })));
const VistaSolicitudesRepuestos = lazy(() => import("./vista-solicitudes-repuestos").then(({ VistaSolicitudesRepuestos }) => ({ default: VistaSolicitudesRepuestos })));
const VistaProveedores = lazy(() => import("./vista-proveedores").then(({ VistaProveedores }) => ({ default: VistaProveedores })));
const DetalleSolicitudRepuestos = lazy(() => import("./detalle-solicitud-repuestos").then(({ DetalleSolicitudRepuestos }) => ({ default: DetalleSolicitudRepuestos })));

type EstadoAplicacion = "loading" | "setup" | "login" | "dashboard";
type Ruta =
  "dashboard" | "new" | "orders" | "orderDetail" | "quotes" | "parts" | "partsDetail" | "providers" | "reports" | "audit" | "users" | "configuration";
type PestanaDetalle = "summary" | "reception" | "quotes" | "parts" | "control" | "history";
type ElementoPendienteOperativo = {
  id: number;
  orderNumber: string;
  createdAt: string;
  client: string;
  plate: string;
  brand: string;
  model: string;
  kind: "DIAGNOSIS_PENDING" | "QUOTE_PENDING" | "CHECKLIST_PENDING";
};
type NotificacionesPendientesOperativas = {
  total: number;
  diagnosisCount?: number;
  quoteCount?: number;
  checklistCount?: number;
  diagnosisPending: Omit<ElementoPendienteOperativo, "kind">[];
  quotePending: Omit<ElementoPendienteOperativo, "kind">[];
  checklistPending: Omit<ElementoPendienteOperativo, "kind">[];
};
const elementosPendientes = (notifications: NotificacionesPendientesOperativas): ElementoPendienteOperativo[] => [
  ...notifications.diagnosisPending.map((item) => ({ ...item, kind: "DIAGNOSIS_PENDING" as const })),
  ...notifications.quotePending.map((item) => ({ ...item, kind: "QUOTE_PENDING" as const })),
  ...notifications.checklistPending.map((item) => ({ ...item, kind: "CHECKLIST_PENDING" as const })),
];
const notificacionesPendientesVacias: NotificacionesPendientesOperativas = { total: 0, diagnosisPending: [], quotePending: [], checklistPending: [] };

const syncLabels = { error: "Sin conexión", loading: "Sincronizando", synced: "Sincronizado" };
const roleLabels: Record<CurrentUser["role"], string> = { SUPERADMINISTRADOR: "Superadministrador", ADMINISTRADOR: "Administrador", ASESOR: "Asesor" };
const mobileLabels: Partial<Record<Ruta, string>> = { dashboard: "Panel", quotes: "Cotiza." };
const orderStatusTones: Record<string, string> = { COTIZACION_PENDIENTE: "red", ESPERA_APROBACION: "amber", ESPERA_REPUESTOS: "blue", EN_REPARACION: "green" };

function getSyncState(isError: boolean, isFetching: boolean) {
  if (isError) return "error";
  return isFetching ? "loading" : "synced";
}

function relativeDate(value: string) {
  const days = Math.floor((Date.now() - new Date(value).getTime()) / 86_400_000);
  if (days <= 0) return "Creada hoy";
  return `Hace ${days} día${days === 1 ? "" : "s"}`;
}

function IconoCampana() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" /><path d="M10 21h4" /></svg>;
}

function InsigniaPlaca({ plate, compact = false }: Readonly<{ plate: string; compact?: boolean }>) {
  const normalized = plate.trim().toUpperCase();
  const match = /^([A-Z]{1,3})[- ]?([A-Z0-9]{2,4})$/.exec(normalized);
  const prefix = match?.[1] || normalized.slice(0, 3);
  const suffix = match?.[2] || normalized.slice(3) || "—";
  return <span className={`plate-badge${compact ? " compact" : ""}`} aria-label={`Placa ${normalized}`} title={`Placa ${normalized}`}><b>{prefix}</b><small>{suffix}</small></span>;
}

function DisenoAcceso({
  title,
  lead,
  children,
}: Readonly<{
  title: string;
  lead: string;
  children: ReactNode;
}>) {
  return (
    <main className="login-page">
      <section
        className="login-image"
        style={{ backgroundImage: `url(${loginBackground})` }}
      >
        <div className="login-shade" />
        <img className="mobile-logo" src={logo} alt="PARAUTOS" />
      </section>
      <section className="login-panel">
        <div className="login-box">
          <div className="desktop-logo">
            <img src={logo} alt="PARAUTOS" />
          </div>
          <h1>{title}</h1>
          <p className="lead">{lead}</p>
          {children}
          <footer>
            <p>Uso interno de Parautos Soluciones Automotrices.</p>
            <p>&copy; 2026 PARAUTOS</p>
          </footer>
        </div>
      </section>
    </main>
  );
}

function FormularioConfiguracion({ onComplete }: Readonly<{ onComplete: () => void }>) {
  const [message, setMessage] = useState<string>();
  const [saving, setSaving] = useState(false);
  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSaving(true);
    setMessage(undefined);
    try {
      await solicitarApi("/setup/initial", {
        method: "POST",
        body: JSON.stringify({
          token: form.get("token"),
          email: form.get("email"),
          username: form.get("username"),
          names: form.get("names"),
          password: form.get("password"),
        }),
      });
      onComplete();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "No fue posible crear el administrador.",
      );
    } finally {
      setSaving(false);
    }
  }
  return (
    <DisenoAcceso
      title="Configuracion inicial"
      lead="Crea la cuenta administradora inicial de PARAUTOS."
    >
      <form onSubmit={submit} className="login-form">
        <Campo label="Token temporal">
          <input
            name="token"
            type="password"
            minLength={32}
            required
            autoComplete="off"
          />
        </Campo>
        <Campo label="Correo configurado">
          <input name="email" type="email" required autoComplete="email" />
        </Campo>
        <Campo label="Nombres y apellidos">
          <input name="names" minLength={3} required autoComplete="name" />
        </Campo>
        <Campo label="Usuario">
          <input
            name="username"
            minLength={3}
            pattern="[a-zA-Z0-9._-]+"
            required
            autoComplete="username"
          />
        </Campo>
        <Campo label="Contrasena definitiva">
          <input
            name="password"
            type="password"
            minLength={12}
            required
            autoComplete="new-password"
          />
        </Campo>
        {message && (
          <p className="form-error" role="alert">
            {message}
          </p>
        )}
        <button type="submit" className="btn-submit" disabled={saving}>
          {saving ? "Creando cuenta..." : "Crear administrador"}
        </button>
      </form>
    </DisenoAcceso>
  );
}

function Campo({ label, children }: Readonly<{ label: string; children: ReactNode }>) {
  return (
    <label className="form-group">
      <span>{label}</span>
      <div className="field-control">{children}</div>
    </label>
  );
}

function FormularioInicioSesion({ onLogin }: Readonly<{ onLogin: (user: CurrentUser) => void }>) {
  const [message, setMessage] = useState<string>();
  const [saving, setSaving] = useState(false);
  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSaving(true);
    setMessage(undefined);
    try {
      const result = await solicitarApi<{ user: CurrentUser }>("/auth/login", {
        method: "POST",
        body: JSON.stringify({
          identifier: form.get("identifier"),
          password: form.get("password"),
        }),
      });
      onLogin(result.user);
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "No fue posible iniciar sesion.",
      );
    } finally {
      setSaving(false);
    }
  }
  return (
    <DisenoAcceso title="Inicia sesion" lead="Accede al panel principal.">
      <form onSubmit={submit} className="login-form">
        <Campo label="Usuario o correo">
          <input
            name="identifier"
            minLength={3}
            required
            autoComplete="username"
            placeholder="Usuario"
          />
        </Campo>
        <Campo label="Contrasena">
          <input
            name="password"
            type="password"
            required
            autoComplete="current-password"
            placeholder="Contrasena"
          />
        </Campo>
        {message && (
          <p className="form-error" role="alert">
            {message}
          </p>
        )}
        <button type="submit" className="btn-submit" disabled={saving}>
          {saving ? "Ingresando..." : "Entrar"}
        </button>
        <a className="tracking-access" href="/seguimiento">Consulta publica de vehiculo</a>
      </form>
    </DisenoAcceso>
  );
}

const navigation: Array<{
  route: Ruta;
  icon: string;
  label: string;
  admin?: boolean;
  superadmin?: boolean;
  roles?: CurrentUser["role"][];
}> = [
    { route: "dashboard", icon: "▦", label: "Panel principal" },
    { route: "new", icon: "+", label: "Nueva orden" },
    { route: "orders", icon: "▤", label: "Órdenes" },
    { route: "quotes", icon: "S/", label: "Cotizaciones" },
    { route: "parts", icon: "▧", label: "Repuestos" },
    { route: "providers", icon: "♧", label: "Proveedores" },
    { route: "reports", icon: "◫", label: "Reportes", admin: true },
    { route: "audit", icon: "⌁", label: "Auditoría", admin: true },
    { route: "users", icon: "♙", label: "Usuarios", superadmin: true },
    { route: "configuration", icon: "⚙", label: "Configuración", roles: ["SUPERADMINISTRADOR", "ADMINISTRADOR", "ASESOR"] },
  ];
const titles: Record<Ruta, string> = {
  dashboard: "Panel principal",
  new: "Nueva orden",
  orders: "Órdenes",
  orderDetail: "Detalle de orden",
  quotes: "Cotizaciones",
    parts: "Repuestos",
    partsDetail: "Detalle de solicitud",
    providers: "Proveedores",
  reports: "PanelPrincipal y reportes",
  audit: "Auditoría",
  users: "Usuarios",
  configuration: "Configuración",
};

function PanelPrincipal({ user, onLogout }: Readonly<{ user: CurrentUser; onLogout: () => Promise<void> }>) {
  const status = useQuery({
    queryKey: ["session", user.id, "demo-status"],
    queryFn: ({ signal }) => solicitarApi<{ enabled: boolean; active: boolean }>("/demo/status", { signal }),
    enabled: user.role === "SUPERADMINISTRADOR", staleTime: Infinity, retry: false,
  });
  const demoMode = Boolean(status.data?.enabled && status.data.active);
  const scope = useMemo(() => ({ userId: user.id, mode: demoMode ? "demo" as const : "production" as const }), [user.id, demoMode]);
  if (user.role === "SUPERADMINISTRADOR" && !status.data)
    return <main className="loading-screen">{status.isError ? <div role="alert">No fue posible verificar el modo de trabajo. <button className="btn" onClick={() => void status.refetch()}>Reintentar</button></div> : "Cargando PARAUTOS..."}</main>;
  return <ContextoAmbitoDatos.Provider value={scope}>
    <ContenidoPanel key={demoMode ? "demo" : "production"} user={user} onLogout={onLogout} demoMode={demoMode} demoAvailable={Boolean(status.data?.enabled)} />
  </ContextoAmbitoDatos.Provider>;
}

function ContenidoPanel({ user, onLogout, demoMode, demoAvailable }: Readonly<{
  user: CurrentUser; onLogout: () => Promise<void>; demoMode: boolean; demoAvailable: boolean;
}>) {
  const [route, setRuta] = useState<Ruta>("dashboard");
  const [dashboardFilter, setPanelPrincipalFilter] = useState<string>();
  const [menuOpen, setMenuOpen] = useState(false);
  const [sessionError, setSessionError] = useState<string>();
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [sidebarMode, setSidebarMode] = useState<"expanded" | "compact">(
    () => localStorage.getItem("parautos-sidebar-mode") === "compact" ? "compact" : "expanded",
  );

  const notificationsQuery = usarConsultaContextual<NotificacionesPendientesOperativas>("pending-notifications", "/orders/pending-notifications");
  const operationalPending = notificationsQuery.data ?? notificacionesPendientesVacias;
  const [reminderOpen, setReminderOpen] = useState(false);
  const [selectedOrderId, setSelectedOrderId] = useState<number>();
  const [selectedOrderTab, setSelectedOrderTab] = useState<PestanaDetalle>();
  const [selectedPartsRequestId, setSelectedPartsRequestId] = useState<number>();
  const syncState = getSyncState(notificationsQuery.isError, notificationsQuery.isFetching);
  const [mobileNavHidden, setMobileNavHidden] = useState(false);

  const sidebar = useRef<HTMLElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const compact = sidebarMode === "compact";
  useEffect(() => {
    let previous = window.scrollY;
    const onScroll = () => {
      if (window.innerWidth > 700) return;
      const current = window.scrollY;
      if (Math.abs(current - previous) < 12) return;
      setMobileNavHidden(current > previous && current > 90);
      previous = current;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => {
    if (window.innerWidth <= 700 && ["orders", "quotes", "parts", "reports"].includes(route)) {
      setMobileNavHidden(true);
    }
  }, [route]);
  const isAdministrator = user.role === "ADMINISTRADOR" || user.role === "SUPERADMINISTRADOR";

  const toggleDemoMode = async () => { await solicitarApi(`/demo/${demoMode ? "exit" : "enter"}`, { method: "POST" }); window.location.reload(); };
  const allowed = navigation.filter(
    (item) => (!item.admin || isAdministrator) && (!item.superadmin || user.role === "SUPERADMINISTRADOR")
      && (!item.roles || item.roles.includes(user.role)),
  );
  const changeRuta = (next: Ruta) => {
    setMobileNavHidden(false);
    setRuta(next);
    setMenuOpen(false);
  };
  const openPending = (item: ElementoPendienteOperativo) => {
    setSelectedOrderId(item.id);
    setSelectedOrderTab(item.kind === "DIAGNOSIS_PENDING" || item.kind === "CHECKLIST_PENDING" ? "reception" : "quotes");
    setReminderOpen(false);
    changeRuta("orderDetail");
  };
  useEffect(() => {
    localStorage.setItem("parautos-sidebar-mode", sidebarMode);
  }, [sidebarMode]);
  useEffect(() => {
    const notifications = notificationsQuery.data;
    const reminderKey = `parautos-operational-reminder-${demoMode ? "demo" : "production"}-${user.id}`;
    if (notifications && notifications.total > 0 && !sessionStorage.getItem(reminderKey)) {
      sessionStorage.setItem(reminderKey, "shown");
      setReminderOpen(true);
    }
  }, [notificationsQuery.data, demoMode, user.id]);
  useEffect(() => {
    if (!menuOpen) return;
    sidebar.current
      ?.querySelector<HTMLButtonElement>("nav button")
      ?.focus({ preventScroll: true });
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        menuButton.current?.focus();
      }
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [menuOpen]);

  const handlePasswordChange = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!user.id) return;
    const form = new FormData(event.currentTarget);
    const currentPassword = String(form.get("currentPassword") || "");
    const newPassword = String(form.get("newPassword") || "");
    const confirmPassword = String(form.get("confirmPassword") || "");

    if (newPassword !== confirmPassword) {
      setSessionError("La nueva contraseña y la confirmación no coinciden.");
      return;
    }

    try {
      await solicitarApi("/users/me/password", {
        method: "PUT",
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setShowPasswordModal(false);
      setSessionError(undefined);
      alert("Contraseña actualizada correctamente. Por seguridad, vuelva a iniciar sesión.");
    } catch (cause) {
      setSessionError(cause instanceof Error ? cause.message : "Error al cambiar la contraseña.");
    }
  };

  return (
    <div
      className={`app-shell ${compact ? "sidebar-collapsed" : ""} sidebar-${sidebarMode}`}
    >
      <aside
        id="app-navigation"
        ref={sidebar}
        className={`sidebar ${menuOpen ? "open" : ""}`}
      >
        <div className="sidebar-brand">
          <img src={logo} alt="PARAUTOS" />
        </div>
        <nav>
          {allowed.map((item) => (
            <button
              key={item.route}
              className={route === item.route ? "active" : ""}
              title={item.label}
              onClick={() => changeRuta(item.route)}
            >
              <b>{item.icon}</b>
              <span>{item.label}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-footer">
          <span className="sidebar-mode-label">Tamaño del menú</span>
          <fieldset
            className="sidebar-modes"
            aria-label="Modo del menú"
          >
            {(["expanded", "compact"] as const).map((mode) => (
              <button
                type="button"
                key={mode}
                className={sidebarMode === mode ? "active" : ""}
                aria-pressed={sidebarMode === mode}
                onClick={() => setSidebarMode(mode)}
              >
                <b aria-hidden="true">{mode === "expanded" ? "▤" : "▥"}</b>
                <span>{mode === "expanded" ? "Amplio" : "Compacto"}</span>
              </button>
            ))}
          </fieldset>
        </div>
      </aside>
      {menuOpen && (
        <button
          className="nav-scrim"
          aria-label="Cerrar menu"
          onClick={() => setMenuOpen(false)}
        />
      )}
      <main className="workspace">
        <header className="topbar">
          <button
            ref={menuButton}
            className="menu-button"
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label={menuOpen ? "Cerrar menú" : "Abrir menú"}
            aria-expanded={menuOpen}
            aria-controls="app-navigation"
          >
            ☰
          </button>
          <div>
            <strong>{titles[route]}</strong>
            <small className={`sync-state ${syncState}`}>
              ●{" "}
              {syncLabels[syncState]}
            </small>
          </div>
          <div className="top-actions">
            {user.role === "SUPERADMINISTRADOR" && demoAvailable && <button className={`demo-mode-toggle${demoMode ? " active" : ""}`} onClick={() => void toggleDemoMode()}>{demoMode ? "Salir de demo" : "Modo demo"}</button>}
            <CentroNotificaciones notifications={operationalPending} onOpen={openPending} />
            <MenuPerfil user={user} onLogout={() => onLogout().catch(() => setSessionError("No fue posible cerrar la sesión. Verifique la conexión e inténtelo nuevamente."))} onChangePassword={() => setShowPasswordModal(true)} />
          </div>
        </header>
        {demoMode && <output className="demo-mode-banner">Modo demostración · datos ficticios aislados</output>}
        <section className="app-content">
          {sessionError && <p className="form-error" role="alert">{sessionError}</p>}
          <RutaPanel route={route} user={user} demoMode={demoMode} dashboardFilter={dashboardFilter}
            selectedOrderId={selectedOrderId} selectedOrderTab={selectedOrderTab} selectedPartsRequestId={selectedPartsRequestId}
            operationalPending={operationalPending} openPending={openPending} changeRuta={changeRuta}
            onMetricaFilter={(status) => { setPanelPrincipalFilter(status); changeRuta("orders"); }}
            onOpenOrder={(id, tab) => { setSelectedOrderId(id); setSelectedOrderTab(tab); changeRuta("orderDetail"); }} onOpenPartsRequest={(id) => { setSelectedPartsRequestId(id); changeRuta("partsDetail"); }} />
        </section>
      </main>
      <nav aria-label="Navegación principal móvil" className={`mobile-nav${mobileNavHidden ? " hidden" : ""}${user.role === "SUPERADMINISTRADOR" && demoAvailable ? " has-demo-toggle" : ""}`}>
        {allowed.slice(0, 4).map((item) => (
          <button type="button" key={item.route} aria-label={item.label} aria-current={route === item.route ? "page" : undefined} className={route === item.route ? "active" : ""} onClick={() => changeRuta(item.route)}>
            <b aria-hidden="true">{item.icon}</b><span>{mobileLabels[item.route] ?? item.label}</span>
          </button>
        ))}
        {user.role === "SUPERADMINISTRADOR" && demoAvailable && (
          <button type="button" className={`mobile-demo-toggle${demoMode ? " active" : ""}`} aria-pressed={demoMode} onClick={() => void toggleDemoMode()}>
            <b aria-hidden="true">◈</b><span>{demoMode ? "Salir demo" : "Activar demo"}</span>
          </button>
        )}
      </nav>
      {reminderOpen && <RecordatorioOperativo notifications={operationalPending} onClose={() => setReminderOpen(false)} onView={() => { setReminderOpen(false); changeRuta("dashboard"); }} />}
      {showPasswordModal && (
        <div className="modal-overlay" onClick={() => setShowPasswordModal(false)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setShowPasswordModal(false); }} role="button" tabIndex={0} aria-label="Cerrar ventana">
          <div className="modal-content card" onClick={(event) => event.stopPropagation()} style={{ maxWidth: 400, width: "100%" }}>
            <button className="btn small" type="button" onClick={() => setShowPasswordModal(false)} style={{ position: "absolute", top: "10px", right: "12px", padding: "4px 8px", fontSize: "12px" }}>×</button>
            <h3 style={{ marginTop: 0, marginBottom: 12, fontSize: 18 }}>Cambiar Contraseña</h3>
            <p style={{ color: "#666", marginBottom: 18, fontSize: "0.9rem" }}>
              Por seguridad, ingresa tu contraseña actual antes de cambiarla.
            </p>
            <form onSubmit={handlePasswordChange} style={{ display: "grid", gap: 12 }}>
              <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12, fontWeight: 600 }}>
                Contraseña actual
                <input
                  name="currentPassword"
                  type="password"
                  required
                  style={{
                    width: "100%",
                    padding: "8px 10px",
                    border: "1px solid #cfd9e5",
                    borderRadius: 8,
                    fontFamily: "inherit",
                    fontSize: "inherit"
                  }}
                />

              </label>
              <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12, fontWeight: 600 }}>
                Nueva contraseña
                <input name="newPassword" type="password" minLength={12} maxLength={128} required style={{
                  width: "100%",
                  padding: "8px 10px",
                  border: "1px solid #cfd9e5",
                  borderRadius: 8,
                  fontFamily: "inherit",
                  fontSize: "inherit"
                }}
                />
                <small style={{ color: "#666", fontSize: "0.8rem", fontWeight: "normal" }}>Mínimo 12 caracteres.</small>
              </label>
              <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12, fontWeight: 600 }}>
                Confirmar nueva contraseña
                <input
                  name="confirmPassword"
                  type="password"
                  minLength={12}
                  maxLength={128}
                  required
                  style={{
                    width: "100%",
                    padding: "8px 10px",
                    border: "1px solid #cfd9e5",
                    borderRadius: 8,
                    fontFamily: "inherit",
                    fontSize: "inherit"
                  }}
                />
              </label>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 12 }}>
                <button type="button" className="btn" onClick={() => setShowPasswordModal(false)} style={{ minHeight: 38 }}>Cancelar</button>
                <button type="submit" className="btn primary" style={{ minHeight: 38 }}>Actualizar contraseña</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function CentroNotificaciones({ notifications, onOpen }: Readonly<{ notifications: NotificacionesPendientesOperativas; onOpen: (item: ElementoPendienteOperativo) => void }>) {
  const [open, setOpen] = useState(false);
  return <div className="notification-center">
    <button className="bell" title="Pendientes operativos" aria-label={`${notifications.total} pendientes operativos`} aria-expanded={open} onClick={() => setOpen((value) => !value)}>
      <IconoCampana />{notifications.total > 0 && <b>{notifications.total > 99 ? "99+" : notifications.total}</b>}
    </button>
    {open && <PanelNotificacionesOperativas notifications={notifications} onClose={() => setOpen(false)} onOpen={(item) => { setOpen(false); onOpen(item); }} />}
  </div>;
}

function MenuPerfil({ user, onLogout, onChangePassword }: Readonly<{ user: CurrentUser; onLogout: () => Promise<void>; onChangePassword: () => void }>) {
  const [open, setOpen] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const initials = user.names.split(" ").slice(0, 2).map((name) => name[0]).join("");
  useEffect(() => {
    if (!open) return;
    dialog.current?.querySelector("button")?.focus();
    const onClickOutside = (event: MouseEvent) => {
      if (event.target instanceof Node && !container.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, [open]);
  return <div className="profile-dropdown" ref={container}>
    <button ref={trigger} className="avatar-btn" aria-label="Perfil de usuario" aria-expanded={open} onClick={() => setOpen((value) => !value)}><span className="avatar">{initials}</span></button>
    {open && <dialog ref={dialog} open className="profile-menu" aria-label="Perfil de usuario" onKeyDown={(event) => {
      if (event.key === "Escape") { setOpen(false); trigger.current?.focus(); }
    }}>
      <div className="profile-menu-header"><span className="profile-menu-avatar" aria-hidden="true">{initials}</span><div><strong>{user.names}</strong><small>{roleLabels[user.role]}</small></div></div>
      <div className="profile-menu-details"><span>Cuenta activa</span><b>{user.email}</b></div>
      <button className="profile-menu-item" type="button" onClick={() => { setOpen(false); onChangePassword(); }}>Cambiar contraseña</button>
      <button className="profile-menu-item" type="button" onClick={() => void onLogout()}>Cerrar sesión <span aria-hidden="true">→</span></button>
    </dialog>}
  </div>;
}

type PropiedadesRutaPanel = Readonly<{
  route: Ruta;
  user: CurrentUser;
  demoMode: boolean;
  dashboardFilter?: string;
  selectedOrderId?: number;
  selectedOrderTab?: PestanaDetalle;
  selectedPartsRequestId?: number;
  operationalPending: NotificacionesPendientesOperativas;
  openPending: (item: ElementoPendienteOperativo) => void;
  changeRuta: (route: Ruta) => void;
  onMetricaFilter: (status: string) => void;
  onOpenOrder: (id: number, tab?: PestanaDetalle) => void;
  onOpenPartsRequest: (id: number) => void;
}>;

function RutaPanel({ route, user, demoMode, dashboardFilter, selectedOrderId, selectedOrderTab, selectedPartsRequestId, operationalPending, openPending, changeRuta, onMetricaFilter, onOpenOrder, onOpenPartsRequest }: PropiedadesRutaPanel) {
  switch (route) {
    case "dashboard": return (
      <InicioPanel
        user={user}
        onNew={() => changeRuta("new")}
        onOrders={() => changeRuta("orders")}
        operationalPending={operationalPending}
        onOpenPending={openPending}
        onMetricaFilter={onMetricaFilter}
      />
    );
    case "new": return (
      <NuevaOrden key={`${demoMode}:${user.id}`} draftScope={`${demoMode ? "demo" : "production"}:${user.id}`} onCreated={() => changeRuta("orders")} advisorName={user.names} demoMode={demoMode} />
    );
    case "orders": return (
      <VistaOrdenes onNew={() => changeRuta("new")} onOpen={(orderId) => onOpenOrder(orderId)} initialStatus={dashboardFilter} />
    );
    case "orderDetail":
      if (!selectedOrderId) return <MarcadorModulo route={route} />;
      return (
        <Suspense fallback={<div className="empty">Cargando detalle de orden...</div>}><DetalleOrden orderId={selectedOrderId} initialTab={selectedOrderTab} onBack={() => changeRuta("orders")} isSuperadmin={user.role === "SUPERADMINISTRADOR"} /></Suspense>
      );
    case "parts": return <Suspense fallback={<div className="empty">Cargando solicitudes...</div>}><VistaSolicitudesRepuestos onOpen={onOpenPartsRequest} /></Suspense>;
    case "partsDetail": return selectedPartsRequestId ? <Suspense fallback={<div className="empty">Cargando solicitud...</div>}><DetalleSolicitudRepuestos idSolicitud={selectedPartsRequestId} onBack={() => changeRuta("parts")} /></Suspense> : <MarcadorModulo route={route} />;
    case "providers": return <Suspense fallback={<div className="empty">Cargando proveedores...</div>}><VistaProveedores /></Suspense>;
    case "quotes": return <VistaCotizaciones onOpen={(orderId) => onOpenOrder(orderId, "quotes")} isSuperadmin={user.role === "SUPERADMINISTRADOR"} />;
    case "audit": return (
      <Suspense fallback={<div className="empty">Cargando auditoría...</div>}><VistaAuditoria /></Suspense>
    );
    case "users": return (
      <Suspense fallback={<div className="empty">Cargando usuarios...</div>}><VistaUsuarios idUsuarioActual={user.id} /></Suspense>
    );
    case "configuration": return <VistaConfiguracion />;
    case "reports": return (
      <Suspense fallback={<div className="empty">Cargando reportes...</div>}><VistaReportes /></Suspense>
    );
  }
}

function PanelNotificacionesOperativas({ notifications, onClose, onOpen }: Readonly<{ notifications: NotificacionesPendientesOperativas; onClose: () => void; onOpen: (item: ElementoPendienteOperativo) => void }>) {
  const items = elementosPendientes(notifications);
  const closeButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const trigger = document.activeElement;
    closeButton.current?.focus();
    return () => { if (trigger instanceof HTMLElement) trigger.focus(); };
  }, []);
  return <dialog open className="notifications-panel" aria-label="Pendientes operativos" onKeyDown={(event) => { if (event.key === "Escape") onClose(); }}>
    <header><div><strong>Pendientes operativos</strong><small>{notifications.total} por atender</small></div><button ref={closeButton} className="btn small" type="button" onClick={onClose} aria-label="Cerrar pendientes">×</button></header>
    {items.length ? <div className="notifications-list">{items.slice(0, 8).map((item) => <button key={`${item.kind}-${item.id}`} className={`notification-item ${item.kind === "DIAGNOSIS_PENDING" ? "operational-diagnosis" : "operational-quote"}`} onClick={() => onOpen(item)}>
      <strong>{item.kind === "DIAGNOSIS_PENDING" ? "Diagnóstico pendiente de subir" : item.kind === "CHECKLIST_PENDING" ? "Checklist pendiente de completar" : "Cotización pendiente de crear"}</strong><span>{item.orderNumber} · {item.plate} · {item.client}</span><small>{relativeDate(item.createdAt)}</small>
    </button>)}</div> : <p className="notification-empty">No hay pendientes operativos.</p>}
  </dialog>;
}

function RecordatorioOperativo({ notifications, onClose, onView }: Readonly<{ notifications: NotificacionesPendientesOperativas; onClose: () => void; onView: () => void }>) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  const diagnosisCount = notifications.diagnosisCount ?? notifications.diagnosisPending.length;
  const quoteCount = notifications.quoteCount ?? notifications.quotePending.length;
  const checklistCount = notifications.checklistCount ?? notifications.checklistPending.length;
  return <dialog ref={dialog} className="operational-reminder" aria-labelledby="operational-reminder-title" onCancel={onClose}><span className="reminder-icon" aria-hidden="true"><IconoCampana /></span><h2 id="operational-reminder-title">Tienes {notifications.total} pendiente{notifications.total === 1 ? "" : "s"} por atender</h2><p>{diagnosisCount} diagnóstico{diagnosisCount === 1 ? "" : "s"} por subir, {quoteCount} cotización{quoteCount === 1 ? "" : "es"} por crear y {checklistCount} checklist por completar.</p><div><button className="btn" type="button" onClick={onClose}>Continuar trabajando</button><button className="btn primary" type="button" onClick={onView}>Ver pendientes</button></div></dialog>;
}

const obtenerSaludo = () => {
  const hour = new Date().getHours();
  if (hour >= 0 && hour < 4) return "Buena madrugada";
  if (hour >= 4 && hour < 12) return "Buenos días";
  if (hour >= 12 && hour < 19) return "Buenas tardes";
  return "Buenas noches";
};

function InicioPanel({
  user,
  onNew,
  onOrders,
  operationalPending,
  onOpenPending,
  onMetricaFilter,
}: Readonly<{
  user: CurrentUser;
  onNew: () => void;
  onOrders: () => void;
  operationalPending: NotificacionesPendientesOperativas;
  onOpenPending: (item: ElementoPendienteOperativo) => void;
  onMetricaFilter: (status: string) => void;
}>) {
  const ordersQuery = usarConsultaContextual<{ orders: FilaOrden[]; counts: Record<string, number> }>("orders", "/orders/recent");
  const summaryQuery = usarConsultaContextual<{ pendingClaims: number }>("navigation-summary", "/orders/navigation-summary");
  const orders = ordersQuery.data?.orders;
  const pendingClaims = summaryQuery.data?.pendingClaims ?? 0;
  const loadError = ordersQuery.isError || summaryQuery.isError;
  const count = (status: string) => ordersQuery.data?.counts?.[status] || 0;
  const statusMeta: Record<string, { label: string; tone: string }> = {
    COTIZACION_PENDIENTE: { label: "Cotización pendiente", tone: "red" },
    ESPERA_APROBACION: { label: "Espera aprobación", tone: "amber" },
    ESPERA_REPUESTOS: { label: "Espera repuestos", tone: "blue" },
    EN_REPARACION: { label: "En reparación", tone: "green" },
    LISTA_PARA_ENTREGA: { label: "Lista para entrega", tone: "ready" },
  };
  const distribution = Object.entries(statusMeta);
  const pending = elementosPendientes(operationalPending);
  const [greeting, setGreeting] = useState(obtenerSaludo());
  const firstName = user.names.split(" ")[0];

  useEffect(() => {
    const interval = setInterval(() => {
      setGreeting(obtenerSaludo());
    }, 60_000);
    return () => clearInterval(interval);
  }, []);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{greeting}, {firstName}</h1>
          <p>Vista operativa del taller actualizada en tiempo real.</p>
        </div>
        <button className="btn primary" onClick={onNew}>
          + Nueva orden
        </button>
      </div>
      <div className="metrics">
        <Metrica label="Cotizaciones pendientes" tone="red" value={count("COTIZACION_PENDIENTE")} emptyLabel="Sin cotizaciones pendientes" onClick={() => onMetricaFilter("COTIZACION_PENDIENTE")} />
        <Metrica label="Pendientes de aprobación" tone="amber" value={count("ESPERA_APROBACION")} emptyLabel="Sin aprobaciones por atender" onClick={() => onMetricaFilter("ESPERA_APROBACION")} />
        <Metrica label="Espera de repuestos" tone="blue" value={count("ESPERA_REPUESTOS")} emptyLabel="Sin repuestos pendientes" onClick={() => onMetricaFilter("ESPERA_REPUESTOS")} />
        <Metrica label="En reparación" tone="green" value={count("EN_REPARACION")} emptyLabel="Sin vehículos en reparación" onClick={() => onMetricaFilter("EN_REPARACION")} />
      </div>
      {pendingClaims > 0 && (
        <button className="dashboard-alert" onClick={onOrders}>
          <b>{pendingClaims} siniestro{pendingClaims === 1 ? "" : "s"} pendiente{pendingClaims === 1 ? "" : "s"}</b>
          <span>Registrar número de siniestro en las órdenes correspondientes.</span>
          <i>Ver órdenes →</i>
        </button>
      )}
      {pending.length > 0 && <section className="dashboard-operational-pending card"><header><div><h2>Pendientes operativos</h2><small>Diagnósticos, checklists y cotizaciones que requieren atención.</small></div><span className="status amber">{operationalPending.total}</span></header><div>{pending.slice(0, 5).map((item) => <button key={`${item.kind}-${item.id}`} className="dashboard-pending-item" onClick={() => onOpenPending(item)}><span className={item.kind === "DIAGNOSIS_PENDING" ? "operational-diagnosis" : "operational-quote"}>{item.kind === "DIAGNOSIS_PENDING" ? "Diagnóstico pendiente" : item.kind === "CHECKLIST_PENDING" ? "Checklist pendiente" : "Cotización pendiente"}</span><strong>{item.orderNumber} · {item.plate}</strong><small>{item.client} · {relativeDate(item.createdAt)}</small></button>)}</div></section>}
      <div className="dashboard-columns">
        <section className="card">
          <header>
            <h2>Prioridades del taller</h2>
            <button className="btn small" onClick={onOrders}>Ver todas</button>
          </header>
          {loadError && (
            <div className="empty">No fue posible cargar las prioridades.</div>
          )}
          {!loadError && !orders && <output className="empty">Cargando órdenes...</output>}
          {!loadError && orders && orders.length > 0 && (
            <div className="dashboard-priorities">
              {orders.slice(0, 5).map((order) => {
                const meta = statusMeta[order.status] || { label: order.status, tone: "neutral" };
                return (
                  <button key={order.id} className={`dashboard-priority ${meta.tone}`} onClick={onOrders}>
                    <InsigniaPlaca plate={order.plate} compact />
                    <div>
                      <strong>{order.brand} {order.model} · {order.color}</strong>
                      <small>{order.plate} · {order.orderNumber} · {order.client} · {relativeDate(order.createdAt)}</small>
                    </div>
                    <b>{meta.label}</b>
                  </button>
                );
              })}
            </div>
          )}
          {!loadError && orders?.length === 0 && (
            <div className="empty">Aún no hay órdenes registradas.</div>
          )}
        </section>
        <section className="card">
          <header>
            <h2>Distribucion de casos</h2>
          </header>
          <div className="card-body">
            {distribution.map(([status, meta]) => {
              const total = count(status);
              const width = orders?.length ? Math.max(0, (total / orders.length) * 100) : 0;
              return (
                <div className="chart-row" key={status}>
                  <span>{meta.label}</span>
                  <div>
                    <i className={meta.tone} style={{ width: `${width}%` }} />
                  </div>
                  <b>{total}</b>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </>
  );
}
function Metrica({
  label,
  tone,
  value,
  emptyLabel,
  onClick,
}: Readonly<{
  label: string;
  tone: string;
  value: number;
  emptyLabel: string;
  onClick?: () => void;
}>) {
  const content = <><small>{label}</small><strong>{value}</strong><em>{value === 0 ? emptyLabel : "Requiere seguimiento"}</em></>;
  return (
    onClick
      ? <button type="button" className={`card metric ${tone} clickable`} onClick={onClick}>{content}</button>
      : <article className={`card metric ${tone}`}>{content}</article>
  );
}
function MarcadorModulo({ route }: Readonly<{ route: Ruta }>) {
  return (
    <>
      <div className="page-head">
        <div>
          <h1>{titles[route]}</h1>
          <p>
            Este modulo conservara el flujo operativo definido en el prototipo.
          </p>
        </div>
        {route === "new" && (
          <button className="btn primary">+ Nueva orden</button>
        )}
      </div>
      <section className="card">
        <div className="empty">Modulo en implementacion.</div>
      </section>
    </>
  );
}

type FilaOrden = {
  id: number;
  orderNumber: string;
  status: string;
  modality: string;
  client: string;
  plate: string;
  brand: string;
  model: string;
  color: string;
  claimPending: boolean | 0 | 1;
  createdAt: string;
};
const quoteLabels: Record<string, string> = { COTIZACION_PENDIENTE: "Por cotizar", ESPERA_APROBACION: "Enviada · espera aprobación" };
const ageLabels: Record<string, string> = { RECENT: "0–2 días", ATTENTION: "3–5 días", OVERDUE: "+5 días" };
const daysOld = (date: string) => Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(date).setHours(0, 0, 0, 0)) / 86_400_000);


function VistaCotizaciones({ onOpen, isSuperadmin = false }: Readonly<{ onOpen: (orderId: number) => void; isSuperadmin?: boolean }>) {
  const [search, setSearch] = useState(""); const [stage, setStage] = useState(""); const [modality, setModality] = useState(""); const [age, setAge] = useState(""); const [from, setFrom] = useState(""); const [to, setTo] = useState("");
  const [tab, setTab] = useState<"create" | "linked" | "independent">("linked");
  const navigateQuoteTab = (next: "create" | "linked" | "independent") => {
    if (tab === "create" && next !== "create" && localStorage.getItem("parautos-independent-quote-draft")
      && !window.confirm("Hay un borrador de cotización sin terminar. ¿Desea cambiar de pestaña y conservarlo?")) return;
    setTab(next);
  };
  const paging = usarPaginacion({ search, status: stage, modality, age, from, to, view: "quotes" });
  const ordersQuery = usarConsultaContextual<{ orders: FilaOrden[]; pagination: InformacionPagina; counts: Record<string, number>; estaVencido: number }>("orders", `/orders?${paging.params}`);
  const orders = ordersQuery.data?.orders;
  const loadError = ordersQuery.error?.message;
  const visible = orders ?? [];
  const counts = ordersQuery.data?.counts ?? {};
  const filterChips = [
    stage && `Etapa: ${quoteLabels[stage]}`, modality && `Modalidad: ${modality}`,
    age && `Antigüedad: ${ageLabels[age]}`, from && `Desde: ${from}`, to && `Hasta: ${to}`, search && `Búsqueda: ${search}`,
  ].filter(Boolean);
  const clear = () => { setSearch(""); setStage(""); setModality(""); setAge(""); setFrom(""); setTo(""); };
  return <>
    <div className="page-head"><div><h1>Cotizaciones</h1><p>Administre cotizaciones vinculadas e independientes desde un solo espacio.</p></div></div>
    <nav className="quotes-module-tabs" aria-label="Secciones de cotizaciones">
      <button className={tab === "create" ? "active" : ""} onClick={() => navigateQuoteTab("create")}>Crear cotización</button>
      <button className={tab === "linked" ? "active" : ""} onClick={() => navigateQuoteTab("linked")}>Cotizaciones <strong>{(counts.COTIZACION_PENDIENTE ?? 0) + (counts.ESPERA_APROBACION ?? 0)}</strong></button>
      <button className={tab === "independent" ? "active" : ""} onClick={() => navigateQuoteTab("independent")}>Cotizaciones independientes</button>
    </nav>
    {tab === "linked" && <>
    <div className="quote-inbox-metrics">
      <button className={stage === "" ? "active" : ""} onClick={() => setStage("")}><small>Casos por atender</small><strong>{(counts.COTIZACION_PENDIENTE ?? 0) + (counts.ESPERA_APROBACION ?? 0)}</strong></button>
      <button className={stage === "COTIZACION_PENDIENTE" ? "active amber" : "amber"} onClick={() => setStage("COTIZACION_PENDIENTE")}><small>Por cotizar</small><strong>{counts.COTIZACION_PENDIENTE ?? 0}</strong></button>
      <button className={stage === "ESPERA_APROBACION" ? "active blue" : "blue"} onClick={() => setStage("ESPERA_APROBACION")}><small>En aprobación</small><strong>{counts.ESPERA_APROBACION ?? 0}</strong></button>
      <article><small>Más de 5 días</small><strong>{ordersQuery.data?.estaVencido ?? 0}</strong></article>
    </div>
    <section className="card quote-inbox">
      <div className="quote-inbox-toolbar">
        <div className="quote-inbox-filter-group">
          <label>Etapa<select value={stage} onChange={(event) => setStage(event.target.value)}><option value="">Todas las etapas</option><option value="COTIZACION_PENDIENTE">Por cotizar</option><option value="ESPERA_APROBACION">Enviada · espera aprobación</option></select></label>
          <label>Modalidad<select value={modality} onChange={(event) => setModality(event.target.value)}><option value="">Todas las modalidades</option>{["PARTICULAR", "PACIFICO", "MAPFRE", "LA_POSITIVA", "RIMAC", "QUALITAS"].map((item) => <option key={item} value={item}>{item.replaceAll("_", " ")}</option>)}</select></label>
          <label>Antigüedad<select value={age} onChange={(event) => setAge(event.target.value)}><option value="">Todas</option><option value="RECENT">0–2 días</option><option value="ATTENTION">3–5 días</option><option value="OVERDUE">Más de 5 días</option></select></label>
        </div>
        <div className="quote-inbox-dates"><span>Fecha de creación</span><label>Desde<input type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></label><label>Hasta<input type="date" value={to} onChange={(event) => setTo(event.target.value)} /></label></div>
        <label className="quote-inbox-search">Buscar<input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Orden, placa, cliente o vehículo" /></label>
      </div>
      {filterChips.length > 0 && <div className="quote-inbox-resultbar"><div>{filterChips.map((item) => <span key={item}>{item}</span>)}</div><button onClick={clear}>Limpiar filtros</button></div>}
      <Paginacion controls={paging} info={ordersQuery.data?.pagination} busy={ordersQuery.isFetching} />
      <ResultadosCotizaciones orders={orders} visible={visible} loadError={loadError} onOpen={onOpen} />
    </section></>}
    {tab === "create" && <VistaCotizacionesIndependientes isSuperadmin={isSuperadmin} view="create" onCreated={() => setTab("independent")} onCancel={() => setTab("linked")} />}
    {tab === "independent" && <VistaCotizacionesIndependientes isSuperadmin={isSuperadmin} view="list" />}
  </>;
}

function ResultadosCotizaciones({ orders, visible, loadError, onOpen }: Readonly<{ orders?: FilaOrden[]; visible: FilaOrden[]; loadError?: string; onOpen: (id: number) => void }>) {
  if (!orders) return <div className="empty" role={loadError ? "alert" : "status"}>{loadError || "Cargando cotizaciones..."}</div>;
  if (!visible.length) return <div className="empty">No hay cotizaciones pendientes con estos filtros.</div>;
  return <>
    <div className="quote-inbox-head"><span aria-hidden="true" /><span>Vehículo y caso</span><span>Modalidad</span><span>Estado</span><span>Acción</span></div>
    <div className="quote-inbox-list">{visible.map((order) => <button className="quote-case" key={order.id} onClick={() => onOpen(order.id)}>
      <InsigniaPlaca plate={order.plate} />
      <div className="quote-case-summary"><strong>{order.brand} {order.model}</strong><small>{order.orderNumber} · {order.client} · Hace {daysOld(order.createdAt)} día(s)</small></div>
      <span className="quote-case-modality">{order.modality.replaceAll("_", " ")}</span>
      <b className={`status quote-case-status ${order.status === "COTIZACION_PENDIENTE" ? "amber" : "blue"}`}>{quoteLabels[order.status]}</b>
      <em className="quote-case-action">Abrir cotización →</em>
    </button>)}</div>
  </>;
}
function VistaOrdenes({ onNew, onOpen, initialStatus }: Readonly<{ onNew: () => void; onOpen: (orderId: number) => void; initialStatus?: string }>) {
  const [filter, setFilter] = useState("");
  const [status, setStatus] = useState(initialStatus ?? "ALL");
  const [modality, setModality] = useState("ALL");
  const [onlyPendingClaim, setOnlyPendingClaim] = useState(false);
  const paging = usarPaginacion({ search: filter, status, modality, pendingClaim: String(onlyPendingClaim) });
  const ordersQuery = usarConsultaContextual<{ orders: FilaOrden[]; pagination: InformacionPagina; total: number }>("orders", `/orders?${paging.params}`);
  const orders = ordersQuery.data?.orders;
  const loadError = ordersQuery.error?.message;
  const visible = orders ?? [];
  const statuses: Record<string, string> = {
    COTIZACION_PENDIENTE: "Cotización pendiente",
    ESPERA_APROBACION: "Espera aprobación",
    ESPERA_REPUESTOS: "Espera repuestos",
    EN_REPARACION: "En reparación",
    LISTA_PARA_ENTREGA: "Lista para entrega",
    ENTREGADA: "Entregada",
    CANCELADA: "Cancelada",
  };
  const statusTone = (value: string) => orderStatusTones[value] ?? "neutral";
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Órdenes del taller</h1>
          <p>Busca por cliente, placa, marca, modelo o número de orden.</p>
        </div>
        <button className="btn primary" onClick={onNew}>
          + Nueva orden
        </button>
      </div>
      <div className="order-filters">
        <input
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
          placeholder="Ej. Corolla blanca, ABC-123 u OS-2026"
        />
        <label>
          <span>Estado</span>
          <select value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="ALL">Todos los estados</option>
            {Object.entries(statuses).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
          </select>
        </label>
        <label>
          <span>Modalidad</span>
          <select value={modality} onChange={(event) => setModality(event.target.value)}>
            <option value="ALL">Todas las modalidades</option>
            {["PARTICULAR", "PACIFICO", "MAPFRE", "LA_POSITIVA", "RIMAC", "QUALITAS"].map((value) => <option value={value} key={value}>{value.replaceAll("_", " ")}</option>)}
          </select>
        </label>
        <label className="order-claim-filter">
          <input type="checkbox" checked={onlyPendingClaim} onChange={(event) => setOnlyPendingClaim(event.target.checked)} />
          {" Siniestro pendiente"}
        </label>
      </div>
      <section className="card order-list">
        <Paginacion controls={paging} info={ordersQuery.data?.pagination} busy={ordersQuery.isFetching} />
        {!orders && (
          <div className="empty" role={loadError ? "alert" : "status"}>{loadError || "Cargando órdenes..."}</div>
        )}
        {orders && visible.length === 0 && (
          <div className="empty">No hay coincidencias.</div>
        )}
        {orders && visible.length > 0 && (
          <><div className="order-column-headings" aria-hidden="true"><span>Placa</span><span>Vehículo y orden</span><span>Cliente y modalidad</span><span>Estado y acción</span></div>{visible.map((order) => (
            <button className="order-row" key={order.id} onClick={() => onOpen(order.id)}>
              <InsigniaPlaca plate={order.plate} />
              <div>
                <strong>
                  {order.brand} {order.model} · {order.color}
                </strong>
                <small>{order.plate} · {order.orderNumber} · {relativeDate(order.createdAt)}</small>
              </div>
              <div>
                <strong>{order.client}</strong>
                <small>{order.modality.replace("_", " ")}</small>
              </div>
              <div>
                <span className={`status ${statusTone(order.status)}`}>{statuses[order.status] || order.status}</span>
                {Boolean(order.claimPending) && <small className="claim-pending">Siniestro pendiente</small>}
                <small className="order-open">Ver detalle →</small>
              </div>
            </button>
          ))}</>
        )}
      </section>
    </>
  );
}
type RepuestoGestionado = { id: number; orderId: number; orderNumber: string; plate: string; brand: string; model: string; claimNumber?: string; description: string; quantity: number; receivedQuantity: number; partialReceived: boolean; fullyReceived: boolean; partiallyReceived: boolean; freightRequested: boolean; managementStatus: "POR_GESTIONAR" | "PEDIDO" | "EN_TALLER"; quality: "ORIGINAL" | "ALTERNATIVO"; partCode?: string; expectedDate?: string; providerId?: number | null; providerName?: string; providerContact?: string; providerEmail?: string; providerPhone?: string; notes?: string };
const estaVencido = (part: RepuestoGestionado) => !part.fullyReceived && Boolean(part.expectedDate) && new Date(`${part.expectedDate}T00:00:00`) < new Date(new Date().toDateString());
function tonoRepuesto(part: RepuestoGestionado) {
  if (part.fullyReceived) return "green";
  if (estaVencido(part)) return "red";
  return part.partiallyReceived ? "blue" : "amber";
}
function expectedDateLabel(date?: string) {
  if (!date) return "Sin fecha estimada";
  const formatted = new Date(`${date}T00:00:00`).toLocaleDateString("es-PE");
  return `ETA ${formatted}`;
}
function PanelGlobalRepuestos({ onOpenOrder }: Readonly<{ onOpenOrder: (orderId: number) => void }>) {
  const [search, setSearch] = useState(""); const [status, setStatus] = useState(""); const [provider, setProvider] = useState(""); const [urgency, setUrgency] = useState(""); const [quality, setQuality] = useState("");
  const paging = usarPaginacion({ search, status, provider, age: urgency, quality });
  const partsQuery = usarConsultaContextual<{ parts: RepuestoGestionado[]; pagination: InformacionPagina; metrics: Record<string, number>; providerOptions: { id: number; name: string }[] }>("orders", `/orders/parts/workbench?${paging.params}`);
  const parts = partsQuery.data?.parts;
  const all = parts ?? [];
  const mostrarEstado = (part: RepuestoGestionado) => part.fullyReceived ? "RECIBIDO" : part.managementStatus;
  const etiquetaEstado = (part: RepuestoGestionado) => ({ POR_GESTIONAR: "Por gestionar", PEDIDO: "Pedido", EN_TALLER: "En taller", RECIBIDO: "Recibido" }[mostrarEstado(part)] || mostrarEstado(part));
  const visible = all;
  const providerOptions = (partsQuery.data?.providerOptions ?? []).map((p) => [String(p.id), p.name]);
  const clearFilters = () => { setSearch(""); setStatus(""); setProvider(""); setUrgency(""); setQuality(""); }; const activeFilters = Boolean(search || status || provider || urgency || quality);
  const metrics = [
    ["Vencidos", partsQuery.data?.metrics.estaVencido ?? 0, "estaVencido"],
    ["Pedidos", partsQuery.data?.metrics.ordered ?? 0, "ordered"],
    ["Sin proveedor", partsQuery.data?.metrics.unassigned ?? 0, "unassigned"],
    ["Recibidos", partsQuery.data?.metrics.received ?? 0, "received"],
  ];
  return <section className="global-parts-workbench">
    <header className="page-head"><div><h1>Gestión de repuestos</h1><p>Priorice solicitudes y recepciones de todos los casos.</p></div></header>
    <div className="global-parts-metrics" aria-label="Indicadores de repuestos">{metrics.map(([label, count, tone]) => <article className={`card ${tone}`} key={label as string}><small>{label}</small><strong>{count}</strong></article>)}</div>
    <section className="card global-parts-panel"><div className="global-parts-filters"><div className="global-parts-filter-group"><label>Estado<select value={status} onChange={(event) => setStatus(event.target.value)}><option value="">Todos</option><option value="POR_GESTIONAR">Por gestionar</option><option value="PEDIDO">Pedido</option><option value="RECIBIDO">Recibido</option><option value="EN_TALLER">En taller</option></select></label><label>Urgencia<select value={urgency} onChange={(event) => setUrgency(event.target.value)}><option value="">Todas</option><option value="OVERDUE">Vencido</option><option value="NEXT_3">Próximos 3 días</option><option value="NO_DATE">Sin fecha</option></select></label><label>Proveedor<select value={provider} onChange={(event) => setProvider(event.target.value)}><option value="">Todos</option><option value="NO_PROVIDER">Sin proveedor</option>{providerOptions.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label><label>Calidad<select value={quality} onChange={(event) => setQuality(event.target.value)}><option value="">Todas</option><option value="ORIGINAL">Original</option><option value="ALTERNATIVO">Alternativo</option></select></label></div><label className="global-parts-search">Buscar<input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Orden, placa, siniestro, código, proveedor o repuesto" /></label></div>
      {activeFilters && <div className="global-parts-result"><button onClick={clearFilters}>Limpiar filtros</button></div>}
      <Paginacion controls={paging} info={partsQuery.data?.pagination} busy={partsQuery.isFetching} />
      <div className="global-parts-table-wrap"><table className="global-parts-table"><thead><tr><th>Repuesto</th><th>Orden y vehículo</th><th>Estado</th><th>Proveedor / ETA</th><th>Recepción</th><th aria-label="Acciones" /></tr></thead><tbody>{visible.map((part) => <tr key={part.id}><td><strong>{part.description}</strong>{part.partCode && <small>Cód. {part.partCode}</small>}</td><td><strong>{part.orderNumber}</strong><small>{part.plate} · {part.brand} {part.model}</small></td><td><span className={`status ${tonoRepuesto(part)}`}>{etiquetaEstado(part)}</span></td><td><strong>{part.providerName || "Sin proveedor"}</strong><small>{expectedDateLabel(part.expectedDate)}</small></td><td><strong>{part.receivedQuantity} de {part.quantity}</strong><small>{part.fullyReceived ? "Recepción completa" : "Pendiente de recepción"}</small></td><td><button className="btn small" onClick={() => onOpenOrder(part.orderId)}>Gestionar</button></td></tr>)}</tbody></table></div>
      <div className="global-parts-cards">{visible.map((part) => <article key={part.id}><div><span className={`status ${tonoRepuesto(part)}`}>{etiquetaEstado(part)}</span><button className="btn small" onClick={() => onOpenOrder(part.orderId)}>Gestionar</button></div><strong>{part.description}</strong><p>{part.orderNumber} · {part.plate}</p><dl><div><dt>Proveedor</dt><dd>{part.providerName || "Sin proveedor"}</dd></div><div><dt>Recepción</dt><dd>{part.receivedQuantity} de {part.quantity}</dd></div>{part.expectedDate && <div><dt>ETA</dt><dd>{new Date(`${part.expectedDate}T00:00:00`).toLocaleDateString("es-PE")}</dd></div>}</dl></article>)}</div>
      {partsQuery.error && <p role="alert">{partsQuery.error.message}</p>}
      {!partsQuery.isFetching && !visible.length && <p className="empty">No hay repuestos que coincidan con los filtros.</p>}
    </section>
  </section>;
}
void PanelGlobalRepuestos;

export function App() {
  const [state, setState] = useState<EstadoAplicacion>("loading");
  const [user, setUser] = useState<CurrentUser>();
  useEffect(() => {
    Promise.all([
      solicitarApi<{ configured: boolean }>("/setup/status"),
      solicitarApi<{ user: CurrentUser }>("/auth/me").catch(() => undefined),
    ])
      .then(([setup, session]) => {
        if (session?.user) {
          setUser(session.user);
          setState("dashboard");
        } else setState(setup.configured ? "login" : "setup");
      })
      .catch(() => setState("login"));
  }, []);
  if (state === "loading")
    return <main className="loading-screen">Cargando PARAUTOS...</main>;
  if (state === "setup")
    return <FormularioConfiguracion onComplete={() => setState("login")} />;
  if (state === "login")
    return (
      <FormularioInicioSesion
        onLogin={(currentUser) => {
          setUser(currentUser);
          setState("dashboard");
        }}
      />
    );
  return (
    <PanelPrincipal
      user={user!}
      onLogout={() =>
        solicitarApi("/auth/logout", { method: "POST" }).then(() => {
          setUser(undefined);
          setState("login");
        })
      }
    />
  );
}
