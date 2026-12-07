import { Suspense, useEffect, useState, type FormEvent } from "react";
import { solicitarApi } from "./cliente-api";
import { DetalleRecepcion } from "./detalle-recepcion";
import { BarraExportacionCotizacion } from "./barra-exportacion-cotizacion";
import { EditorCotizacion } from "./editor-cotizacion";
import { PanelRepuestosOrden } from "./panel-repuestos-orden";
import { ControlFinal } from "./control-final";
import type { ReceptionSnapshot } from "@parautos/shared";
import { etiquetaAccionAuditoria } from "./etiquetas-auditoria";

type DetailTab = "summary" | "reception" | "quotes" | "parts" | "control" | "history";
 type DatosDetalleOrden = { receptionSnapshot?: ReceptionSnapshot | null; id: number; orderNumber: string; modality: string; client: string; plate: string; brand: string; model: string; color: string; claimPending: boolean | 0 | 1; publicCode?: string; internalStatus: string; publicStatus: string; claimNumber?: string; advisorName?: string; documentType: string; documentNumber: string; phone?: string; email?: string; operationalPhone?: string; operationalEmail?: string; year?: number; vin?: string; bodyCode?: string; bodyName: string; diagnosisPending: boolean; reception: null | { mileage?: number; fuelLevel?: number; considerations?: string[] | string; diagnosis?: string; diagnosisLegibility?: string; diagnosisReviewState?: string; checklistPending?: boolean; acceptedTerms: boolean }; checklist: Array<{ itemId: number; category: string; name: string; answer?: string; observation?: string }>; damages: Array<{ body: string; view: string; path: unknown[] }>; attachments: Array<{ id: number; category: string; originalName: string; mimeType: string; byteSize: number }>; history: Array<{ action: string; createdAt: string; actor?: string }> };

