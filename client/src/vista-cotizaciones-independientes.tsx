import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { collapseWhitespace, isRecognizedPlate, normalizePlate } from "@parautos/shared";
import { solicitarApi } from "./cliente-api";
import { manejarTeclaPartidaCotizacion } from "./editor-cotizacion";
import { normalizarNumerosCotizacion, redondearDecimalCotizacion } from "./numeros-cotizacion";
import { usarConsultaContextual } from "./consulta-contextual";
import type { ExportacionCotizacionIndependiente } from "./exportacion-cotizacion-independiente";

type LineaCotizacion = { type: "MANO_OBRA" | "REPUESTO"; category?: "PLANCHADO" | "PINTURA" | "MECANICA"; description: string; quantity: number; unitPrice: number; discountPercent?: number };
type CotizacionIndependiente = { id: number; quoteNumber: string; status: string; currency: "PEN" | "USD"; clientName?: string; claimNumber?: string; orderId?: number; orderNumber?: string; plate: string; brand?: string; model?: string; linesCount: number; total: number; createdAt: string };
type OpcionOrden = { id: number; orderNumber: string; plate: string; clientName: string; claimNumber?: string };
type DetalleCotizacion = ExportacionCotizacionIndependiente;
type QuoteCategory = [LineaCotizacion["type"], LineaCotizacion["category"], string];
type Tarifa = { hhPlanchado: number; hhMecanica: number; panoPintura: number };

const categories: QuoteCategory[] = [["MANO_OBRA", "PLANCHADO", "Planchado"], ["MANO_OBRA", "PINTURA", "Pintura"], ["MANO_OBRA", "MECANICA", "Mecánica"], ["REPUESTO", undefined, "Repuestos"]];
const newLine = (type: LineaCotizacion["type"], category?: LineaCotizacion["category"]): LineaCotizacion => ({ type, category, description: "", quantity: 1, unitPrice: 0, discountPercent: 0 });
const emptyDraft = () => categories.map(([type, category]) => newLine(type, category));
const money = (value: number, currency: "PEN" | "USD") => new Intl.NumberFormat("es-PE", { style: "currency", currency }).format(value);
const preventImplicitSave = (event: KeyboardEvent<HTMLInputElement>) => { if (event.key === "Enter") event.preventDefault(); };

function erroresReferencia(form: HTMLFormElement) {
  const { plate, clientDocument, clientPhone, year } = form.elements as HTMLFormControlsCollection & Record<"plate" | "clientDocument" | "clientPhone" | "year", HTMLInputElement>;
  const placa = normalizePlate(plate.value);
  return {
    plate: placa.length < 5 || placa.length > 9 ? "Ingrese una placa válida. Ejemplo: ABC-123." : undefined,
    year: !year.validity.valid ? "Ingrese un año entero entre 1900 y 2099." : undefined,
    clientDocument: clientDocument.value && !/^(\d{8}|\d{11})$/.test(clientDocument.value) ? "Ingrese un DNI de 8 dígitos o un RUC de 11 dígitos." : undefined,
    clientPhone: clientPhone.value && !/^\d{7,15}$/.test(clientPhone.value) ? "Ingrese un celular de 7 a 15 dígitos." : undefined,
  };
}

function erroresPartida(line: LineaCotizacion) {
  const description = collapseWhitespace(line.description);
  if (!description) return {};
  const quantity = Number.isFinite(line.quantity) ? redondearDecimalCotizacion(line.quantity, 3) : NaN;
  const unitPrice = Number.isFinite(line.unitPrice) ? redondearDecimalCotizacion(line.unitPrice, 2) : NaN;
  return {
    description: description.length < 2 || description.length > 500 ? "Ingrese de 2 a 500 caracteres." : undefined,
    quantity: !Number.isFinite(quantity) || quantity < 0.001 || quantity > 999999999.999 ? "Ingrese una cantidad entre 0.001 y 999999999.999." : undefined,
    unitPrice: !Number.isFinite(unitPrice) || line.unitPrice < 0 || unitPrice > 999999999999.99 ? "Ingrese un precio entre 0 y 999999999999.99." : undefined,
  };
}

