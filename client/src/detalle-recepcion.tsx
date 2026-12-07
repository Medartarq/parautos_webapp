import { useEffect, useState, type FormEvent } from "react";
import { solicitarApi, abrirAdjunto } from "./cliente-api";
import { descargarPdfRecepcion } from "./impresion-recepcion";
import { precargarRecursosPdfRecepcion } from "./svg-recepcion";
import type { ReceptionSnapshot } from "@parautos/shared";

type OrdenDetalleRecepcion = {
  receptionSnapshot?: ReceptionSnapshot | null;
  id: number; orderNumber: string; modality: string; claimNumber?: string; advisorName?: string; documentType: string; documentNumber: string;
  phone?: string; email?: string; year?: number; vin?: string; plate: string; brand: string; client: string; model: string; color: string;
  bodyCode?: string; bodyName: string; diagnosisPending: boolean;
  reception: null | { createdAt?: string; mileage?: number; fuelLevel?: number; considerations?: string[] | string; diagnosis?: string; diagnosisLegibility?: string; diagnosisReviewState?: string; checklistPending?: boolean; acceptedTerms: boolean };
  checklist: Array<{ itemId: number; category: string; categoryOrder?: number; name: string; itemOrder?: number; answer?: string; observation?: string }>;
  damages: Array<{ body: string; view: string; path: unknown[] }>;
  attachments: Array<{ id: number; category: string; originalName: string; mimeType: string; byteSize: number }>;
};

function DetailField({ label, value }: { label: string; value: string }) { return <div><small>{label}</small><strong>{value}</strong></div>; }
const repairPersistedText = (value: string) => {
  if (!/[ÃÂ]/.test(value)) return value;
  try { return decodeURIComponent(escape(value)); } catch { return value; }
};