const detailStatuses: Record<string, { label: string; tone: string; progress: number }> = {
  COTIZACION_PENDIENTE: { label: "Cotización pendiente", tone: "red", progress: 25 },
  ESPERA_APROBACION: { label: "Espera de aprobación", tone: "amber", progress: 25 },
  ESPERA_REPUESTOS: { label: "Espera de repuestos", tone: "blue", progress: 50 },
  EN_REPARACION: { label: "En reparación", tone: "green", progress: 75 },
  LISTA_PARA_ENTREGA: { label: "Lista para entrega", tone: "ready", progress: 100 },
  ENTREGADA: { label: "Entregada", tone: "ready", progress: 100 },
  CANCELADA: { label: "Cancelada", tone: "neutral", progress: 0 },
};
export function DetalleOrden({ orderId, initialTab, onBack, isSuperadmin = false }: { orderId: number; initialTab?: DetailTab; onBack: () => void; isSuperadmin?: boolean }) {
  const [tab, setTab] = useState<DetailTab>(initialTab || "summary");
  const [order, setOrder] = useState<DatosDetalleOrden>();
  const [message, setMessage] = useState<string>();
  const [claimNumber, setClaimNumber] = useState("");
  const [quoteRevision, setQuoteRevision] = useState(0);
  const refreshOrder = async () => {
    try { setOrder((await solicitarApi<{ order: DatosDetalleOrden }>(`/orders/${orderId}`)).order); }
    catch (error) { setMessage(error instanceof Error ? error.message : "No fue posible actualizar la orden."); }
  };
  useEffect(() => {
    void refreshOrder();
  }, [orderId]);
  if (!order) return <div className="empty">{message || "Cargando detalle de orden..."}</div>;
  const status = detailStatuses[order.internalStatus] || {
    label: order.internalStatus.replaceAll("_", " "), tone: "neutral", progress: 0,
  };
  const completeClaim = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    try {
      await solicitarApi(`/orders/${orderId}/claim`, { method: "PATCH", body: JSON.stringify({ claimNumber }) });
      setOrder({ ...order, claimPending: false, claimNumber });
      setMessage("Siniestro registrado.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No fue posible registrar el siniestro.");
    }
  };
  const tabs: Array<[DetailTab, string]> = [
    ["summary", "Resumen"], ["reception", "Recepción"], ["quotes", "Cotización"],
    ["parts", "Repuestos"], ["control", "Control final"], ["history", "Historial"],
  ];
  return <>
    <section className="detail-hero">
      <div className="detail-identity"><button type="button" className="btn small" onClick={onBack}>← Órdenes</button><h1>{order.orderNumber}</h1><p>{order.brand} {order.model} · {order.color} · {order.plate}</p><div className="detail-meta"><span>{order.modality.replaceAll("_", " ")}</span><span>{order.bodyName}</span><span>Cliente: {order.client}</span></div><a className="btn small public-tracking-link" href={`/seguimiento?plate=${encodeURIComponent(order.plate)}&code=${encodeURIComponent(order.publicCode || "")}`} target="_blank" rel="noreferrer">Abrir seguimiento público ↗</a></div>
      <div className="detail-statuses"><span className={`status ${status.tone}`}>Interno · {status.label}</span><span className="status neutral">Público · {order.publicStatus.replaceAll("_", " ")}</span><label>Estado actual<select value={order.internalStatus} disabled aria-describedby="status-readonly"><option>{status.label}</option></select><small id="status-readonly">Solo lectura: no hay API de cambio manual de estado.</small></label></div>
    </section>
    <section className="detail-progress card"><div><small>Avance del caso</small><strong>{status.progress}%</strong><span>Etapa alcanzada; no representa avance físico exacto.</span></div><div className="progress-bar" aria-label={`Avance ${status.progress}%`}><i style={{ width: `${status.progress}%` }} /></div></section>
    {isSuperadmin && <AdminCorrections orderId={orderId} orderNumber={order.orderNumber} onChanged={refreshOrder} onMessage={setMessage} />}
    <div className="tabs detail-tabs" role="tablist" aria-label="Detalle de orden">{tabs.map(([key, label]) => <button type="button" key={key} role="tab" aria-selected={tab === key} className={tab === key ? "active" : ""} onClick={() => setTab(key)}>{label}</button>)}</div>
    {tab === "summary" && <><div className="detail-grid"><section className="card"><header><h2>Información del caso</h2></header><div className="card-body detail-fields"><DetailField label="Cliente" value={order.client} note={`${order.documentType} ${order.documentNumber}`} /><DetailField label="Vehículo" value={`${order.brand} ${order.model}`} note={`${order.plate} · ${order.color}`} /><DetailField label="Modalidad" value={order.modality.replaceAll("_", " ")} note={order.claimNumber ? `Siniestro: ${order.claimNumber}` : order.claimPending ? "Siniestro pendiente" : "Sin siniestro registrado"} /><DetailField label="Carrocería" value={order.bodyName} note={order.year ? `Año ${order.year}` : "Año no registrado"} /><DetailField label="Código público" value={order.publicCode || "No disponible"} note="Compártalo con el cliente junto con la placa para el seguimiento." /><DetailField label="Estados" value={`Interno: ${status.label}`} note={`Público: ${order.publicStatus.replaceAll("_", " ")}`} /></div></section><section className="card"><header><h2>Resumen de recepción</h2></header><div className="card-body detail-fields"><DetailField label="Kilometraje" value={order.reception?.mileage == null ? "No registrado" : `${order.reception.mileage} km`} /><DetailField label="Combustible" value={order.reception?.fuelLevel == null ? "No registrado" : `${order.reception.fuelLevel}%`} /><DetailField label="Checklist" value={`${order.checklist.length} ítems registrados`} /><DetailField label="Daños" value={`${order.damages.length} marcas registradas`} /><DetailField label="Evidencias" value={`${order.attachments.length} archivos adjuntos`} /><DetailField label="Diagnóstico" value={order.reception?.diagnosis ? "Registrado" : "No registrado"} /></div></section></div><OperationalDataEditor order={order} orderId={orderId} onChanged={refreshOrder} onMessage={setMessage} />{!order.claimNumber && order.modality !== "PARTICULAR" && <form className="claim-completion card" onSubmit={completeClaim}><strong>Completar siniestro pendiente</strong><input value={claimNumber} onChange={(event) => setClaimNumber(event.target.value)} placeholder="Número de siniestro" required /><button type="submit" className="btn primary">Registrar siniestro</button></form>}</>}
    {tab === "reception" && <Suspense fallback={<div className="empty">Cargando recepción...</div>}><DetalleRecepcion order={order} onRefresh={refreshOrder} /></Suspense>}
    {tab === "quotes" && <><Suspense fallback={<div className="empty">Cargando exportadores...</div>}><BarraExportacionCotizacion order={order} revision={quoteRevision} /></Suspense><Suspense fallback={<div className="empty">Cargando editor de cotización...</div>}><EditorCotizacion orderId={orderId} insurer={order.modality} diagnoses={order.attachments.filter((attachment) => attachment.category === "EVALUACION_MANUSCRITA")} onQuotesChanged={() => { setQuoteRevision((current) => current + 1); void refreshOrder(); }} /></Suspense></>}
    {tab === "parts" && <Suspense fallback={<div className="empty">Cargando repuestos...</div>}><PanelRepuestosOrden idOrden={orderId} alIniciarReparacion={refreshOrder} /></Suspense>}
    {tab === "control" && <Suspense fallback={<div className="empty">Cargando control final...</div>}><ControlFinal idOrden={orderId} orden={order} alCambiar={refreshOrder} /></Suspense>}
    {tab === "history" && <section className="card"><header><h2>Historial resumido</h2></header><div className="card-body history-list">{order.history.length ? order.history.map((event, index) => <div key={`${event.createdAt}-${index}`}><strong>{etiquetaAccionAuditoria(event.action)}</strong><span>{new Date(event.createdAt).toLocaleString()} · {event.actor || "Sistema"}</span></div>) : <p className="hint">No hay eventos registrados.</p>}</div></section>}
    {message && <p className="hint detail-message">{message}</p>}
  </>;
}
function DetailField({ label, value, note }: { label: string; value: string; note?: string }) { return <div><small>{label}</small><strong>{value}</strong>{note && <span>{note}</span>}</div>; }

