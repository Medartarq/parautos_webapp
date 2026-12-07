import {
  useEffect,
  useRef,
  useState,
  type PointerEvent,
} from "react";
import {
  createOrderSchema,
  isRecognizedPlate,
  normalizePlate,
  receptionStepOneSchema,
} from "@parautos/shared";
import "./nueva-orden-completa.css";
import "./sugerencia-tipo-carroceria";
import "./paridad-lista-verificacion";
import { PasoDatos } from "./paso-datos-orden";
import { PasoDanos } from "./paso-danos-orden";
import { PasoListaVerificacion, PasoConsideraciones, BANDERAS_CONSIDERACIONES_RECEPCION } from "./pasos-lista-verificacion-orden";
import { PasoEvidencias } from "./paso-evidencias-orden";
import { PasoResumen } from "./paso-resumen-orden";
import { limpiarBorradorRecepcionLocal, limpiarMediosRecepcionLocales, borradorRecepcionLocal, mediosRecepcionLocales } from "./almacenamiento-borrador-recepcion";
import { iniciarCamara } from "./flujo-camara";
import { solicitarApi } from "./cliente-api";

type Catalog = {
  bodyTypes: Array<{ id: number; code: DamageBody; name: string }>;
  checklist: Array<{ id: number; category: string; name: string }>;
};
type Point = { u: number; v: number };
const clampCoordinate = (value: number) => Math.min(1, Math.max(0, value));
type Evidence = { file: File; preview: string };
type DamageBody = "V1" | "V2" | "V3" | "V4";
type Damage = {
  body: DamageBody;
  view: "01" | "02" | "03" | "04" | "05";
  path: Point[];
};
type ReceptionDraftPayload = {
  d: Record<string, string>;
  answers: Record<number, "SI" | "NO">;
  notes: Record<number, string>;
  flagsSelected: string[];
  damages: Damage[];
  view: Damage["view"];
  diagnosisLegibility: "PENDIENTE" | "LEGIBLE" | "ILEGIBLE";
  diagnosisReviewState: "PENDIENTE_REVISION" | "REVISADA";
  signature: string;
  reviewed: boolean;
  checklistPending: boolean;
  checklistPendingConsent: boolean;
  accepted: boolean;
};
type StoredReceptionDraft = { revision?: number; currentStep: number; payload: ReceptionDraftPayload };
type ClientLookup = { documentType: "DNI" | "RUC" | "CE"; documentNumber: string; fullName: string; phone?: string; email?: string };
type VehicleLookup = { plate: string; brand: string; model: string; color: string; colorType: "CATALOGO" | "PERSONALIZADO"; year?: number; vin?: string; bodyTypeId?: number };
const steps = [
  "Datos",
  "Checklist",
  "Consideraciones",
  "Daños",
  "Evidencias",
  "Resumen",
];
const initialReceptionData = () => ({
  documentType: "DNI",
  modality: "PARTICULAR",
  colorType: "CATALOGO",
  fuel: "",
});
function isValidDocument(type: string, value: string): boolean {
  return type === "DNI"
    ? /^\d{8}$/.test(value)
    : type === "RUC"
      ? /^\d{11}$/.test(value)
      : /^[A-Z0-9]{9,12}$/.test(value);
}
function readImagePreview(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function NuevaOrden({ onCreated, draftScope, demoMode }: { onCreated: () => void; advisorName: string; draftScope: string; demoMode: boolean }) {
  const [catalog, setCatalog] = useState<Catalog>();
  const [step, setStep] = useState(0);
  const [revisarDatos, setRevisarDatos] = useState(false);
  const [d, setD] = useState<Record<string, string>>(initialReceptionData);
  const [answers, setAnswers] = useState<Record<number, "SI" | "NO">>({});
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [openChecklistCategory, setOpenChecklistCategory] = useState<string>();
  const [openChecklistNotes, setOpenChecklistNotes] = useState<Record<number, boolean>>({});
  const [checklistUndo, setChecklistUndo] = useState<{ category: string; answers: Record<number, "SI" | "NO" | undefined>; notes: Record<number, string | undefined> }>();
  const [flagsSelected, setFlagsSelected] = useState<string[]>([]);
  const [damages, setDamages] = useState<Damage[]>([]);
  const [, setUndoneDamages] = useState<Damage[]>([]);
  const [view, setView] = useState<Damage["view"]>("01");
  const [damageExpanded, setDamageExpanded] = useState(false);
  const [files, setFiles] = useState<Evidence[]>([]);
  const [diagnosisFile, setDiagnosisFile] = useState<File>();
  const [diagnosisPreview, setDiagnosisPreview] = useState("");
  const [diagnosisLegibility, setDiagnosisLegibility] = useState<
    "PENDIENTE" | "LEGIBLE" | "ILEGIBLE"
  >("PENDIENTE");
  const [diagnosisReviewState, setDiagnosisReviewState] = useState<
    "PENDIENTE_REVISION" | "REVISADA"
  >("PENDIENTE_REVISION");
  const [signature, setSignature] = useState("");
  const [reviewed, setReviewed] = useState(false);
  const [checklistPending, setChecklistPending] = useState(false);
  const [checklistPendingConsent, setChecklistPendingConsent] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [message, setMessage] = useState<string>();
  const [saving, setSaving] = useState(false);
  const [createdOrder, setCreatedOrder] = useState<{ id: number; orderNumber: string }>();
  const [uploadedEvidence, setUploadedEvidence] = useState<number[]>([]);
  const [diagnosisUploaded, setDiagnosisUploaded] = useState(false);
  const [draftRevision, setDraftRevision] = useState<number>();
  const [draftReady, setDraftReady] = useState(false);
  const [syncState, setSyncState] = useState<"loading" | "saved" | "saving" | "offline" | "conflict">("loading");
  const [syncRetry, setSyncRetry] = useState(0);
  const [cameraTarget, setCameraTarget] = useState<"evidence" | "diagnosis">();
  const [consultandoDocumento, setConsultandoDocumento] = useState(false);
  const [consultandoPlaca, setConsultandoPlaca] = useState(false);
  const [errorConsultaDocumento, setErrorConsultaDocumento] = useState<{ valor: string; mensaje: string }>();
  const [errorConsultaPlaca, setErrorConsultaPlaca] = useState<{ valor: string; mensaje: string }>();
  const damageCanvas = useRef<HTMLCanvasElement>(null);
  const signatureCanvas = useRef<HTMLCanvasElement>(null);
  const evidenceDeviceInput = useRef<HTMLInputElement>(null);
  const diagnosisDeviceInput = useRef<HTMLInputElement>(null);
  const stroke = useRef<Point[]>([]);
  const skipInitialDraftSave = useRef(true);
  const draftRevisionRef = useRef<number | undefined>(undefined);
  useEffect(() => {
    solicitarApi<Catalog>("/orders/reception-catalog")
      .then(setCatalog)
      .catch((error: Error) => setMessage(error.message));
  }, []);
  useEffect(() => {
    const retry = () => setSyncRetry((current) => current + 1);
    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  }, []);
  useEffect(() => { draftRevisionRef.current = draftRevision; }, [draftRevision]);
  useEffect(() => {
    if (!draftReady) return;
    const checkRemoteDraft = () => {
      if (!navigator.onLine) return;
      solicitarApi<{ draft?: StoredReceptionDraft }>("/orders/reception-draft").then(({ draft }) => {
        if (draft && draftRevisionRef.current !== undefined && draft.revision !== draftRevisionRef.current) setSyncState("conflict");
      }).catch(() => undefined);
    };
    const interval = window.setInterval(checkRemoteDraft, 30000);
    window.addEventListener("focus", checkRemoteDraft);
    return () => { window.clearInterval(interval); window.removeEventListener("focus", checkRemoteDraft); };
  }, [draftReady]);
  useEffect(() => {
    const loadDemo = () => {
      if (!catalog) return;
      const body =
        catalog.bodyTypes.find((item) => item.name === "Camioneta pickup") ||
        catalog.bodyTypes[0];
      const demoAnswers: Record<number, "SI" | "NO"> = {};
      catalog.checklist.forEach((item, index) => {
        demoAnswers[item.id] = index % 7 === 0 ? "NO" : "SI";
      });
      setD({
        document: "70894561",
        client: "María Fernanda Torres",
        phone: "987654321",
        email: "maria.torres@demo.pe",
        plate: "ABC-123",
        modality: "MAPFRE",
        claim: "SIN-2026-00421",
        claimPending: "false",
        brand: "TOYOTA",
        model: "HILUX",
        color: "Blanco",
        colorType: "CATALOGO",
        body: String(body.id),
        year: "2024",
        vin: "8AJHA8CD0R1234567",
        mileage: "24580",
        fuel: "75",
      });
      setAnswers(demoAnswers);
      setNotes({
        [catalog.checklist[0].id]:
          "Registro de demostración para revisión del flujo.",
      });
      setFlagsSelected([BANDERAS_CONSIDERACIONES_RECEPCION[0], BANDERAS_CONSIDERACIONES_RECEPCION[1]]);
      setDamages([]);
      setFiles([]);
      setDiagnosisFile(undefined);
      setDiagnosisPreview("");
      setDiagnosisLegibility("PENDIENTE");
      setDiagnosisReviewState("PENDIENTE_REVISION");
      setSignature(
        "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScL5wQAAAABJRU5ErkJggg==",
      );
      setReviewed(true);
      setChecklistPending(false);
      setChecklistPendingConsent(false);
      setAccepted(true);
      setMessage(
        "Datos de demostración cargados. Revisa los seis pasos antes de crear la orden.",
      );
      setStep(0);
    };
    window.addEventListener("parautos:fill-demo", loadDemo);
    return () => window.removeEventListener("parautos:fill-demo", loadDemo);
  }, [catalog]);
  const receptionPayload: ReceptionDraftPayload = { d, answers, notes, flagsSelected, damages, view, diagnosisLegibility, diagnosisReviewState, signature, reviewed, checklistPending, checklistPendingConsent, accepted };
  const serializedReceptionDraft = JSON.stringify({ currentStep: step, payload: receptionPayload });
  useEffect(() => {
    let active = true;
    const restore = async () => {
      const [local, localMedia] = await Promise.all([borradorRecepcionLocal(true, undefined, draftScope), mediosRecepcionLocales(true, undefined, draftScope)]);
      try {
        const result = await solicitarApi<{ draft?: StoredReceptionDraft }>("/orders/reception-draft");
        const draft = result.draft;
        if (active && draft) {
          setD(draft.payload.d || {}); setAnswers(draft.payload.answers || {}); setNotes(draft.payload.notes || {});
          setFlagsSelected(draft.payload.flagsSelected || []); setDamages(draft.payload.damages || []); setView(draft.payload.view || "01");
          setDiagnosisLegibility(draft.payload.diagnosisLegibility || "PENDIENTE"); setDiagnosisReviewState(draft.payload.diagnosisReviewState || "PENDIENTE_REVISION");
          setSignature(draft.payload.signature || ""); setReviewed(Boolean(draft.payload.reviewed)); setChecklistPending(Boolean(draft.payload.checklistPending)); setChecklistPendingConsent(Boolean(draft.payload.checklistPendingConsent)); setAccepted(Boolean(draft.payload.accepted));
          setStep(Math.min(draft.currentStep || 0, steps.length - 1)); setDraftRevision(draft.revision); setSyncState("saved");
          void borradorRecepcionLocal(false, draft, draftScope);
        } else if (active) setSyncState("saved");
      } catch {
        if (active && local) {
          setD(local.payload.d || {}); setAnswers(local.payload.answers || {}); setNotes(local.payload.notes || {});
          setFlagsSelected(local.payload.flagsSelected || []); setDamages(local.payload.damages || []); setView(local.payload.view || "01");
          setDiagnosisLegibility(local.payload.diagnosisLegibility || "PENDIENTE"); setDiagnosisReviewState(local.payload.diagnosisReviewState || "PENDIENTE_REVISION");
          setSignature(local.payload.signature || ""); setReviewed(Boolean(local.payload.reviewed)); setChecklistPending(Boolean(local.payload.checklistPending)); setChecklistPendingConsent(Boolean(local.payload.checklistPendingConsent)); setAccepted(Boolean(local.payload.accepted));
          setStep(Math.min(local.currentStep || 0, steps.length - 1)); setDraftRevision(local.revision); setSyncState("offline");
        } else if (active) setSyncState("offline");
      } finally {
        if (active && localMedia) {
          const restoredEvidence = await Promise.all((localMedia.files || []).map(async (file) => ({ file, preview: await readImagePreview(file) })));
          if (active) {
            setFiles(restoredEvidence);
            if (localMedia.diagnosisFile) {
              setDiagnosisFile(localMedia.diagnosisFile);
              setDiagnosisPreview(await readImagePreview(localMedia.diagnosisFile));
            }
          }
        }
        if (active) setDraftReady(true);
      }
    };
    void restore();
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (!draftReady) return;
    const snapshot = JSON.parse(serializedReceptionDraft) as Omit<StoredReceptionDraft, "revision">;
    if (skipInitialDraftSave.current) { skipInitialDraftSave.current = false; return; }
    void borradorRecepcionLocal(false, { ...snapshot, revision: draftRevision }, draftScope);
    if (!navigator.onLine) { setSyncState("offline"); return; }
    const timer = window.setTimeout(() => {
      setSyncState("saving");
      solicitarApi<{ draft: StoredReceptionDraft }>("/orders/reception-draft", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...snapshot, revision: draftRevision }) })
        .then(({ draft }) => { setDraftRevision(draft.revision); setSyncState("saved"); void borradorRecepcionLocal(false, draft, draftScope); })
        .catch((error: Error & { status?: number }) => setSyncState(error.status === 409 ? "conflict" : "offline"));
    }, 900);
    return () => window.clearTimeout(timer);
  }, [serializedReceptionDraft, draftReady, syncRetry]);
  useEffect(() => {
    if (!draftReady) return;
    void mediosRecepcionLocales(false, { files: files.map((evidence) => evidence.file), diagnosisFile }, draftScope);
  }, [files, diagnosisFile, draftReady]);
  const selectedDamageBody =
    catalog?.bodyTypes.find((item) => item.id === Number(d.body))?.code || "V3";
  useEffect(() => {
    if (step !== 3 || !damageCanvas.current) return;
    const canvas = damageCanvas.current;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.strokeStyle = "#2563eb";
    context.lineWidth = 4;
    context.lineCap = "round";
    damages
      .filter(
        (damage) => damage.body === selectedDamageBody && damage.view === view,
      )
      .forEach((damage) => {
        context.beginPath();
        damage.path.forEach((point, index) =>
          index
            ? context.lineTo(point.u * canvas.width, point.v * canvas.height)
            : context.moveTo(point.u * canvas.width, point.v * canvas.height),
        );
        context.stroke();
      });
  }, [damages, selectedDamageBody, step, view]);
  useEffect(() => {
    if (step !== 5 || !signature || !signatureCanvas.current) return;
    const canvas = signatureCanvas.current;
    const context = canvas.getContext("2d");
    if (!context) return;
    const image = new Image();
    image.onload = () => {
      context.clearRect(0, 0, canvas.width, canvas.height);
      // The development fixture is a 1px PNG used only to satisfy signature validation.
      if (image.naturalWidth <= 1 && image.naturalHeight <= 1) return;
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
    };
    image.src = signature;
  }, [signature, step]);
  const set = (key: string, value: string) =>
    setD((current) => ({
      ...current,
      [key]:
        key === "client"
          ? value
              .toLocaleLowerCase("es-PE")
              .replace(/(^|\s)\S/g, (letter) =>
                letter.toLocaleUpperCase("es-PE"),
              )
          : value,
    }));
  const updateNumeric = (key: string, value: string, length: number) =>
    set(key, value.replace(/\D/g, "").slice(0, length));
  const updateUpper = (key: string, value: string, length: number) =>
    set(
      key,
      value
        .replace(/[^A-Za-z0-9]/g, "")
        .toUpperCase()
        .slice(0, length),
    );
  const applyClientLookup = (client: ClientLookup) => setD((current) => ({
    ...current,
    document: client.documentNumber,
    client: client.fullName,
    phone: client.phone || current.phone,
    email: client.email || current.email,
  }));
  const applyVehicleLookup = (vehicle: VehicleLookup) => setD((current) => ({
    ...current,
    plate: vehicle.plate,
    brand: vehicle.brand,
    model: vehicle.model,
    color: vehicle.color,
    colorType: vehicle.colorType,
    year: vehicle.year ? String(vehicle.year) : current.year,
    vin: vehicle.vin || current.vin,
    body: vehicle.bodyTypeId ? String(vehicle.bodyTypeId) : current.body,
  }));
  const lookupLocalClient = async (document: string) => {
    const documentType = d.documentType || "DNI";
    if (!isValidDocument(documentType, document)) return;
    try {
      const { client } = await solicitarApi<{ client: ClientLookup | null }>(`/lookups/local/client/${document}?type=${documentType}`);
      if (client) {
        applyClientLookup(client);
        setMessage("Datos del cliente recuperados de los registros de PARAUTOS.");
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No fue posible consultar los datos locales del cliente.");
    }
  };
  const lookupLocalVehicle = async (plate: string) => {
    const normalizedPlate = normalizePlate(plate);
    if (normalizedPlate.replace(/[^A-Z0-9]/g, "").length < 5) return;
    try {
      const { vehicle } = await solicitarApi<{ vehicle: VehicleLookup | null }>(`/lookups/local/vehicle/${encodeURIComponent(normalizedPlate)}`);
      if (vehicle) {
        applyVehicleLookup(vehicle);
        setMessage("Datos del vehículo recuperados de los registros de PARAUTOS.");
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No fue posible consultar los datos locales del vehículo.");
    }
  };
  const lookupFactilizaClient = async () => {
    if (consultandoDocumento) return;
    const document = d.document || "";
    if (!isValidDocument(d.documentType || "DNI", document)) {
      setMessage("Ingrese un documento válido antes de consultar.");
      return;
    }
    if (d.documentType === "CE") {
      setMessage("La consulta automática del CE no está disponible en Factiliza; puede continuar registrándolo y se buscará en los registros locales.");
      return;
    }
    setConsultandoDocumento(true);
    setErrorConsultaDocumento(undefined);
    setMessage(undefined);
    try {
      const { client } = await solicitarApi<{ client: ClientLookup }>(`/lookups/factiliza/client/${document}`);
      applyClientLookup(client);
      setMessage("Datos del cliente obtenidos mediante Factiliza. Verifique y corrija los campos si es necesario.");
    } catch (error) {
      setErrorConsultaDocumento({ valor: document, mensaje: error instanceof Error ? error.message : "No fue posible consultar los datos del cliente." });
    } finally {
      setConsultandoDocumento(false);
    }
  };
  const lookupFactilizaVehicle = async () => {
    if (consultandoPlaca) return;
    const plate = normalizePlate(d.plate || "");
    if (plate.replace(/[^A-Z0-9]/g, "").length < 5) {
      setMessage("Ingrese una placa válida antes de consultar.");
      return;
    }
    setConsultandoPlaca(true);
    setErrorConsultaPlaca(undefined);
    setMessage(undefined);
    try {
      const { vehicle } = await solicitarApi<{ vehicle: VehicleLookup }>(`/lookups/factiliza/vehicle/${encodeURIComponent(plate)}`);
      applyVehicleLookup(vehicle);
      setMessage("Datos del vehículo obtenidos mediante Factiliza. Verifique y corrija los campos si es necesario.");
    } catch (error) {
      setErrorConsultaPlaca({ valor: plate, mensaje: error instanceof Error ? error.message : "No fue posible consultar los datos del vehículo." });
    } finally {
      setConsultandoPlaca(false);
    }
  };
  const addEvidence = async (selected: File[]) => {
    const available = 15 - files.length;
    const accepted = selected
      .filter(
        (file) =>
          ["image/jpeg", "image/png", "image/webp"].includes(file.type) &&
          file.size <= 5 * 1024 * 1024,
      )
      .slice(0, available);
    if (accepted.length !== selected.length)
      setMessage(
        "Solo se admiten JPG, PNG o WebP de hasta 5 MB, con un máximo de 15 evidencias.",
      );
    const evidence = await Promise.all(accepted.map(async (file) => ({ file, preview: await readImagePreview(file) })));
    setFiles((current) => [...current, ...evidence].slice(0, 15));
  };
  const selectDiagnosis = async (file?: File) => {
    if (!file) return;
    if (
      !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      file.size > 5 * 1024 * 1024
    ) {
      setMessage("La evaluación debe ser JPG, PNG o WebP de hasta 5 MB.");
      return;
    }
    try {
      const preview = await readImagePreview(file);
      setDiagnosisFile(file);
      setDiagnosisPreview(preview);
    } catch {
      setMessage("No fue posible preparar la fotografía de evaluación.");
    }
  };
  const openCamera = (target: "evidence" | "diagnosis") => {
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setMessage("La cámara integrada requiere HTTPS. En esta prueba local use “Elegir del dispositivo”; en Hostinger funcionará con HTTPS.");
      return;
    }
    setCameraTarget(target);
  };
  const formStep = () =>
    receptionStepOneSchema.safeParse({
      documentType: d.documentType || "DNI",
      documentNumber: d.document || "",
      fullName: d.client || "",
      phone: d.phone,
      email: d.email,
      plate: d.plate || "",
      modality: d.modality,
      claimNumber: d.claim,
      claimPendingReminder: d.claimPending === "true",
      brand: d.brand || "",
      model: d.model || "",
      color: d.color || "",
      colorType: d.colorType,
      year: d.year || undefined,
      vin: d.vin,
      mileage: d.mileage || undefined,
      bodyTypeId: d.body || "",
    });
  const validacionDatos = step === 0 && revisarDatos ? formStep() : undefined;
  const erroresDatos: Record<string, string> = {};
  if (validacionDatos && !validacionDatos.success) {
    for (const issue of validacionDatos.error.issues) {
      const campo = issue.path[0];
      if (typeof campo === "string") erroresDatos[campo] ??= issue.message;
    }
    if (d.modality && d.modality !== "PARTICULAR" && d.claimPending !== "true" && !d.claim?.trim()) {
      erroresDatos.claimNumber = "Ingresa el número de siniestro o márcalo como pendiente.";
    }
  }
  const next = () => {
    if (step === 0) {
      const result = formStep();
      if (!result.success) {
        setRevisarDatos(true);
        setMessage("Revisa los campos marcados antes de continuar.");
        return;
      }
      const normalizedPlate = normalizePlate(d.plate || "");
      if (
        normalizedPlate.length >= 5 &&
        !isRecognizedPlate(d.plate || "") &&
        !confirm(
          `El formato de placa "${normalizedPlate}" no coincide con los estándares habituales.\n\nEjemplos válidos: ABC-123, NG-1234, E ABC-789, CD-0123.\n\n¿Está seguro de que es correcta?`,
        )
      )
        return;
      setRevisarDatos(false);
      setD((current) => ({
        ...current,
        plate: result.data.plate,
        document: result.data.documentNumber,
        client: result.data.fullName,
        phone: result.data.phone || "",
        email: result.data.email || "",
        claim: result.data.claimNumber || "",
        brand: result.data.brand,
        model: result.data.model,
        color: result.data.color,
        vin: result.data.vin || "",
        year: result.data.year ? String(result.data.year) : "",
        mileage: String(result.data.mileage ?? ""),
        body: String(result.data.bodyTypeId),
      }));
    }
    if (
      step === 1 &&
      catalog &&
       !checklistPending && Object.keys(answers).length !== catalog.checklist.length
    ) {
      setMessage("Responda los 44 ítems del checklist.");
      return;
    }
    setMessage(undefined);
    setStep((current) => Math.min(5, current + 1));
  };
  const point = (event: PointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      u: clampCoordinate((event.clientX - rect.left) / rect.width),
      v: clampCoordinate((event.clientY - rect.top) / rect.height),
    };
  };
  const paint = (event: PointerEvent<HTMLCanvasElement>, color: string) => {
    if (
      !event.currentTarget.hasPointerCapture(event.pointerId) ||
      (event.pointerType === "mouse" && event.buttons !== 1)
    )
      return;
    const previous = stroke.current.at(-1);
    const current = point(event);
    stroke.current.push(current);
    if (!previous) return;
    const ctx = event.currentTarget.getContext("2d")!;
    ctx.strokeStyle = color;
    ctx.lineWidth = color === "#2563eb" ? 4 : 2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(
      previous.u * event.currentTarget.width,
      previous.v * event.currentTarget.height,
    );
    ctx.lineTo(
      current.u * event.currentTarget.width,
      current.v * event.currentTarget.height,
    );
    ctx.stroke();
  };
  const finishDamage = () => {
    const path = stroke.current.map((point) => ({ ...point }));
    if (path.length > 1)
      setDamages((current) => [
        ...current,
        { body: selectedDamageBody, view, path },
      ]);
    setUndoneDamages([]);
    stroke.current = [];
  };
  const finishSignature = () => {
    if (signatureCanvas.current)
      setSignature(signatureCanvas.current.toDataURL("image/png"));
    stroke.current = [];
  };
  async function upload(orderId: number, file: File, category: string) {
    const form = new FormData();
    form.set("category", category);
    form.set("file", file);
    await solicitarApi(`/attachments/orders/${orderId}`, { method: "POST", body: form });
  }
  async function uploadPendingFiles(order: { id: number; orderNumber: string }) {
    for (const [index, evidence] of files.entries()) {
      if (uploadedEvidence.includes(index)) continue;
      await upload(order.id, evidence.file, "RECEPCION");
      setUploadedEvidence((current) => [...current, index]);
    }
    if (diagnosisFile && !diagnosisUploaded) {
      await upload(order.id, diagnosisFile, "EVALUACION_MANUSCRITA");
      setDiagnosisUploaded(true);
    }
  }
  async function submit() {
    if (!catalog || (!reviewed && !checklistPending) || (checklistPending && !checklistPendingConsent) || !accepted || !signature) {
      setMessage(
        "Confirme la revisión, aceptación y firma antes de crear la orden.",
      );
      return;
    }
    const stepOne = formStep();
    if (!createdOrder && !stepOne.success) {
      setRevisarDatos(true);
      setStep(0);
      setMessage(stepOne.error.issues[0]?.message);
      return;
    }
    if (!createdOrder && !checklistPending && catalog.checklist.some((item) => !answers[item.id])) {
      setStep(1);
      setMessage("Responda todos los ítems del checklist antes de crear la orden.");
      return;
    }
    setSaving(true);
    let order = createdOrder;
    try {
      if (!order && stepOne.success) {
        const data = stepOne.data;
        const submission = createOrderSchema.safeParse({
          client: {
            documentType: data.documentType,
            documentNumber: data.documentNumber,
            fullName: data.fullName,
            phone: data.phone,
            email: data.email,
          },
          vehicle: {
            plate: data.plate,
            brand: data.brand,
            model: data.model,
            year: data.year,
            vin: data.vin,
            color: data.color,
            colorType: data.colorType,
            bodyTypeId: data.bodyTypeId,
          },
          modality: data.modality,
          claimNumber: data.claimNumber,
          claimPendingReminder: data.claimPendingReminder,
          diagnosisPendingReminder: d.diagnosisPending === "true",
          mileage: data.mileage,
          fuelLevel: d.fuel ? Number(d.fuel) : undefined,
          considerations: [...new Set([
            ...flagsSelected.filter((flag) => BANDERAS_CONSIDERACIONES_RECEPCION.includes(flag)),
            ...(d.additionalConsideration?.trim() ? [d.additionalConsideration.trim()] : []),
          ])],
          damages: damages.map((damage) => ({
            ...damage,
            path: damage.path.map(({ u, v }) => ({ u: clampCoordinate(u), v: clampCoordinate(v) })),
          })),
          diagnosisLegibility,
          diagnosisReviewState,
          checklistReviewed: reviewed,
          checklistPending,
          checklistPendingConsent,
          signature,
          acceptedTerms: accepted,
           checklist: catalog.checklist.filter((item) => answers[item.id]).map((item) => ({
            itemId: item.id,
            answer: answers[item.id],
            observation: notes[item.id] || undefined,
          })),
        });
        if (!submission.success) {
          const [section, field] = submission.error.issues[0].path;
          if (section === "checklist") {
            const item = typeof field === "number" ? catalog.checklist[field] : undefined;
            if (item) setOpenChecklistCategory(item.category);
            setStep(1);
            setMessage(item
              ? `Revise «${item.name}». La observación admite hasta 300 caracteres.`
              : "Revise las respuestas y observaciones del checklist.");
          } else if (section === "considerations") {
            setStep(2);
            setMessage("La consideración adicional admite hasta 300 caracteres.");
          } else if (section === "damages") {
            setStep(3);
            setMessage("Revise las marcas del croquis. Puede registrar hasta 100 trazos.");
          } else if (section === "client" || section === "vehicle" || section === "fuelLevel") {
            setStep(0);
            setMessage(section === "client" && field === "email"
              ? "Ingrese un correo electrónico válido."
              : section === "client" && field === "fullName"
                ? "El nombre del cliente debe tener al menos 3 caracteres."
                : "Revise los datos del cliente y del vehículo.");
          } else {
            setMessage(section === "signature"
              ? "Vuelva a registrar la firma de conformidad."
              : "Revise la evaluación y las confirmaciones de la orden.");
          }
          return;
        }
        const result = await solicitarApi<{ order: { id: number; orderNumber: string } }>("/orders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(submission.data),
        });
        order = result.order;
        setCreatedOrder(order);
      }
      if (!order) return;
      await uploadPendingFiles(order);
      await solicitarApi("/orders/reception-draft", { method: "DELETE" }).catch(() => undefined);
      await limpiarBorradorRecepcionLocal(draftScope);
      await limpiarMediosRecepcionLocales(draftScope);
      setMessage(`Orden ${order.orderNumber} creada correctamente.`);
      setTimeout(onCreated, 800);
    } catch (error) {
      setMessage(
        order
          ? `La orden ${order.orderNumber} ya fue creada, pero faltan archivos por cargar. Use “Reintentar cargas”.`
          : error instanceof Error
            ? error.message
            : "No fue posible crear la orden.",
      );
    } finally {
      setSaving(false);
    }
  }
  if (!catalog)
    return <div className="empty">{message || "Cargando recepción..."}</div>;
  const categories = [
    ...new Set(catalog.checklist.map((item) => item.category)),
  ];
  const markCategoryConforming = (category: string) => {
    const items = catalog.checklist.filter((item) => item.category === category);
    if (!window.confirm(`Se marcarán ${items.length} ítems de “${category}” como conformes y se eliminarán sus observaciones. ¿Desea continuar?`)) return;
    const previousAnswers = Object.fromEntries(items.map((item) => [item.id, answers[item.id]])) as Record<number, "SI" | "NO" | undefined>;
    const previousNotes = Object.fromEntries(items.map((item) => [item.id, notes[item.id]])) as Record<number, string | undefined>;
    setChecklistUndo({ category, answers: previousAnswers, notes: previousNotes });
    setAnswers((current) => ({ ...current, ...Object.fromEntries(items.map((item) => [item.id, "SI" as const])) }));
    setNotes((current) => { const next = { ...current }; items.forEach((item) => delete next[item.id]); return next; });
    setOpenChecklistNotes((current) => { const next = { ...current }; items.forEach((item) => delete next[item.id]); return next; });
    setMessage(`${items.length} ítems de ${category} se marcaron como conformes.`);
  };
  const undoChecklistCategory = () => {
    if (!checklistUndo) return;
    setAnswers((current) => { const next = { ...current }; Object.entries(checklistUndo.answers).forEach(([id, value]) => value ? next[Number(id)] = value : delete next[Number(id)]); return next; });
    setNotes((current) => { const next = { ...current }; Object.entries(checklistUndo.notes).forEach(([id, value]) => value ? next[Number(id)] = value : delete next[Number(id)]); return next; });
    setMessage(`Se restauraron las respuestas de ${checklistUndo.category}.`); setChecklistUndo(undefined);
  };
  const clearCurrentStep = () => {
    if (createdOrder || saving) return;
    if (!window.confirm(`Se borrarán los datos ingresados en el paso «${steps[step]}». ¿Desea continuar?`)) return;

    if (step === 0) {
      setRevisarDatos(false);
      setD(initialReceptionData());
    } else if (step === 1) {
      setAnswers({});
      setNotes({});
      setOpenChecklistNotes({});
      setOpenChecklistCategory(undefined);
      setChecklistUndo(undefined);
    } else if (step === 2) {
      setFlagsSelected([]);
      setD((current) => {
        const next = { ...current };
        delete next.additionalConsideration;
        return next;
      });
    } else if (step === 3) {
      setDamages([]);
      setUndoneDamages([]);
      setView("01");
      setDamageExpanded(false);
    } else if (step === 4) {
      files.forEach((evidence) => URL.revokeObjectURL(evidence.preview));
      setFiles([]);
      setDiagnosisFile(undefined);
      setDiagnosisPreview("");
      setDiagnosisLegibility("PENDIENTE");
      setDiagnosisReviewState("PENDIENTE_REVISION");
      setD((current) => {
        const next = { ...current };
        delete next.diagnosisPending;
        return next;
      });
    } else if (step === 5) {
      signatureCanvas.current?.getContext("2d")?.clearRect(0, 0, signatureCanvas.current.width, signatureCanvas.current.height);
      setSignature("");
      setReviewed(false);
      setAccepted(false);
    }
    setMessage(`Se limpiaron los campos del paso «${steps[step]}».`);
  };
  const resetReception = () => {
    if (createdOrder || saving) return;
    if (!window.confirm("Se borrarán todos los datos, evidencias y la firma de esta recepción. Volverá al primer paso. ¿Desea continuar?")) return;

    files.forEach((evidence) => URL.revokeObjectURL(evidence.preview));
    signatureCanvas.current?.getContext("2d")?.clearRect(0, 0, signatureCanvas.current.width, signatureCanvas.current.height);
    stroke.current = [];
    setCameraTarget(undefined);
    setRevisarDatos(false);
    setStep(0);
    setD(initialReceptionData());
    setAnswers({});
    setNotes({});
    setOpenChecklistCategory(undefined);
    setOpenChecklistNotes({});
    setChecklistUndo(undefined);
    setFlagsSelected([]);
    setDamages([]);
    setUndoneDamages([]);
    setView("01");
    setDamageExpanded(false);
    setFiles([]);
    setDiagnosisFile(undefined);
    setDiagnosisPreview("");
    setDiagnosisLegibility("PENDIENTE");
    setDiagnosisReviewState("PENDIENTE_REVISION");
    setSignature("");
    setReviewed(false);
    setAccepted(false);
    setUploadedEvidence([]);
    setDiagnosisUploaded(false);
    setDraftRevision(undefined);
    setSyncState(navigator.onLine ? "saved" : "offline");
    setMessage("Recepción reiniciada. Puede comenzar nuevamente desde el primer paso.");
    void solicitarApi("/orders/reception-draft", { method: "DELETE" }).catch(() => undefined);
    void limpiarBorradorRecepcionLocal(draftScope);
    void limpiarMediosRecepcionLocales(draftScope);
  };
  return (
    <section className="wizard full-wizard">
      <p className="orientation-guidance" role="status">
        Para registrar una orden recomendamos usar el teléfono en vertical. Puedes continuar si lo necesitas.
      </p>
      <div className="wizard-top">
        <div>
          <strong>{steps[step]}</strong>
          <small>Paso {step + 1} de 6 · {syncState === "loading" ? "Cargando borrador…" : syncState === "saving" ? "Guardando borrador…" : syncState === "offline" ? "Sin conexión · cambios pendientes" : syncState === "conflict" ? "El borrador cambió en otro dispositivo" : "Borrador sincronizado"}</small>
        </div>
        <div className="steps">
          {steps.map((_, index) => (
            <i
              key={index}
              className={index < step ? "done" : index === step ? "active" : ""}
            />
          ))}
        </div>
      </div>
      {syncState === "conflict" && <div className="reception-sync-conflict"><span>Otro dispositivo guardó cambios antes que este. Recarga para ver la versión actual; los cambios locales permanecen en este dispositivo.</span><button type="button" className="btn small" onClick={() => window.location.reload()}>Recargar versión actual</button></div>}
      <div className="card wizard-card">
        {step === 0 && (
          <PasoDatos
            d={d}
            errores={erroresDatos}
            set={set}
            updateNumeric={updateNumeric}
            updateUpper={updateUpper}
            catalog={catalog}
            consultandoDocumento={consultandoDocumento}
            consultandoPlaca={consultandoPlaca}
            errorConsultaDocumento={errorConsultaDocumento?.valor === d.document ? errorConsultaDocumento?.mensaje : undefined}
            errorConsultaPlaca={errorConsultaPlaca?.valor === normalizePlate(d.plate || "") ? errorConsultaPlaca.mensaje : undefined}
            onLocalClient={lookupLocalClient}
            onLocalVehicle={lookupLocalVehicle}
            onFactilizaClient={() => void (d.documentType === "CE" ? lookupLocalClient(d.document || "") : lookupFactilizaClient())}
            onFactilizaVehicle={() => void lookupFactilizaVehicle()}
          />
        )}
        {step === 1 && <PasoListaVerificacion catalog={catalog} answers={answers} setAnswers={setAnswers} notes={notes} setNotes={setNotes} openChecklistCategory={openChecklistCategory} setOpenChecklistCategory={setOpenChecklistCategory} checklistUndo={checklistUndo} undoChecklistCategory={undoChecklistCategory} categories={categories} markCategoryConforming={markCategoryConforming} openChecklistNotes={openChecklistNotes} setOpenChecklistNotes={setOpenChecklistNotes} checklistPending={checklistPending} setChecklistPending={(value) => { setChecklistPending(value); if (!value) setChecklistPendingConsent(false); }} />}
        {step === 2 && <PasoConsideraciones flagsSelected={flagsSelected} setFlagsSelected={setFlagsSelected} additionalConsideration={d.additionalConsideration || ""} setAdditionalConsideration={(value) => set("additionalConsideration", value)} checklistPending={checklistPending} checklistPendingConsent={checklistPendingConsent} setChecklistPendingConsent={setChecklistPendingConsent} />}
        {step === 3 && (
          <PasoDanos
            body={selectedDamageBody}
            damages={damages}
            expanded={damageExpanded}
            onClear={() => {
              if (confirm("¿Limpiar todos los trazos de esta vista?")) {
                setDamages((current) =>
                  current.filter(
                    (damage) =>
                      damage.body !== selectedDamageBody ||
                      damage.view !== view,
                  ),
                );
                setUndoneDamages([]);
              }
            }}
            onFinish={finishDamage}
            onPaint={paint}
            onRedo={() =>
              setUndoneDamages((current) => {
                const damage = current.at(-1);
                if (
                  damage &&
                  damage.body === selectedDamageBody &&
                  damage.view === view
                )
                  setDamages((items) => [...items, damage]);
                return damage &&
                  damage.body === selectedDamageBody &&
                  damage.view === view
                  ? current.slice(0, -1)
                  : current;
              })
            }
            onStart={(event) => {
              event.currentTarget.setPointerCapture(event.pointerId);
              stroke.current = [point(event)];
            }}
            onUndo={() =>
              setDamages((current) => {
                const index = current
                  .map((damage, index) => ({ damage, index }))
                  .filter(
                    ({ damage }) =>
                      damage.body === selectedDamageBody &&
                      damage.view === view,
                  )
                  .at(-1)?.index;
                if (index === undefined) return current;
                setUndoneDamages((undone) => [...undone, current[index]]);
                return current.filter((_, itemIndex) => itemIndex !== index);
              })
            }
            onView={setView}
            setExpanded={setDamageExpanded}
            view={view}
            canvas={damageCanvas}
          />
        )}
        {step === 4 && <PasoEvidencias files={files} setFiles={setFiles} openCamera={openCamera} evidenceDeviceInput={evidenceDeviceInput} addEvidence={addEvidence} diagnosisFile={diagnosisFile} setDiagnosisFile={setDiagnosisFile} setDiagnosisPreview={setDiagnosisPreview} diagnosisPreview={diagnosisPreview} openDiagnosisCamera={() => openCamera("diagnosis")} diagnosisDeviceInput={diagnosisDeviceInput} selectDiagnosis={selectDiagnosis} diagnosisLegibility={diagnosisLegibility} setDiagnosisLegibility={setDiagnosisLegibility} diagnosisReviewState={diagnosisReviewState} setDiagnosisReviewState={setDiagnosisReviewState} diagnosisPending={d.diagnosisPending === "true"} setDiagnosisPending={(value) => set("diagnosisPending", String(value))} />}
        {step === 5 && <PasoResumen d={d} answers={answers} files={files} damages={damages} signatureCanvas={signatureCanvas} stroke={stroke} point={point} paint={paint} finishSignature={finishSignature} setSignature={setSignature} reviewed={reviewed} setReviewed={setReviewed} checklistPending={checklistPending} accepted={accepted} setAccepted={setAccepted} />}
      </div>
      {message && <p className="wizard-message" role="status">{message}</p>}
      <div className="wizard-actions">
        {demoMode && !createdOrder && (
          <button
            type="button"
            className="btn small demo-fill-button"
            onClick={() => window.dispatchEvent(new Event("parautos:fill-demo"))}
            title="Completa un caso ficticio para una demostración"
          >
            Cargar datos demo
          </button>
        )}
        {!createdOrder && <button type="button" className="btn small reset-reception-button" disabled={saving || !draftReady} onClick={resetReception}>Reiniciar orden</button>}
        {!createdOrder && <button type="button" className="btn small clear-step-button" disabled={saving} onClick={clearCurrentStep}>Limpiar campos</button>}
        {step > 0 && (
          <button
            type="button"
            className="btn"
            onClick={() => setStep(step - 1)}
          >
            ← Anterior
          </button>
        )}
        {step < 5 ? (
          <button type="button" className="btn primary" onClick={next}>
            Continuar →
          </button>
        ) : (
          <button
            type="button"
            className="btn primary"
            disabled={saving}
            onClick={submit}
          >
            {saving ? "Guardando..." : createdOrder ? "Reintentar cargas" : "Confirmar y crear orden"}
          </button>
        )}
      </div>
      {cameraTarget && <CameraCapture target={cameraTarget} onCancel={() => setCameraTarget(undefined)} onCapture={(file) => { if (cameraTarget === "evidence") void addEvidence([file]); else void selectDiagnosis(file); setCameraTarget(undefined); }} />}
    </section>
  );
}