export function DetalleRecepcion({ order: currentOrder, onRefresh }: { order: OrdenDetalleRecepcion; onRefresh: () => Promise<void> }) {
  const order = currentOrder.receptionSnapshot ? { ...currentOrder, ...currentOrder.receptionSnapshot.payload } : currentOrder;
  useEffect(() => {
    precargarRecursosPdfRecepcion(order.bodyCode || order.damages[0]?.body || "V3");
  }, [order.bodyCode, order.damages]);
  const considerations = Array.isArray(order.reception?.considerations) ? order.reception.considerations.map(repairPersistedText) : [];
  const categories = [...new Set(order.checklist.map((item) => item.category))];
  const diagnoses = order.attachments.filter((attachment) => attachment.category === "EVALUACION_MANUSCRITA");
  const receptionEvidence = order.attachments.filter((attachment) => attachment.category === "RECEPCION");
  const [diagnosisPage, setDiagnosisPage] = useState(0);
  const diagnosis = diagnoses[Math.min(diagnosisPage, Math.max(diagnoses.length - 1, 0))];
  const [diagnosisMessage, setDiagnosisMessage] = useState<string>();
  const [evidenceMessage, setEvidenceMessage] = useState<string>();
  const [editingChecklist, setEditingChecklist] = useState(false);
  const [checklistMessage, setChecklistMessage] = useState<string>();
  const [checklistDraft, setChecklistDraft] = useState<Record<number, { answer?: "SI" | "NO"; observation: string }>>({});
  useEffect(() => {
    setChecklistDraft(Object.fromEntries(order.checklist.map((item) => [item.itemId, { answer: item.answer === "SI" || item.answer === "NO" ? item.answer : undefined, observation: item.observation || "" }])));
  }, [order.checklist]);
  const downloadChecklist = async () => {
    try {
      await descargarPdfRecepcion({
        receivedAt: currentOrder.receptionSnapshot?.payload.receivedAt || order.reception?.createdAt,
        modality: order.modality,
        advisor: order.advisorName,
        claimNumber: order.claimNumber,
        plate: order.plate,
        documentNumber: order.documentNumber,
        brand: order.brand,
        client: order.client,
        model: order.model,
        phone: order.phone,
        year: order.year,
        color: order.color,
        vin: order.vin,
        email: order.email,
        mileage: order.reception?.mileage,
        fuelLevel: order.reception?.fuelLevel,
        considerations,
        checklist: order.checklist.filter((item) => item.answer).map((item) => ({ ...item, answer: item.answer! })),
        body: order.bodyCode || order.damages[0]?.body || "V3",
        damages: order.damages as Array<{ body: string; view: "01" | "02" | "03" | "04" | "05"; path: Array<{ u: number; v: number }> }>,
        evidenceCount: order.attachments.filter((attachment) => attachment.category === "RECEPCION").length,
        signature: order.attachments.find((attachment) => attachment.category === "OTRO") ? `/api/v1/attachments/${order.attachments.find((attachment) => attachment.category === "OTRO")?.id}/content` : undefined,
      }, order.orderNumber);
    } catch (error) {
      setDiagnosisMessage(error instanceof Error ? error.message : "No fue posible generar el checklist A4.");
    }
  };
  const uploadDiagnosis = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); const uploadForm = event.currentTarget; const files = new FormData(uploadForm).getAll("file").filter((value): value is File => value instanceof File && value.size > 0);
    if (!files.length) { setDiagnosisMessage("Seleccione una o más imágenes para continuar."); return; }
    setDiagnosisMessage(`Cargando ${files.length} página${files.length === 1 ? "" : "s"}...`);
    try {
      for (const file of files) { const form = new FormData(); form.append("category", "EVALUACION_MANUSCRITA"); form.append("file", file); await solicitarApi(`/attachments/orders/${order.id}`, { method: "POST", body: form }); }
      uploadForm.reset(); await onRefresh(); setDiagnosisPage(diagnoses.length); setDiagnosisMessage(`${files.length} página${files.length === 1 ? "" : "s"} cargada${files.length === 1 ? "" : "s"} y recordatorio completado.`);
    } catch (error) { setDiagnosisMessage(error instanceof Error ? error.message : "No fue posible cargar el diagnóstico."); }
  };
  const uploadEvidence = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const uploadForm = event.currentTarget;
    const files = new FormData(uploadForm).getAll("file").filter((value): value is File => value instanceof File && value.size > 0);
    if (!files.length) { setEvidenceMessage("Seleccione una o más imágenes para continuar."); return; }
    const validFiles = files.filter((file) => ["image/jpeg", "image/png", "image/webp"].includes(file.type) && file.size <= 5 * 1024 * 1024);
    if (validFiles.length !== files.length) { setEvidenceMessage("Solo se admiten imágenes JPG, PNG o WebP de hasta 5 MB."); return; }
    setEvidenceMessage(`Cargando ${files.length} imagen${files.length === 1 ? "" : "es"}...`);
    try {
      for (const file of validFiles) {
        const form = new FormData();
        form.append("category", "RECEPCION");
        form.append("file", file);
        await solicitarApi(`/attachments/orders/${order.id}`, { method: "POST", body: form });
      }
      uploadForm.reset();
      await onRefresh();
      setEvidenceMessage(`${validFiles.length} imagen${validFiles.length === 1 ? "" : "es"} agregada${validFiles.length === 1 ? "" : "s"} correctamente.`);
    } catch (error) {
      setEvidenceMessage(error instanceof Error ? error.message : "No fue posible cargar las evidencias.");
    }
  };
  const saveChecklist = async () => {
    const incomplete = order.checklist.find((item) => !checklistDraft[item.itemId]?.answer);
    if (incomplete) { setChecklistMessage(`Responda «${incomplete.name}» antes de guardar.`); return; }
    try {
      setChecklistMessage("Guardando inventario...");
      await solicitarApi(`/orders/${order.id}/reception/checklist`, {
        method: "PUT",
        body: JSON.stringify({ checklist: order.checklist.map((item) => ({ itemId: item.itemId, answer: checklistDraft[item.itemId]!.answer, observation: checklistDraft[item.itemId]!.observation || undefined })) }),
      });
      setEditingChecklist(false);
      setChecklistMessage("Inventario registrado correctamente.");
      await onRefresh();
    } catch (error) {
      setChecklistMessage(error instanceof Error ? error.message : "No fue posible guardar el inventario.");
    }
  };
  return <div className="reception-screen">

    <div className="reception-workspace">
        <section className="card reception-inventory-card">    {currentOrder.receptionSnapshot?.source === "LEGACY_BASELINE" && <p className="hint" role="note">Registro histórico: los datos se preservaron desde el {new Date(currentOrder.receptionSnapshot.capturedAt).toLocaleDateString("es-PE")}. No es posible reconstruir correcciones anteriores.</p>}<header><div><h2>Inventario de recepción</h2><small>{order.reception?.checklistPending ? "Inventario pendiente de completar" : `${order.checklist.length} items verificados al ingreso`}</small></div><div className="reception-document-actions"><span className={`status ${order.reception?.checklistPending ? "amber" : "neutral"}`}>{order.reception?.checklistPending ? "Checklist pendiente" : "Registro cerrado"}</span><button className="btn small reception-pdf-action" type="button" disabled={Boolean(order.reception?.checklistPending)} onClick={() => void downloadChecklist()}>Descargar checklist A4</button></div></header><div className="reception-inventory">{categories.map((category) => <section key={category}><h3>{category}</h3>{order.checklist.filter((item) => item.category === category).map((item) => <div key={item.name}><span>{item.name}</span><i className={item.answer === "SI" ? "yes" : "no"}>{item.answer === "SI" ? "OK" : "OBS"}</i>{item.observation && <small>{item.observation}</small>}</div>)}</section>)}</div></section>
      {order.reception?.checklistPending && <section className="card reception-checklist-pending-editor">
         <header><div><h2>Registrar inventario</h2><small>Complete los items pendientes para cerrar la alerta del caso.</small></div>{!editingChecklist && <button type="button" className="btn primary" onClick={() => { setEditingChecklist(true); setChecklistMessage(undefined); }}>Registrar inventario</button>}</header>
         {editingChecklist && <div className="reception-checklist-edit">{order.checklist.map((item) => {
           const draft = checklistDraft[item.itemId] || { observation: "" };
           return <div className="reception-checklist-edit-row" key={item.itemId}><div><strong>{item.category} ? {item.name}</strong><input value={draft.observation} maxLength={300} placeholder="Observacion opcional" onChange={(event) => setChecklistDraft((current) => ({ ...current, [item.itemId]: { ...draft, observation: event.target.value } }))} /></div><div className="segmented"><button type="button" className={draft.answer === "SI" ? "selected" : ""} onClick={() => setChecklistDraft((current) => ({ ...current, [item.itemId]: { ...draft, answer: "SI" } }))}>OK</button><button type="button" className={draft.answer === "NO" ? "selected no" : ""} onClick={() => setChecklistDraft((current) => ({ ...current, [item.itemId]: { ...draft, answer: "NO" } }))}>OBS</button></div></div>;
         })}<div className="reception-checklist-edit-actions"><button type="button" className="btn" onClick={() => setEditingChecklist(false)}>Cancelar</button><button type="button" className="btn primary" onClick={() => void saveChecklist()}>Guardar inventario</button></div></div>}
         {checklistMessage && <p className="hint" role="status">{checklistMessage}</p>}
       </section>}
       <section className="reception-insights"><article className="card"><header><h2>Consideraciones de ingreso</h2></header><div className="card-body"><p>{considerations.length ? considerations.join(" · ") : "Sin consideraciones registradas."}</p></div></article><article className="card"><header><h2>Condiciones registradas</h2></header><div className="card-body reception-metrics"><DetailField label="Kilometraje" value={order.reception?.mileage == null ? "No registrado" : `${order.reception.mileage} km`} /><DetailField label="Combustible" value={order.reception?.fuelLevel == null ? "No registrado" : `${order.reception.fuelLevel}%`} /><DetailField label="Carrocería" value={order.bodyName} /><DetailField label="Daños visibles" value={`${order.damages.length} marcas`} /><DetailField label="Firma" value="Registrada" /><DetailField label="Términos" value={order.reception?.acceptedTerms ? "Aceptados" : "Pendientes"} /></div></article></section>
        <section className="card reception-evidence-card"><header><div><h2>Evidencias de recepción</h2><small>{receptionEvidence.length ? `${receptionEvidence.length} imagen${receptionEvidence.length === 1 ? "" : "es"} registradas durante la recepción.` : "No se registraron imágenes durante la recepción."}</small></div></header>{receptionEvidence.length ? <div className="reception-evidence-grid">{receptionEvidence.map((attachment) => <article key={attachment.id}><a href={`/api/v1/attachments/${attachment.id}/content`} target="_blank" rel="noreferrer"><img src={`/api/v1/attachments/${attachment.id}/content`} alt={attachment.originalName} loading="lazy" /></a><div><span title={attachment.originalName}>{attachment.originalName}</span><a className="btn small" href={`/api/v1/attachments/${attachment.id}/content`} download={attachment.originalName}>Descargar</a></div></article>)}</div> : <p className="empty">Las evidencias que se carguen durante la creación de la orden aparecerán aquí.</p>}<form className="reception-evidence-upload" onSubmit={uploadEvidence}><label>Agregar evidencias<input name="file" type="file" accept="image/jpeg,image/png,image/webp" multiple /></label><button type="submit" className="btn primary">Cargar imágenes</button></form>{evidenceMessage && <p className="hint" role="status">{evidenceMessage}</p>}</section>
     </div>
    <aside className="reception-support card diagnosis-card"><header><div><small>Evaluación de recepción</small><h2>Diagnóstico</h2></div>{diagnosis ? <span className="status ready">{diagnoses.length} página{diagnoses.length === 1 ? "" : "s"}</span> : order.diagnosisPending ? <span className="status amber">Pendiente</span> : <span className="status neutral">Sin archivo</span>}</header><div className="card-body"><section className="diagnosis-note"><span>Descripción registrada</span><p>{order.reception?.diagnosis || "No se registró una descripción de diagnóstico."}</p></section><div className="diagnosis-tags"><span>{order.reception?.diagnosisLegibility || "PENDIENTE"}</span><span>{(order.reception?.diagnosisReviewState || "PENDIENTE_REVISION").replaceAll("_", " ")}</span></div>{diagnosis && <><div className="diagnosis-page-nav"><button type="button" onClick={() => setDiagnosisPage((page) => Math.max(0, page - 1))} disabled={diagnosisPage === 0} aria-label="Página anterior">←</button><strong>Página {Math.min(diagnosisPage + 1, diagnoses.length)} de {diagnoses.length}</strong><button type="button" onClick={() => setDiagnosisPage((page) => Math.min(diagnoses.length - 1, page + 1))} disabled={diagnosisPage >= diagnoses.length - 1} aria-label="Página siguiente">→</button></div><a className="diagnosis-preview" href={`/api/v1/attachments/${diagnosis.id}/content`} onClick={(event) => { event.preventDefault(); void abrirAdjunto(diagnosis.id).catch((error) => setDiagnosisMessage(error instanceof Error ? error.message : "No fue posible abrir el diagnóstico.")); }} target="_blank" rel="noreferrer" aria-label="Abrir evaluación a tamaño completo"><img src={`/api/v1/attachments/${diagnosis.id}/content`} alt={diagnosis.originalName} /><i>Ver a tamaño completo</i></a><div className="diagnosis-thumbnails">{diagnoses.map((page, index) => <button type="button" className={index === diagnosisPage ? "active" : ""} key={page.id} onClick={() => setDiagnosisPage(index)} aria-label={`Ver página ${index + 1}`}><img src={`/api/v1/attachments/${page.id}/content`} alt="" /></button>)}</div><div className="diagnosis-file"><span>{diagnosis.originalName}</span><a className="btn" href={`/api/v1/attachments/${diagnosis.id}/content`} download={diagnosis.originalName}>Descargar imagen</a></div></>}<form className="diagnosis-late-upload" onSubmit={uploadDiagnosis}><p className="hint">{diagnosis ? "Agregar más páginas a la evaluación." : order.diagnosisPending ? "El recordatorio se cerrará al cargar el archivo." : "Puede adjuntar la evaluación después de crear la orden."}</p><input name="file" type="file" accept="image/jpeg,image/png,image/webp" multiple /><button type="submit" className="btn primary">{diagnosis ? "Agregar páginas" : "Cargar evaluación"}</button></form>{diagnosisMessage && <p className="hint">{diagnosisMessage}</p>}</div></aside>
  </div>;
}