function AdminCorrections({ orderId, orderNumber, onChanged, onMessage }: { orderId: number; orderNumber: string; onChanged: () => Promise<void>; onMessage: (message: string | undefined) => void }) {
  const [reason, setReason] = useState(""); const [busy, setBusy] = useState(false); const [feedback, setFeedback] = useState<string>();
  const run = async (action: "revert-to-pending" | "archive" | "reset" | "force-repair") => {
    if (reason.trim().length < 8) { const message = "Indique un motivo de al menos 8 caracteres."; setFeedback(message); onMessage(message); return; }
    const label = action === "archive" ? "Cancelar y archivar" : action === "reset" ? "Restablecer a recepción inicial" : action === "force-repair" ? "Forzar inicio de reparación" : "Revertir a cotización pendiente";
    if (!window.confirm(`${label} ${orderNumber}? Esta acción quedará auditada.`)) return;
    setBusy(true); setFeedback(undefined); onMessage(undefined);
    try { await solicitarApi(`/orders/${orderId}/admin/${action}`, { method: "POST", body: JSON.stringify({ reason }) }); setReason(""); await onChanged(); const message = "Corrección administrativa registrada."; setFeedback(message); onMessage(message); }
    catch (error) { const message = error instanceof Error ? error.message : "No fue posible aplicar la corrección."; setFeedback(message); onMessage(message); }
    finally { setBusy(false); }
  };
  return <section className="card operational-data-editor"><header><div><h2>Correcciones de superadministrador</h2><small>Las acciones se registran en auditoría y se bloquean si existen movimientos irreversibles.</small></div></header><div className="card-body operational-data-form"><label className="operational-reason">Motivo obligatorio<textarea value={reason} onChange={(event) => setReason(event.target.value)} minLength={8} maxLength={1000} required /></label>{feedback && <p className="form-error" role="alert">{feedback}</p>}<div className="operational-actions"><button type="button" className="btn" disabled={busy} onClick={() => void run("revert-to-pending")}>{busy ? "Procesando..." : "Revertir a cotización pendiente"}</button><button type="button" className="btn danger" disabled={busy} onClick={() => void run("force-repair")}>Forzar inicio de reparación</button><button type="button" className="btn danger" disabled={busy} onClick={() => void run("reset")}>Restablecer a recepción inicial</button><button type="button" className="btn danger" disabled={busy} onClick={() => void run("archive")}>Cancelar y archivar caso</button></div></div></section>;
}