function CameraCapture({ target, onCancel, onCapture }: { target: "evidence" | "diagnosis"; onCancel: () => void; onCapture: (file: File) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [message, setMessage] = useState("Abriendo cámara…");
  useEffect(() => {
    if (!video.current) return;
    return iniciarCamara(video.current, () => setMessage(""), () => setMessage("No fue posible usar la cámara. Revise el permiso del navegador o elija una imagen del dispositivo."));
  }, []);
  const takePhoto = () => {
    const source = video.current;
    if (!source || !source.videoWidth || !source.videoHeight) return;
    const canvas = document.createElement("canvas");
    canvas.width = source.videoWidth; canvas.height = source.videoHeight;
    canvas.getContext("2d")?.drawImage(source, 0, 0);
    canvas.toBlob((blob) => { if (blob) onCapture(new File([blob], `${target}-${new Date().toISOString().replaceAll(":", "-")}.jpg`, { type: "image/jpeg" })); }, "image/jpeg", 0.9);
  };
  return <div className="camera-capture" role="dialog" aria-modal="true" aria-label="Cámara"><div className="camera-capture-card"><header><strong>{target === "evidence" ? "Fotografía de evidencia" : "Fotografía de evaluación"}</strong><button type="button" className="btn small" onClick={onCancel}>Cerrar</button></header>{message && <p className="hint">{message}</p>}<video ref={video} autoPlay playsInline muted hidden={Boolean(message)} />{!message && <button type="button" className="btn primary" onClick={takePhoto}>Capturar fotografía</button>}</div></div>;
}