const atributosError = (id: string, error?: string) => ({
  "aria-invalid": error ? true : undefined,
  "aria-describedby": error ? id : undefined,
});

function ErrorCotizacion({ id, error }: { id: string; error?: string }) {
  return error ? <small id={id} className="independent-quote-field-error">{error}</small> : null;
}

export function VistaCotizacionesIndependientes({ isSuperadmin = false, view = "all", onCreated, onCancel }: { isSuperadmin?: boolean; view?: "all" | "create" | "list"; onCreated?: () => void; onCancel?: () => void }) {
  const [showForm, setShowForm] = useState(false);
  const [errores, setErrores] = useState<ReturnType<typeof erroresReferencia>>();
  const [message, setMessage] = useState<string>();
  const [lines, setLines] = useState<LineaCotizacion[]>(emptyDraft);
  const [currency, setCurrency] = useState<"PEN" | "USD">("PEN");
  const [noParts, setNoParts] = useState(false);
  const [busy, setBusy] = useState(false);
  const [overrideFor, setOverrideFor] = useState<number>();
  const [overrideStatus, setOverrideStatus] = useState("APROBADA");
  const [overrideOrderId, setOverrideOrderId] = useState("");
  const [overrideReason, setOverrideReason] = useState("");
  const [preview, setPreview] = useState<DetalleCotizacion>();
  const [previewLoading, setPreviewLoading] = useState<number>();
  const [exportingQuoteId, setExportingQuoteId] = useState<number>();
  const [searchFilter, setSearchFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("TODOS");
  const [linkFilter, setLinkFilter] = useState("TODAS");
  const [insurers, setInsurers] = useState<Array<{ code: string; name: string }>>([]);
  const [selectedInsurer, setSelectedInsurer] = useState("");
  const [applyIgv, setApplyIgv] = useState(false);
  const [igvRate, setIgvRate] = useState(18);
  const [formDirty, setFormDirty] = useState(false);
  const [autoSavedAt, setAutoSavedAt] = useState<string>();
  const [rates, setRates] = useState<Record<string, Tarifa>>({});
  const formRef = useRef<HTMLFormElement>(null);
  const draftStorageKey = "parautos-independent-quote-draft";
  const formVisible = view === "create" || showForm;
  const quotes = usarConsultaContextual<{ quotes: CotizacionIndependiente[] }>("parts", "/parts/quotes");
  const orders = usarConsultaContextual<{ orders: OpcionOrden[] }>("parts", "/parts/orders/options");
  useEffect(() => { void solicitarApi<{ igvRate: number; insurers: Array<{ code: string; name: string; active: boolean; currency: "PEN" | "USD"; hhPlanchado: number; hhMecanica: number; panoPintura: number }> }>("/setup/configuration").then((result) => { setIgvRate(result.igvRate); setInsurers([...new Map(result.insurers.filter((item) => item.active).map((item) => [item.code, { code: item.code, name: item.name }])).values()]); setRates(Object.fromEntries(result.insurers.map((item) => [`${item.code}:${item.currency}`, { hhPlanchado: item.hhPlanchado, hhMecanica: item.hhMecanica, panoPintura: item.panoPintura }]))); }).catch(() => undefined); }, []);
  useEffect(() => { const rate = rates[`${selectedInsurer}:${currency}`]; if (!rate) return; setLines((current) => current.map((line) => line.unitPrice || !line.description ? { ...line, unitPrice: line.category === "PLANCHADO" ? rate.hhPlanchado : line.category === "MECANICA" ? rate.hhMecanica : line.category === "PINTURA" ? rate.panoPintura : line.unitPrice } : line)); }, [rates, selectedInsurer, currency]);
  const updateLine = (index: number, patch: Partial<LineaCotizacion>) => setLines((current) => current.map((line, position) => position === index ? { ...line, ...patch } : line));
  const addLine = (type: LineaCotizacion["type"], category?: LineaCotizacion["category"]) => { const index = lines.length; setFormDirty(true); setLines((current) => [...current, newLine(type, category)]); requestAnimationFrame(() => document.querySelector<HTMLInputElement>(`#independent-quote-line-${index}`)?.focus()); };
  const removeLine = (index: number) => { setFormDirty(true); setLines((current) => current.filter((_, position) => position !== index)); };
  const normalizeField = (index: number, field: "quantity" | "unitPrice") => { const value = lines[index][field]; if (Number.isFinite(value) && value >= 0) updateLine(index, { [field]: redondearDecimalCotizacion(value, field === "quantity" ? 3 : 2) }); };
  const setWithoutParts = (checked: boolean) => { if (checked && lines.some((line) => line.type === "REPUESTO" && line.description.trim())) { if (!window.confirm("Se eliminarán los repuestos de esta cotización. ¿Desea continuar?")) return; } if (checked) setLines((current) => current.filter((line) => line.type !== "REPUESTO")); setFormDirty(true); setNoParts(checked); };
  const resetForm = (form?: HTMLFormElement) => { form?.reset(); localStorage.removeItem(draftStorageKey); setErrores(undefined); setLines(emptyDraft()); setCurrency("PEN"); setSelectedInsurer(""); setApplyIgv(false); setNoParts(false); setFormDirty(false); setAutoSavedAt(undefined); };
  const closeForm = () => { if (formDirty && !window.confirm("Hay cambios sin guardar. ¿Desea cerrar y conservar el borrador automático?")) return; setShowForm(false); };
  const restoreDraft = () => {
    try {
      const saved = JSON.parse(localStorage.getItem(draftStorageKey) || "null") as { lines?: LineaCotizacion[]; currency?: "PEN" | "USD"; noParts?: boolean; selectedInsurer?: string; applyIgv?: boolean } | null;
      if (!saved?.lines?.length) return;
      setLines(saved.lines); setCurrency(saved.currency || "PEN"); setNoParts(Boolean(saved.noParts)); setSelectedInsurer(saved.selectedInsurer || ""); setApplyIgv(Boolean(saved.applyIgv)); setFormDirty(true); setAutoSavedAt("Borrador local restaurado");
    } catch { localStorage.removeItem(draftStorageKey); }
  };
  const openForm = () => { setShowForm(true); if (localStorage.getItem(draftStorageKey)) restoreDraft(); };
  useEffect(() => {
    if (view === "create" && localStorage.getItem(draftStorageKey)) restoreDraft();
  }, [view]);
  useEffect(() => {
    if (!formVisible || !formDirty) return;
    const timer = window.setTimeout(() => {
      localStorage.setItem(draftStorageKey, JSON.stringify({ lines, currency, noParts, selectedInsurer, applyIgv }));
      setAutoSavedAt(new Date().toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" }));
    }, 500);
    return () => window.clearTimeout(timer);
  }, [formVisible, formDirty, lines, currency, noParts, selectedInsurer, applyIgv]);
  const cantidadPartidas = lines.filter((line) => line.description.trim()).length;
  const errorPartidas = errores && (cantidadPartidas === 0
    ? "Agregue al menos una partida con descripción."
    : cantidadPartidas > 200 ? "La cotización admite hasta 200 partidas." : undefined);
  const create = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const validacion = erroresReferencia(form);
    setErrores(validacion);
    setMessage(undefined);
    if (Object.values(validacion).some(Boolean) || cantidadPartidas === 0 || cantidadPartidas > 200
      || lines.some((line) => Object.values(erroresPartida(line)).some(Boolean))) {
      requestAnimationFrame(() => form.querySelector<HTMLElement>('[aria-invalid="true"], #cotizacion-partidas-error')?.focus());
      return;
    }
    const values = new FormData(form);
    const plate = normalizePlate(String(values.get("plate") || ""));
    if (!isRecognizedPlate(plate) && !window.confirm(`El formato de placa "${plate}" no coincide con los estándares habituales. ¿Desea continuar?`)) return;
    const document = String(values.get("clientDocument") || "").replace(/\D/g, "");
    const phone = String(values.get("clientPhone") || "").replace(/\D/g, "");
    let normalizedLines: LineaCotizacion[];
    try { normalizedLines = lines.filter((line) => line.description.trim()).map((line) => normalizarNumerosCotizacion({ ...line, description: line.description.trim() })); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Revise las cantidades y precios."); return; }
    setBusy(true);
    try {
      await solicitarApi("/parts/quotes", { method: "POST", body: JSON.stringify({ plate, brand: String(values.get("brand") || "") || undefined, model: String(values.get("model") || "") || undefined, year: values.get("year") ? Number(values.get("year")) : undefined, color: String(values.get("color") || "") || undefined, clientName: String(values.get("clientName") || "") || undefined, clientDocument: document || undefined, clientPhone: phone || undefined, insurer: String(values.get("insurer") || "") || undefined, applyIgv, claimNumber: String(values.get("claimNumber") || "") || undefined, currency, notes: String(values.get("notes") || "") || undefined, lines: normalizedLines }) });
      const omittedLines = lines.length - normalizedLines.length;
      setMessage(`Cotización independiente creada.${omittedLines ? ` Se omitieron ${omittedLines} fila(s) sin descripción.` : ""}`);
      resetForm(form); setShowForm(false); await quotes.refetch(); onCreated?.();
    } catch (error) { setMessage(error instanceof Error ? error.message : "No fue posible crear la cotización."); }
    finally { setBusy(false); }
  };
  const status = async (quoteId: number, next: string) => { try { await solicitarApi(`/parts/quotes/${quoteId}/status`, { method: "PATCH", body: JSON.stringify({ status: next }) }); await quotes.refetch(); } catch (error) { setMessage(error instanceof Error ? error.message : "No fue posible actualizar la cotización."); } };
  const link = async (quoteId: number, orderId: number | null) => { try { await solicitarApi(`/parts/quotes/${quoteId}/order`, { method: "PUT", body: JSON.stringify({ orderId }) }); await quotes.refetch(); } catch (error) { setMessage(error instanceof Error ? error.message : "No fue posible vincular la orden."); } };
  const openPreview = async (quoteId: number) => { setPreviewLoading(quoteId); try { setPreview(await solicitarApi<DetalleCotizacion>(`/parts/quotes/${quoteId}`)); } catch (error) { setMessage(error instanceof Error ? error.message : "No fue posible cargar la cotización."); } finally { setPreviewLoading(undefined); } };
  const exportQuote = async (quoteId: number, format: "pdf" | "xlsx") => { setExportingQuoteId(quoteId); try { const [{ descargarCotizacionIndependiente }, detail] = await Promise.all([import("./exportacion-cotizacion-independiente"), solicitarApi<DetalleCotizacion>(`/parts/quotes/${quoteId}`)]); await descargarCotizacionIndependiente(detail, format); } catch (error) { setMessage(error instanceof Error ? error.message : "No fue posible exportar la cotización."); } finally { setExportingQuoteId(undefined); } };
  const generateRequest = async (quote: CotizacionIndependiente) => { if (!quote.orderId) { setMessage("Vincule una orden antes de generar la solicitud de repuestos."); return; } if (!window.confirm(`Generar solicitud de repuestos desde ${quote.quoteNumber}?`)) return; try { const result = await solicitarApi<{ id: number; lines: number }>(`/parts/quotes/${quote.id}/request`, { method: "POST" }); setMessage(`Solicitud generada con ${result.lines} partida(s).`); await quotes.refetch(); } catch (error) { setMessage(error instanceof Error ? error.message : "No fue posible generar la solicitud."); } };
  const override = async (event: FormEvent<HTMLFormElement>, quote: CotizacionIndependiente) => { event.preventDefault(); try { await solicitarApi(`/parts/quotes/${quote.id}/admin/override`, { method: "POST", body: JSON.stringify({ status: overrideStatus, orderId: overrideOrderId ? Number(overrideOrderId) : null, reason: overrideReason }) }); setOverrideFor(undefined); setOverrideReason(""); setMessage("Excepción administrativa registrada."); await quotes.refetch(); } catch (error) { setMessage(error instanceof Error ? error.message : "No fue posible registrar la excepción."); } };
  const grossTotal = lines.reduce((sum, line) => sum + line.quantity * line.unitPrice, 0);
  const discountTotal = lines.reduce((sum, line) => sum + line.quantity * line.unitPrice * (line.discountPercent || 0) / 100, 0);
  const subtotal = grossTotal - discountTotal;
  const taxTotal = applyIgv ? subtotal * igvRate / 100 : 0;
  const grandTotal = subtotal + taxTotal;
  const normalizedSearch = searchFilter.trim().toLocaleLowerCase();
  const filteredQuotes = (quotes.data?.quotes || []).filter((quote) => (statusFilter === "TODOS" || quote.status === statusFilter) && (linkFilter === "TODAS" || (linkFilter === "VINCULADAS" ? Boolean(quote.orderId) : !quote.orderId)) && (!normalizedSearch || [quote.quoteNumber, quote.plate, quote.clientName, quote.claimNumber, quote.orderNumber].filter(Boolean).join(" ").toLocaleLowerCase().includes(normalizedSearch)));
  const closeEntry = () => {
    if (formDirty && !window.confirm("Hay cambios sin guardar. ¿Desea salir y conservar el borrador automático?")) return;
    if (view === "create") onCancel?.();
    else closeForm();
  };
  return <section className="global-parts-workbench independent-quotes">{view !== "create" && <header className="page-head"><div><h1>Cotizaciones independientes</h1><p>Prepare y gestione cotizaciones antes o después de registrar un caso.</p></div>{view === "all" && <button className="btn primary" onClick={() => showForm ? closeForm() : openForm()}>+ Nueva cotización</button>}</header>}
    {formVisible && <form ref={formRef} className={`card quote-editor quote-builder independent-quote-builder independent-quote-entry-panel${view === "create" ? " independent-quote-entry-inline" : ""}`} noValidate onChange={(event) => { setFormDirty(true); if (errores) setErrores(erroresReferencia(event.currentTarget)); }} onSubmit={(event) => void create(event)}><header><div><h2>Nueva cotización independiente</h2><small>Registre los datos disponibles y cotice con el mismo detalle del flujo de órdenes.</small></div><div className="independent-quote-entry-head-actions"><span className="status neutral">NUEVA COTIZACIÓN</span><button type="button" className="quote-remove independent-quote-close" aria-label="Cerrar nueva cotización" onClick={closeEntry}>×</button></div></header><div className="card-body">
       <section className="independent-quote-details"><div className="independent-quote-details-head"><h3>Datos de referencia</h3><small>La placa es obligatoria; los demás datos pueden completarse al vincular el caso.</small></div><div className="form-grid"><label>Placa *<input name="plate" required {...atributosError("cotizacion-placa-error", errores?.plate)} maxLength={9} placeholder="ABC-123 · NG-1234 · E ABC-789" onChange={(event) => { event.currentTarget.value = event.currentTarget.value.replace(/[^A-Za-z0-9- ]/g, "").toUpperCase(); }} onBlur={(event) => { event.currentTarget.value = normalizePlate(event.currentTarget.value); }} /><ErrorCotizacion id="cotizacion-placa-error" error={errores?.plate} /></label><label>Marca<input name="brand" maxLength={80} onChange={(event) => { event.currentTarget.value = event.currentTarget.value.toUpperCase(); }} /></label><label>Modelo<input name="model" maxLength={80} /></label><label>Año<input name="year" type="number" min="1900" max="2099" step="1" inputMode="numeric" {...atributosError("cotizacion-anio-error", errores?.year)} /><ErrorCotizacion id="cotizacion-anio-error" error={errores?.year} /></label><label>Color<input name="color" maxLength={60} /></label></div><div className="form-grid"><label>DNI o RUC<input name="clientDocument" inputMode="numeric" maxLength={11} placeholder="DNI (8) o RUC (11)" onChange={(event) => { event.currentTarget.value = event.currentTarget.value.replace(/\D/g, ""); }} {...atributosError("cotizacion-clientDocument-error", errores?.clientDocument)} /><ErrorCotizacion id="cotizacion-clientDocument-error" error={errores?.clientDocument} /></label><label>Cliente<input name="clientName" maxLength={180} /></label><label>Celular<input name="clientPhone" inputMode="numeric" maxLength={15} onChange={(event) => { event.currentTarget.value = event.currentTarget.value.replace(/\D/g, ""); }} {...atributosError("cotizacion-clientPhone-error", errores?.clientPhone)} /><ErrorCotizacion id="cotizacion-clientPhone-error" error={errores?.clientPhone} /></label><label>Seguro<select name="insurer" onChange={(event) => { setSelectedInsurer(event.target.value); setApplyIgv(Boolean(event.target.value)); }}><option value="">Particular / sin seguro</option>{insurers.map((item) => <option key={item.code} value={item.code}>{item.name}</option>)}</select></label><label>Siniestro<input name="claimNumber" maxLength={60} /></label></div></section>
       <div className="quote-settings"><label className="quote-check"><span>Este servicio no requiere repuestos</span><input type="checkbox" checked={noParts} onChange={(event) => setWithoutParts(event.target.checked)} /></label><label className="quote-check"><span>Aplicar IGV</span><input type="checkbox" checked={applyIgv} onChange={(event) => setApplyIgv(event.target.checked)} /></label><label>Moneda<select value={currency} onChange={(event) => setCurrency(event.target.value as "PEN" | "USD")}><option value="PEN">S/ Soles</option><option value="USD">US$ Dólares</option></select></label><label className="quote-reason">Observaciones<input name="notes" maxLength={4000} onKeyDown={preventImplicitSave} /></label></div>
       <h3 className="quote-labor-title">Mano de obra</h3>{errorPartidas && <p id="cotizacion-partidas-error" className="independent-quote-field-error" role="alert" tabIndex={-1}>{errorPartidas}</p>}{categories.filter(([type]) => type === "MANO_OBRA" || !noParts).map(([type, category, title]) => { const rows = lines.map((line, index) => ({ line, index })).filter(({ line }) => line.type === type && line.category === category); const subtotal = rows.reduce((sum, { line }) => sum + line.quantity * line.unitPrice * (1 - (line.discountPercent || 0) / 100), 0); return <section className="quote-section" key={title}><div className="quote-section-head"><div><h3>{title}</h3><small>{money(subtotal, currency)}</small></div><button type="button" className="btn small" onClick={() => addLine(type, category)}>+ Agregar</button></div><div className="quote-table"><div className="quote-table-head"><span>Descripción</span><span>{category === "PINTURA" ? "Paño" : type === "REPUESTO" ? "Unidad" : "HH"}</span><span>VVU</span><span>DCTO %</span><span>VV</span><span /></div>{rows.map(({ line, index }) => { const error = errores ? erroresPartida(line) : {}; return <div className="quote-row" key={index}><div><input id={`independent-quote-line-${index}`} aria-label={`Descripción de ${title}`} {...atributosError(`cotizacion-descripcion-${index}`, error.description)} value={line.description} placeholder="Escriba y presione Enter" onKeyDown={(event) => manejarTeclaPartidaCotizacion(event, () => addLine(type, category))} onChange={(event) => updateLine(index, { description: event.target.value })} /><ErrorCotizacion id={`cotizacion-descripcion-${index}`} error={error.description} /></div><div><input aria-label={`Cantidad de ${title}`} {...atributosError(`cotizacion-cantidad-${index}`, error.quantity)} type="number" min="0.001" step="0.001" value={line.quantity} onKeyDown={(event) => manejarTeclaPartidaCotizacion(event, () => addLine(type, category))} onChange={(event) => updateLine(index, { quantity: Number(event.target.value) || 0 })} onBlur={() => normalizeField(index, "quantity")} /><ErrorCotizacion id={`cotizacion-cantidad-${index}`} error={error.quantity} /></div><div><input aria-label={`Precio unitario de ${title}`} {...atributosError(`cotizacion-precio-${index}`, error.unitPrice)} type="number" min="0" step="0.01" value={line.unitPrice} onKeyDown={preventImplicitSave} onChange={(event) => updateLine(index, { unitPrice: Number(event.target.value) || 0 })} onBlur={() => normalizeField(index, "unitPrice")} /></div><input aria-label="Descuento porcentual" type="number" min="0" max="100" step="0.01" value={line.discountPercent || 0} onChange={(event) => updateLine(index, { discountPercent: Number(event.target.value) || 0 })} /><strong>{money(line.quantity * line.unitPrice * (1 - (line.discountPercent || 0) / 100), currency)}</strong><button type="button" className="quote-remove" onClick={() => removeLine(index)} aria-label={`Quitar ${title}`}>×</button></div>; })}</div></section>; })}
       <footer className="quote-total"><div className="independent-quote-totals"><div><span>Subtotal</span><strong>{money(subtotal, currency)}</strong></div><div><span>Descuento</span><strong>{money(discountTotal, currency)}</strong></div><div><span>IGV {applyIgv ? `(${igvRate}%)` : "(no aplicado)"}</span><strong>{money(taxTotal, currency)}</strong></div><div className="independent-quote-grand-total"><span>Total final</span><strong>{money(grandTotal, currency)}</strong></div>{autoSavedAt && <small className="independent-quote-autosave">Borrador automático: {autoSavedAt}</small>}</div><div className="quote-draft-actions"><button type="button" className="btn" disabled={busy} onClick={closeEntry}>Cancelar</button><button type="submit" className="btn primary" disabled={busy}>{busy ? "Guardando..." : "Guardar cotización"}</button></div></footer></div></form>}
    {message && <p className="hint quote-message independent-quote-message">{message}</p>}
    {view !== "create" && <section className="card independent-quote-list"><header><div><h2>Registro independiente</h2><small>Busque una orden por número, placa, cliente o siniestro antes de vincularla.</small></div><span>{quotes.data?.quotes.length || 0}</span></header><div className="independent-quote-toolbar"><input value={searchFilter} onChange={(event) => setSearchFilter(event.target.value)} placeholder="Buscar número, placa, cliente, siniestro u orden" /><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="TODOS">Todos los estados</option>{["BORRADOR", "ENVIADA", "APROBADA", "RECHAZADA", "CANCELADA"].map((status) => <option value={status} key={status}>{status}</option>)}</select><select value={linkFilter} onChange={(event) => setLinkFilter(event.target.value)}><option value="TODAS">Con y sin orden</option><option value="VINCULADAS">Con orden</option><option value="SIN_ORDEN">Sin orden</option></select></div>{filteredQuotes.length ? filteredQuotes.map((quote) => <article className="independent-quote-card" key={quote.id}><div className="independent-quote-summary"><div className="independent-quote-title"><strong>{quote.quoteNumber}</strong><span>{quote.status}</span></div><b>{quote.plate} · {quote.brand || "Marca no registrada"} {quote.model || ""}</b><small>{quote.clientName || "Sin cliente"} · {quote.linesCount} partidas · {money(Number(quote.total), quote.currency)}</small><small>{quote.orderNumber ? `Vinculada a ${quote.orderNumber}` : "Sin orden vinculada"}</small></div><div className="independent-quote-actions"><div className="independent-quote-documents"><button className="btn small" disabled={previewLoading === quote.id} onClick={() => void openPreview(quote.id)}>{previewLoading === quote.id ? "Cargando..." : "Ver detalle"}</button><button className="btn small quote-excel-action" disabled={exportingQuoteId === quote.id} onClick={() => void exportQuote(quote.id, "xlsx")}>Excel</button><button className="btn small quote-pdf-action" disabled={exportingQuoteId === quote.id} onClick={() => void exportQuote(quote.id, "pdf")}>PDF</button></div><OrderLinker quote={quote} disabled={["RECHAZADA", "CANCELADA"].includes(quote.status)} onLink={(orderId) => void link(quote.id, orderId)} /><div className="independent-quote-lifecycle">{quote.status === "BORRADOR" && <button className="btn small" onClick={() => void status(quote.id, "ENVIADA")}>Marcar enviada</button>}{quote.status === "ENVIADA" && <button className="btn small primary" onClick={() => void status(quote.id, "APROBADA")}>Aprobar</button>}{quote.status === "APROBADA" && <button className="btn small primary" onClick={() => void generateRequest(quote)} disabled={!quote.orderId}>Generar solicitud</button>}{isSuperadmin && <button className="btn small danger" onClick={() => { setOverrideFor(quote.id); setOverrideStatus(quote.status); setOverrideOrderId(quote.orderId ? String(quote.orderId) : ""); }}>Excepci?n</button>}</div></div>{isSuperadmin && overrideFor === quote.id && <form className="independent-quote-override" onSubmit={(event) => void override(event, quote)}><label>Estado<select value={overrideStatus} onChange={(event) => setOverrideStatus(event.target.value)}>{["BORRADOR", "ENVIADA", "APROBADA", "RECHAZADA", "CANCELADA"].map((item) => <option value={item} key={item}>{item}</option>)}</select></label><label>Orden<select value={overrideOrderId} onChange={(event) => setOverrideOrderId(event.target.value)}><option value="">Sin orden vinculada</option>{orders.data?.orders.map((order) => <option value={order.id} key={order.id}>{order.orderNumber} · {order.plate}</option>)}</select></label><label>Motivo obligatorio<input required minLength={8} maxLength={1000} value={overrideReason} onChange={(event) => setOverrideReason(event.target.value)} /></label><button className="btn small primary">Confirmar excepci?n</button><button type="button" className="btn small" onClick={() => setOverrideFor(undefined)}>Cancelar</button></form>}{preview?.quote.quoteNumber === quote.quoteNumber && <QuotePreview detail={preview} onClose={() => setPreview(undefined)} />}</article>) : <p className="empty">No hay cotizaciones que coincidan con los filtros.</p>}</section>}
  </section>;
}


function OrderLinker({ quote, disabled, onLink }: { quote: CotizacionIndependiente; disabled: boolean; onLink: (orderId: number | null) => void }) {
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const path = `/parts/orders/options?search=${encodeURIComponent(search)}`;
  const orders = usarConsultaContextual<{ orders: OpcionOrden[] }>("parts", path);
  const choose = (orderId: number) => { onLink(orderId); setSearch(""); setOpen(false); };
  if (quote.orderId) return <div className="order-linker linked"><span>Orden vinculada</span><strong>{quote.orderNumber}</strong><button type="button" className="btn small" disabled={disabled} onClick={() => onLink(null)}>Desvincular</button></div>;
  return <div className="order-linker"><label>Vincular a una orden<input disabled={disabled} value={search} placeholder="Buscar orden, placa, cliente o siniestro" onFocus={() => setOpen(true)} onChange={(event) => { setSearch(event.target.value); setOpen(true); }} /></label>{open && search.trim().length >= 2 && <div className="order-linker-results">{orders.isFetching ? <small>Buscando órdenes…</small> : orders.data?.orders.length ? orders.data.orders.map((order) => <button type="button" key={order.id} onMouseDown={(event) => event.preventDefault()} onClick={() => choose(order.id)}><strong>{order.orderNumber} · {order.plate}</strong><span>{order.clientName} · {order.claimNumber || "Sin siniestro"}</span></button>) : <small>No se encontraron órdenes.</small>}</div>}</div>;
}

function QuotePreview({ detail, onClose }: { detail: DetalleCotizacion; onClose: () => void }) {
  const { quote, lines } = detail;
  return <section className="independent-quote-preview"><header><div><small>Vista previa</small><h3>{quote.quoteNumber}</h3></div><button type="button" className="quote-remove" onClick={onClose} aria-label="Cerrar vista previa">×</button></header><div className="independent-quote-preview-meta"><span><b>Cliente</b>{quote.clientName || "No registrado"}</span><span><b>Vehículo</b>{`${quote.plate} · ${quote.brand || ""} ${quote.model || ""}`}</span><span><b>Seguro / siniestro</b>{`${quote.insurer || "No registrado"}${quote.claimNumber ? ` · ${quote.claimNumber}` : ""}`}</span><span><b>Orden</b>{quote.orderNumber || "Sin orden vinculada"}</span></div>{categories.map(([type, category, title]) => { const items = lines.filter((line) => line.type === type && line.category === category); return items.length ? <div className="independent-quote-preview-group" key={title}><h4>{title}</h4>{items.map((line, index) => <div key={index}><span>{line.description}</span><span>{line.quantity} × {money(Number(line.unitPrice), quote.currency)}</span><b>{money(Number(line.quantity) * Number(line.unitPrice), quote.currency)}</b></div>)}</div> : null; })}<footer><span>Total sin IGV</span><strong>{money(lines.reduce((sum, line) => sum + Number(line.quantity) * Number(line.unitPrice), 0), quote.currency)}</strong></footer></section>;
}
