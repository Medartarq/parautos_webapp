import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { solicitarApi } from "./cliente-api";
import { normalizarNumerosCotizacion, redondearDecimalCotizacion } from "./numeros-cotizacion";

// Avoid implicit saves from text/number fields while preserving native keyboard activation of buttons.
function preventImplicitSave(event: KeyboardEvent<HTMLInputElement>) {
  if (event.key === "Enter") event.preventDefault();
}

type QuoteLineKeyEvent = {
  key: string;
  repeat: boolean;
  nativeEvent: { isComposing: boolean };
  preventDefault: () => void;
};

export function manejarTeclaPartidaCotizacion(event: QuoteLineKeyEvent, addLine: () => void) {
  if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
  event.preventDefault();
  if (!event.repeat) addLine();
}

type Attachment = { id: number; category: string; originalName: string; mimeType: string; byteSize: number };

type QuoteLine = { type: "MANO_OBRA" | "REPUESTO"; category?: "PLANCHADO" | "PINTURA" | "MECANICA"; description: string; quantity: number; unitPrice: number; discountPercent?: number };
type QuoteVersion = { id: number; versionNumber: number; status: string; currency: "PEN" | "USD"; noParts: boolean; applyIgv: boolean; adjustmentReason?: string; createdAt: string; sentAt?: string; approvedAt?: string; totalWithoutIgv: number; igv?: number; total?: number; lines: QuoteLine[] };
const newQuoteLine = (type: QuoteLine["type"], category?: QuoteLine["category"]): QuoteLine => ({ type, category, description: "", quantity: 1, unitPrice: 0, discountPercent: 0 });
export function EditorCotizacion({ orderId, insurer, diagnoses, onQuotesChanged }: { orderId: number; insurer: string; diagnoses: Attachment[]; onQuotesChanged: () => void }) {
  const emptyDraft = () => [newQuoteLine("MANO_OBRA", "PLANCHADO"), newQuoteLine("MANO_OBRA", "PINTURA"), newQuoteLine("MANO_OBRA", "MECANICA"), newQuoteLine("REPUESTO")];
  const [quotes, setQuotes] = useState<QuoteVersion[]>(); const [draftId, setDraftId] = useState<number>(); const [draft, setDraft] = useState<QuoteLine[]>(emptyDraft); const [currency, setCurrency] = useState<"PEN" | "USD">("PEN"); const [noParts, setNoParts] = useState(false); const [applyIgv, setApplyIgv] = useState(insurer !== "PARTICULAR"); const [reason, setReason] = useState(""); const [message, setMessage] = useState<string>(); const [busy, setBusy] = useState(false); const [diagnosisOpen, setDiagnosisOpen] = useState(false); const [dirty, setDirty] = useState(false); const [rates, setRates] = useState<Record<string, { hhPlanchado: number; hhMecanica: number; panoPintura: number }>>({});
  useEffect(() => { const allowDocumentScroll = (event: WheelEvent) => { if (event.target instanceof HTMLElement && event.target.closest(".diagnosis-reference")) event.stopPropagation(); }; window.addEventListener("wheel", allowDocumentScroll, { capture: true, passive: true }); return () => window.removeEventListener("wheel", allowDocumentScroll, true); }, []);
  const load = async () => { const [quoteResult, draftResult] = await Promise.all([solicitarApi<{ quotes: QuoteVersion[] }>(`/orders/${orderId}/quotes`), solicitarApi<{ draft?: { id: number; currency: "PEN" | "USD"; noParts: boolean; applyIgv?: boolean; lines: QuoteLine[] } }>(`/orders/${orderId}/quote-draft`)]); setQuotes(quoteResult.quotes); const saved = draftResult.draft; setDraftId(saved?.id); setDraft(saved?.lines.length ? saved.lines : emptyDraft()); setCurrency(saved?.currency || "PEN"); setNoParts(saved?.noParts || false); setApplyIgv(saved?.applyIgv ?? insurer !== "PARTICULAR"); setDirty(false); };
  useEffect(() => { void load().catch((error: Error) => setMessage(error.message)); }, [orderId]);
  useEffect(() => { void solicitarApi<{ insurers: Array<{ code: string; currency: "PEN" | "USD"; hhPlanchado: number; hhMecanica: number; panoPintura: number }> }>("/setup/configuration").then((result) => setRates(Object.fromEntries(result.insurers.map((item) => [`${item.code}:${item.currency}`, { hhPlanchado: item.hhPlanchado, hhMecanica: item.hhMecanica, panoPintura: item.panoPintura }])))).catch(() => undefined); }, []);
  useEffect(() => { const rate = rates[`${insurer}:${currency}`]; if (!rate) return; setDraft((current) => current.map((line) => line.unitPrice || line.description === "" ? { ...line, unitPrice: line.category === "PLANCHADO" ? rate.hhPlanchado : line.category === "MECANICA" ? rate.hhMecanica : line.category === "PINTURA" ? rate.panoPintura : line.unitPrice } : line)); }, [rates, currency, insurer]);
  useEffect(() => { if (!dirty) return; const confirmExit = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; }; window.addEventListener("beforeunload", confirmExit); return () => window.removeEventListener("beforeunload", confirmExit); }, [dirty]);
  const cleanDraftStatus = draftId ? "Borrador guardado" : "Sin guardar";
  const versionCount = quotes?.length || 0; const requiresReason = versionCount > 0; const money = (value: number) => new Intl.NumberFormat("es-PE", { style: "currency" as const, currency }).format(value); const normalizedLines = () => draft.filter((line) => line.description.trim()).map((line) => normalizarNumerosCotizacion({ ...line, description: line.description.trim() }));
  const update = (index: number, patch: Partial<QuoteLine>) => { setDirty(true); setDraft((current) => current.map((line, position) => position === index ? { ...line, ...patch } : line)); }; const add = (type: QuoteLine["type"], category?: QuoteLine["category"]) => { const index = draft.length; setDirty(true); setDraft((current) => [...current, newQuoteLine(type, category)]); requestAnimationFrame(() => document.querySelector<HTMLInputElement>(`#quote-draft-${index}`)?.focus()); }; const remove = (index: number) => { setDirty(true); setDraft((current) => current.filter((_, position) => position !== index)); };
  const normalizeField = (index: number, field: "quantity" | "unitPrice") => {
    const value = draft[index][field];
    if (!Number.isFinite(value) || value < 0) return;
    const rounded = redondearDecimalCotizacion(value, field === "quantity" ? 3 : 2);
    if (rounded !== value) update(index, { [field]: rounded });
  };
  const setWithoutParts = (checked: boolean) => { if (checked && draft.some((line) => line.type === "REPUESTO" && line.description.trim())) { if (!window.confirm("Se eliminarán los repuestos del borrador. ¿Desea continuar?")) return; setDraft((current) => current.filter((line) => line.type !== "REPUESTO")); } setDirty(true); setNoParts(checked); };
  const saveDraft = async () => {
    setBusy(true);
    try {
      const lines = normalizedLines();
      const omittedLines = draft.length - lines.length;
      if (!lines.length) { setMessage("Agregue al menos una partida con descripción antes de guardar."); return false; }
       const result = await solicitarApi<{ draft: { id: number } }>(`/orders/${orderId}/quote-draft`, { method: "PUT", body: JSON.stringify({ currency, noParts, applyIgv, lines }) });
      setDraftId(result.draft.id);
      setDraft((current) => current.map((line) => line.description.trim() ? normalizarNumerosCotizacion(line) : line));
      setDirty(false);
      setMessage(`Borrador guardado.${omittedLines ? ` Se omitieron ${omittedLines} fila(s) sin descripción.` : ""}`);
      return true;
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No fue posible guardar el borrador.");
      return false;
    } finally { setBusy(false); }
  };
  const reloadDraft = async () => { if (dirty && !window.confirm("Hay cambios sin guardar. Recargar restaurará la última versión guardada. ¿Desea continuar?")) return; setBusy(true); try { await load(); setMessage(draftId ? "Borrador recargado desde la versión guardada." : "Aún no hay un borrador guardado."); } catch (error) { setMessage(error instanceof Error ? error.message : "No fue posible recargar el borrador."); } finally { setBusy(false); } };
  const createVersion = async () => { if (requiresReason && !reason.trim()) { setMessage("Indique el motivo del ajuste para crear la nueva versión."); return; } const saved = await saveDraft(); if (!saved) return; setBusy(true); try { await solicitarApi(`/orders/${orderId}/quotes/from-draft`, { method: "POST", body: JSON.stringify({ adjustmentReason: requiresReason ? reason.trim() : undefined }) }); setReason(""); await load(); onQuotesChanged(); setMessage(`Versión V${versionCount + 1} creada desde el borrador.`); } catch (error) { setMessage(error instanceof Error ? error.message : "No fue posible crear la versión."); } finally { setBusy(false); } };
  const action = async (quote: QuoteVersion, actionName: "send" | "approve" | "delete" | "generateRequest") => { if (actionName === "delete" && !window.confirm(`Eliminar V${quote.versionNumber}? La acción quedará auditada.`)) return; if (actionName === "generateRequest" && !window.confirm(`Generar una solicitud independiente para los repuestos de V${quote.versionNumber}?`)) return; setBusy(true); try { if (actionName === "generateRequest") { const result = await solicitarApi<{ id: number; lines: number }>(`/parts/orders/${orderId}/quotes/${quote.id}/request`, { method: "POST" }); setMessage(`Solicitud de repuestos generada con ${result.lines} partida(s).`); } else await solicitarApi(`/orders/${orderId}/quotes/${quote.id}${actionName === "delete" ? "" : `/${actionName}`}`, { method: actionName === "delete" ? "DELETE" : "POST" }); await load(); onQuotesChanged(); } catch (error) { setMessage(error instanceof Error ? error.message : "No fue posible actualizar la cotización."); } finally { setBusy(false); } };
  const categories: Array<[QuoteLine["type"], QuoteLine["category"], string]> = [["MANO_OBRA", "PLANCHADO", "Planchado"], ["MANO_OBRA", "PINTURA", "Pintura"], ["MANO_OBRA", "MECANICA", "Mecánica"], ["REPUESTO", undefined, "Repuestos"]]; const total = draft.reduce((sum, line) => sum + line.quantity * line.unitPrice * (1 - (line.discountPercent || 0) / 100), 0);
  return <div className={`quote-workspace${diagnosisOpen ? " diagnosis-open" : ""}`}>
    <form className="card quote-editor quote-builder" onSubmit={(event) => { event.preventDefault(); void saveDraft(); }}>
      <header><div><h2>Borrador de cotización</h2><small>{draftId ? "Edite, guarde el borrador y cree una versión cuando esté listo." : "Guarde el borrador antes de crear la primera versión."}</small></div><span className="status neutral">{draftId ? "BORRADOR GUARDADO" : "NUEVO BORRADOR"}</span></header>
      <div className="card-body">
        <div className="quote-settings">
           <label className="quote-check"><span>Este servicio no requiere repuestos</span><input type="checkbox" checked={noParts} onChange={(event) => setWithoutParts(event.target.checked)} /></label><label className="quote-check"><span>Aplicar IGV ({applyIgv ? "sí" : "no"})</span><input type="checkbox" checked={applyIgv} onChange={(event) => { setDirty(true); setApplyIgv(event.target.checked); }} /></label>
          {diagnoses.length > 0 && <QuoteDiagnosisButton diagnoses={diagnoses} onOpenChange={setDiagnosisOpen} />}
          <label>Moneda<select value={currency} onChange={(event) => { setDirty(true); setCurrency(event.target.value as "PEN" | "USD"); }}><option value="PEN">S/ Soles</option><option value="USD">US$ Dólares</option></select></label>
          <div className={`quote-draft-controls ${dirty ? "dirty" : ""}`}><span>{dirty ? "Cambios sin guardar" : cleanDraftStatus}</span><button type="button" className="quote-reload-draft" disabled={busy} onClick={() => void reloadDraft()}><b aria-hidden="true">↻</b> Recargar borrador</button></div>
          {requiresReason && <label className="quote-reason">Motivo de la nueva versión<input onKeyDown={preventImplicitSave} value={reason} onChange={(event) => { setDirty(true); setReason(event.target.value); }} required /></label>}
        </div>
        <h3 className="quote-labor-title">Mano de obra</h3>
        {categories.filter(([type]) => type === "MANO_OBRA" || !noParts).map(([type, category, title]) => {
          const rows = draft.map((line, index) => ({ line, index })).filter(({ line }) => line.type === type && line.category === category);
          const subtotal = rows.reduce((sum, { line }) => sum + line.quantity * line.unitPrice, 0);
          return <section className="quote-section" key={title}>
            <div className="quote-section-head"><div><h3>{title}</h3><small>{money(subtotal)}</small></div><button type="button" className="btn small" onClick={() => add(type, category)}>+ Agregar</button></div>
            <div className="quote-table">
              <div className="quote-table-head"><span>Descripción</span><span>{category === "PINTURA" ? "Paño" : type === "REPUESTO" ? "Unidad" : "HH"}</span><span>VVU</span><span>DCTO %</span><span>VV</span><span /></div>
              {rows.map(({ line, index }) => <div className="quote-row" key={index}>
                <input id={`quote-draft-${index}`} value={line.description} placeholder="Escriba y presione Enter" onKeyDown={(event) => manejarTeclaPartidaCotizacion(event, () => add(type, category))} onChange={(event) => update(index, { description: event.target.value })} />
                <input onKeyDown={(event) => manejarTeclaPartidaCotizacion(event, () => add(type, category))} type="number" min="0.001" step="0.001" value={line.quantity}
                  onChange={(event) => update(index, { quantity: Number(event.target.value) || 0 })}
                  onBlur={() => normalizeField(index, "quantity")} />
                <input onKeyDown={preventImplicitSave} type="number" min="0" step="0.01" value={line.unitPrice}
                  onChange={(event) => update(index, { unitPrice: Number(event.target.value) || 0 })}
                  onBlur={() => normalizeField(index, "unitPrice")} />
                <input aria-label="Descuento porcentual" type="number" min="0" max="100" step="0.01" value={line.discountPercent || 0} onChange={(event) => update(index, { discountPercent: Number(event.target.value) || 0 })} /><strong>{money(line.quantity * line.unitPrice * (1 - (line.discountPercent || 0) / 100))}</strong><button type="button" className="quote-remove" onClick={() => remove(index)}>×</button>
              </div>)}
            </div>
          </section>;
        })}
        <footer className="quote-total"><div><small>Total sin IGV</small><strong>{money(total)}</strong><span>La presente cotización no contempla IGV.</span></div><div className="quote-draft-actions"><button type="submit" className="btn" disabled={busy}>{busy ? "Guardando..." : "Guardar borrador"}</button><button type="button" className="btn primary" disabled={busy} onClick={() => void createVersion()}>{`Crear versión V${versionCount + 1}`}</button></div></footer>
      </div>
      {message && <p className="hint quote-message">{message}</p>}
    </form>
    <section className="card quote-overview"><header><div><h2>Historial de versiones</h2><small>Las versiones creadas son instantáneas auditables.</small></div></header><div className="card-body quote-history">{quotes?.length ? quotes.map((quote) => <article key={quote.id}><div><strong>V{quote.versionNumber} · {quote.status}</strong><span>{new Date(quote.createdAt).toLocaleString()}</span>{quote.adjustmentReason && <small>Motivo: {quote.adjustmentReason}</small>}</div><div><b>{new Intl.NumberFormat("es-PE", { style: "currency", currency: quote.currency }).format(quote.totalWithoutIgv)}</b></div>{quote.status === "PENDIENTE" && <div className="quote-actions"><button type="button" className="btn" disabled={busy} onClick={() => void action(quote, "send")}>Marcar enviada</button><button type="button" className="btn danger" disabled={busy} onClick={() => void action(quote, "delete")}>Eliminar</button></div>}{quote.status === "ENVIADA" && <div className="quote-actions"><button type="button" className="btn primary" disabled={busy} onClick={() => void action(quote, "approve")}>Aprobar</button></div>}{quote.status === "APROBADA" && !quote.noParts && quote.lines.some((line) => line.type === "REPUESTO") && <div className="quote-actions"><button type="button" className="btn primary" disabled={busy} onClick={() => void action(quote, "generateRequest")}>Generar solicitud de repuestos</button></div>}</article>) : <p className="hint">Aún no se creó una versión. Guarda el trabajo y crea V1 cuando esté listo.</p>}</div></section>
  </div>;
}
function QuoteDiagnosisButton({ diagnoses, onOpenChange }: { diagnoses: Attachment[]; onOpenChange: (open: boolean) => void }) {
  const [open, setOpen] = useState(false); const [zoom, setZoom] = useState(1); const [page, setPage] = useState(0); const [pan, setPan] = useState({ x: 0, y: 0 }); const [position, setPosition] = useState<{ x: number; y: number }>(); const [size, setSize] = useState({ width: 365, height: 620 }); const viewer = useRef<HTMLElement>(null);
  const diagnosis = diagnoses[Math.min(page, diagnoses.length - 1)]; const source = `/api/v1/attachments/${diagnosis.id}/content`; const changeOpen = (value: boolean) => { setOpen(value); onOpenChange(value); };
  const trackPointer = (event: import("react").PointerEvent, kind: "move" | "resize" | "resizeWidthLeft" | "pan") => { if (kind === "move" && (event.target as HTMLElement).closest("button")) return; event.preventDefault(); const rect = viewer.current?.getBoundingClientRect(); if (!rect) return; const startX = event.clientX; const startY = event.clientY; const start = { x: rect.left, y: rect.top, width: rect.width, height: rect.height, panX: pan.x, panY: pan.y }; const move = (pointer: PointerEvent) => { if (kind === "move") setPosition({ x: Math.max(8, Math.min(window.innerWidth - 240, start.x + pointer.clientX - startX)), y: Math.max(8, Math.min(window.innerHeight - 100, start.y + pointer.clientY - startY)) }); else if (kind === "pan") setPan({ x: start.panX + pointer.clientX - startX, y: start.panY + pointer.clientY - startY }); else if (kind === "resizeWidthLeft") { const width = Math.max(300, Math.min(window.innerWidth - 16, start.width - (pointer.clientX - startX))); setSize({ width, height: start.height }); setPosition({ x: start.x + start.width - width, y: start.y }); } else setSize({ width: Math.max(300, Math.min(window.innerWidth - 16, start.width + pointer.clientX - startX)), height: Math.max(380, Math.min(window.innerHeight - 16, start.height + pointer.clientY - startY)) }); }; const end = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", end); }; window.addEventListener("pointermove", move); window.addEventListener("pointerup", end); };
  const changePage = (next: number) => { setPage(next); setPan({ x: 0, y: 0 }); setZoom(1); };
  return <><button type="button" className="btn quote-diagnosis-button" onClick={() => changeOpen(true)}>◉ Ver diagnóstico ({diagnoses.length})</button>{open && <aside ref={viewer} className="diagnosis-reference" role="dialog" aria-label="Diagnóstico técnico" onPointerDownCapture={(event) => event.preventDefault()} onWheel={(event) => { event.preventDefault(); window.scrollBy({ top: event.deltaY, left: 0 }); }} style={{ width: size.width, height: size.height, left: position?.x, top: position?.y, right: position ? "auto" : undefined }}><header onPointerDown={(event) => trackPointer(event, "move")}><div><strong>Diagnóstico técnico</strong><small>Referencia visual para cotizar · Página {page + 1} de {diagnoses.length}</small></div><div><button type="button" onClick={() => setZoom((current) => Math.max(.75, current - .25))}>−</button><button type="button" onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }); }}>100%</button><button type="button" onClick={() => setZoom((current) => Math.min(3, current + .25))}>＋</button><button type="button" onClick={() => changeOpen(false)} aria-label="Cerrar diagnóstico">×</button></div></header><div className="diagnosis-reference-pages"><button type="button" onClick={() => changePage(Math.max(0, page - 1))} disabled={page === 0}>←</button><span>Página {page + 1} de {diagnoses.length}</span><button type="button" onClick={() => changePage(Math.min(diagnoses.length - 1, page + 1))} disabled={page === diagnoses.length - 1}>→</button></div><div className="diagnosis-reference-image" onPointerDown={(event) => trackPointer(event, "pan")}><img src={source} alt={diagnosis.originalName} style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }} /></div>{diagnoses.length > 1 && <div className="diagnosis-reference-thumbnails">{diagnoses.map((item, index) => <button type="button" className={index === page ? "active" : ""} key={item.id} onClick={() => changePage(index)}><img src={`/api/v1/attachments/${item.id}/content`} alt={`Página ${index + 1}`} /></button>)}</div>}<footer>{diagnosis.originalName} · {Math.ceil(diagnosis.byteSize / 1024)} KB</footer><button type="button" className="diagnosis-reference-resize" onPointerDown={(event) => trackPointer(event, "resize")} aria-label="Cambiar ancho y alto del visor" /><button type="button" className="diagnosis-reference-resize-side" onPointerDown={(event) => trackPointer(event, "resizeWidthLeft")} aria-label="Cambiar ancho del visor" /></aside>}</>;
}