function OperationalDataEditor({ order, orderId, onChanged, onMessage }: { order: DatosDetalleOrden; orderId: number; onChanged: () => Promise<void>; onMessage: (message: string | undefined) => void }) {
  const [editing, setEditing] = useState(false);
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [modality, setModality] = useState(order.modality);
  const [claimNumber, setClaimNumber] = useState("");
  const [claimPending, setClaimPending] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const terminal = ["ENTREGADA", "CANCELADA"].includes(order.internalStatus);
  const begin = () => {
    setPhone(order.operationalPhone || order.phone || "");
    setEmail(order.operationalEmail || order.email || "");
    setModality(order.modality);
    setClaimNumber(order.claimNumber || "");
    setClaimPending(Boolean(order.claimPending));
    setReason("");
    setEditing(true);
  };
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    onMessage(undefined);
    try {
      await solicitarApi(`/orders/${orderId}/operational-data`, {
        method: "PATCH",
        body: JSON.stringify({ phoneOverride: phone, emailOverride: email, modality, claimNumber, claimPendingReminder: claimPending, reason }),
      });
      setEditing(false);
      onMessage("Datos operativos actualizados.");
      await onChanged();
    } catch (error) {
      onMessage(error instanceof Error ? error.message : "No fue posible actualizar los datos operativos.");
    } finally {
      setBusy(false);
    }
  };
  return <section className="card operational-data-editor"><header><div><h2>Datos operativos actuales</h2><small>La recepción original y su documento A4 son inmutables; las correcciones quedan auditadas.</small></div>{!editing && <button type="button" className="btn small" disabled={terminal} onClick={begin}>Corregir datos</button>}</header>{editing ? <form className="card-body operational-data-form" onSubmit={submit}><label>Modalidad<select value={modality} onChange={(event) => { const next = event.target.value; setModality(next); if (next === "PARTICULAR") { setClaimNumber(""); setClaimPending(false); } }}><option value="PARTICULAR">Particular</option><option value="PACIFICO">Pacífico</option><option value="MAPFRE">Mapfre</option><option value="LA_POSITIVA">La Positiva</option><option value="RIMAC">Rimac</option><option value="QUALITAS">Qualitas</option></select></label><label>Teléfono operativo<input inputMode="tel" value={phone} onChange={(event) => setPhone(event.target.value)} maxLength={20} /></label><label>Correo operativo<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} maxLength={150} /></label>{modality !== "PARTICULAR" && <><label>Número de siniestro<input disabled={claimPending} value={claimNumber} onChange={(event) => setClaimNumber(event.target.value)} maxLength={60} required={!claimPending} /></label><label className="claim-field"><input type="checkbox" checked={claimPending} onChange={(event) => { setClaimPending(event.target.checked); if (event.target.checked) setClaimNumber(""); }} />Número de siniestro pendiente</label></>}<label className="operational-reason">Motivo de corrección<textarea required minLength={1} maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} /></label><div className="operational-actions"><button type="button" className="btn" disabled={busy} onClick={() => setEditing(false)}>Cancelar</button><button type="submit" className="btn primary" disabled={busy}>{busy ? "Guardando..." : "Guardar cambios"}</button></div></form> : <div className="card-body detail-fields"><DetailField label="Modalidad" value={order.modality.replaceAll("_", " ")} note={order.claimNumber ? `Siniestro: ${order.claimNumber}` : order.claimPending ? "Siniestro pendiente" : "Sin siniestro registrado"} /><DetailField label="Teléfono" value={order.operationalPhone || order.phone || "No registrado"} /><DetailField label="Correo" value={order.operationalEmail || order.email || "No registrado"} /></div>}</section>;
}
