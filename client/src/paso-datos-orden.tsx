import { cloneElement, isValidElement, useEffect, useId, useState, type ReactNode } from "react";
import { normalizePlate } from "@parautos/shared";
import { solicitarApi } from "./cliente-api";

type DamageBody = "V1" | "V2" | "V3" | "V4";
type Catalog = {
  bodyTypes: Array<{ id: number; code: DamageBody; name: string }>
};

function PasoDatosTitle({ n, title, text }: { n: string; title: string; text: string }) {
  return (
    <div className="section-title">
      <span>{n}</span>
      <div>
        <h2>{title}</h2>
        <small>{text}</small>
      </div>
    </div>
  );
}

const colors = [
  "Blanco",
  "Negro",
  "Gris",
  "Plata",
  "Rojo",
  "Azul",
  "Verde",
  "Amarillo",
  "Beige",
  "Marrón",
  "Naranja",
];
const brands: Record<string, string[]> = {
  TOYOTA: [
    "COROLLA",
    "HILUX",
    "RAV4",
    "YARIS",
    "FORTUNER",
    "LAND CRUISER",
    "AVANZA",
    "ETIOS",
    "PRIUS",
  ],
  SUBARU: ["FORESTER", "XV", "CROSSTREK", "OUTBACK", "IMPREZA", "WRX"],
  MITSUBISHI: ["OUTLANDER", "L200", "ASX", "ECLIPSE CROSS", "MONTERO"],
  HINO: ["300", "500", "DUTRO", "RANGER"],
  HYUNDAI: ["TUCSON", "ACCENT", "SANTA FE", "ELANTRA", "CRETA", "H1", "PORTER"],
  KIA: ["SPORTAGE", "SORENTO", "RIO", "SELTOS", "PICANTO", "CARNIVAL"],
  NISSAN: ["SENTRA", "VERSA", "QASHQAI", "X-TRAIL", "NAVARA", "KICKS"],
  MAZDA: ["MAZDA 2", "MAZDA 3", "CX-3", "CX-5", "CX-9", "BT-50"],
  HONDA: ["CIVIC", "CR-V", "HR-V", "PILOT", "FIT"],
  VOLKSWAGEN: ["GOL", "POLO", "JETTA", "TIGUAN", "AMAROK"],
  FORD: ["RANGER", "EVEREST", "ESCAPE", "EXPLORER", "MUSTANG"],
  CHEVROLET: ["ONIX", "TRACKER", "CAPTIVA", "COLORADO", "SPARK"],
  SUZUKI: ["SWIFT", "VITARA", "S-CROSS", "JIMNY", "ERTIGA"],
  BMW: ["SERIE 1", "SERIE 3", "X1", "X3", "X5"],
  "MERCEDES-BENZ": ["CLASE A", "CLASE C", "GLA", "GLC", "SPRINTER"],
};
function EstadoConsulta({ activo, texto }: { activo: boolean; texto: string }) {
  return (
    <div role="status">
      {activo && (
        <span className="lookup-status">
          <span className="lookup-spinner" aria-hidden="true" />
          {texto}
        </span>
      )}
    </div>
  );
}

export function PasoDatos({
  d,
  errores,
  set,
  updateNumeric,
  updateUpper,
  catalog,
  consultandoDocumento,
  consultandoPlaca,
  errorConsultaDocumento,
  errorConsultaPlaca,
  onLocalClient,
  onLocalVehicle,
  onFactilizaClient,
  onFactilizaVehicle,
}: {
  d: Record<string, string>;
  errores: Record<string, string>;
  set: (key: string, value: string) => void;
  updateNumeric: (key: string, value: string, length: number) => void;
  updateUpper: (key: string, value: string, length: number) => void;
  catalog: Catalog;
  consultandoDocumento: boolean;
  consultandoPlaca: boolean;
  errorConsultaDocumento?: string;
  errorConsultaPlaca?: string;
  onLocalClient: (document: string) => void;
  onLocalVehicle: (plate: string) => void;
  onFactilizaClient: () => void;
  onFactilizaVehicle: () => void;
}) {
  const models = brands[d.brand] || [];
  const [revisarDocumento, setRevisarDocumento] = useState(false);
  const [revisarPlaca, setRevisarPlaca] = useState(false);
  const [insurers, setInsurers] = useState<Array<{ code: string; name: string }>>([]);
  useEffect(() => { void solicitarApi<{ insurers: Array<{ code: string; name: string; active: boolean }> }>("/setup/configuration").then((result) => setInsurers(result.insurers.filter((item) => item.active))).catch(() => undefined); }, []);
  const documentoValido = d.documentType === "DNI"
    ? /^\d{8}$/.test(d.document || "")
    : d.documentType === "RUC"
      ? /^\d{11}$/.test(d.document || "")
      : /^[A-Z0-9]{9,12}$/.test(d.document || "");
  const placaValida = normalizePlate(d.plate || "").replace(/[^A-Z0-9]/g, "").length >= 5;
  const errorDocumento = Boolean(errores.documentNumber) || (revisarDocumento && !documentoValido);
  const errorPlaca = Boolean(errores.plate) || (revisarPlaca && !placaValida);
  const esColorPersonalizado = d.colorType === "PERSONALIZADO";
  const siniestroObligatorio = Boolean(d.modality && d.modality !== "PARTICULAR" && d.claimPending !== "true");
  const errorSiniestro = errores.claimNumber && (d.claim?.trim()
    ? "El número de siniestro admite hasta 60 caracteres."
    : "Ingresa el número de siniestro o márcalo como pendiente.");
  return (
    <div className="intake-sections">
      <PasoDatosTitle
        n="1"
        title="Registro de recepción"
        text="Los campos con * son obligatorios."
      />
      <section className="intake-section">
        <header>
          <h3>Datos del cliente</h3>
          <p>Información de contacto del propietario.</p>
        </header>
        <div className="form-grid">
          <Field label="Tipo de documento *">
            <select value={d.documentType || "DNI"} onChange={(event) => {
              const type = event.target.value;
              set("documentType", type);
              set("document", "");
            }}>
              <option value="DNI">DNI</option>
              <option value="RUC">RUC</option>
              <option value="CE">Carné de Extranjería</option>
            </select>
          </Field>
          <Field label={`${d.documentType === "CE" ? "Carné de Extranjería" : d.documentType || "DNI"} *`}>
            <div className="lookup-control">
              <input inputMode={d.documentType === "CE" ? "text" : "numeric"} maxLength={d.documentType === "CE" ? 12 : d.documentType === "RUC" ? 11 : 8} placeholder={d.documentType === "CE" ? "CE (9 a 12 caracteres)" : d.documentType === "RUC" ? "RUC (11 dígitos)" : "DNI (8 dígitos)"} value={d.document || ""} aria-invalid={errorDocumento} aria-describedby={errorDocumento ? "recepcion-documento-error" : undefined} onChange={(e) => d.documentType === "CE" ? updateUpper("document", e.target.value, 12) : updateNumeric("document", e.target.value, d.documentType === "RUC" ? 11 : 8)} onBlur={(e) => { setRevisarDocumento(Boolean(e.target.value)); onLocalClient(e.target.value); }} />
              <button type="button" className="btn small" disabled={consultandoDocumento} onClick={() => {
                setRevisarDocumento(true);
                if (documentoValido) onFactilizaClient();
              }}>{consultandoDocumento ? "Consultando..." : d.documentType === "CE" ? "Consultar registros" : "Consultar"}</button>
            </div>
            {errorDocumento && <small id="recepcion-documento-error" className="lookup-field-error">{d.documentType === "CE" ? "Ingresa entre 9 y 12 caracteres alfanuméricos, sin espacios ni símbolos." : d.documentType === "RUC" ? "Ingresa un RUC de 11 dígitos." : "Ingresa un DNI de 8 dígitos."}</small>}
            <EstadoConsulta activo={consultandoDocumento} texto="Consultando datos del documento…" />
            {errorConsultaDocumento && <small className="lookup-field-error" role="alert">{errorConsultaDocumento}</small>}
          </Field>
          <Field label="Cliente *" error={errores.fullName && (d.client?.trim() ? "Revisa el nombre o razón social." : "Ingresa el nombre o razón social.")}>
            <input
              value={d.client || ""}
              onChange={(e) => set("client", e.target.value)}
            />
          </Field>
          <Field label="Celular" error={errores.phone && "Ingresa un celular de 7 a 15 dígitos."}>
            <input
              inputMode="numeric"
              maxLength={15}
              value={d.phone || ""}
              onChange={(e) => updateNumeric("phone", e.target.value, 15)}
            />
          </Field>
          <Field label="Correo" error={errores.email && "Ingresa un correo electrónico válido."}>
            <input
              type="email"
              value={d.email || ""}
              onChange={(e) => set("email", e.target.value)}
            />
          </Field>
        </div>
      </section>
      <section className="intake-section">
        <header>
          <h3>Datos del vehículo</h3>
          <p>Identificación técnica que se mantiene durante la reparación.</p>
        </header>
        <div className="form-grid">
          <Field label="Placa *">
            <div className="lookup-control">
              <input maxLength={9} placeholder="ABC-123 · NG-1234 · E ABC-789 · CD-0123" value={d.plate || ""} aria-invalid={errorPlaca} aria-describedby={errorPlaca ? "recepcion-placa-error" : undefined} onChange={(e) => set("plate", e.target.value.replace(/[^A-Za-z0-9- ]/g, "").toUpperCase())} onBlur={(e) => { const plate = normalizePlate(e.target.value); setRevisarPlaca(Boolean(plate)); set("plate", plate); onLocalVehicle(plate); }} />
              <button type="button" className="btn small" disabled={consultandoPlaca} onClick={() => {
                setRevisarPlaca(true);
                if (placaValida) onFactilizaVehicle();
              }}>{consultandoPlaca ? "Consultando..." : "Consultar"}</button>
            </div>
            {errorPlaca && <small id="recepcion-placa-error" className="lookup-field-error">Ingresa una placa válida. Ejemplo: ABC-123.</small>}
            <EstadoConsulta activo={consultandoPlaca} texto="Consultando datos del vehículo…" />
            {errorConsultaPlaca && <small className="lookup-field-error" role="alert">{errorConsultaPlaca}</small>}
          </Field>
          <Field label="Marca *" error={errores.brand && "Ingresa una marca de 1 a 80 caracteres."}>
            <input
              list="brands"
              value={d.brand || ""}
              onChange={(e) => updateUpper("brand", e.target.value, 80)}
            />
            <datalist id="brands">
              {Object.keys(brands).map((brand) => (
                <option key={brand} value={brand} />
              ))}
            </datalist>
          </Field>
          <Field label="Modelo *" error={errores.model && "Ingresa un modelo de 1 a 80 caracteres."}>
            <input
              list="models"
              value={d.model || ""}
              onChange={(e) => updateUpper("model", e.target.value, 80)}
            />
            <datalist id="models">
              {models.map((model) => (
                <option key={model} value={model} />
              ))}
            </datalist>
          </Field>
          <Field label="Carrocería *" error={errores.bodyTypeId && "Selecciona la carrocería."}>
            <select
              value={d.body || ""}
              onChange={(e) => set("body", e.target.value)}
            >
              <option value="">Selecciona</option>
              {catalog.bodyTypes.map((item) => (
                <option value={item.id} key={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Año" error={errores.year}>
            <input
              inputMode="numeric"
              maxLength={4}
              value={d.year || ""}
              onChange={(e) => updateNumeric("year", e.target.value, 4)}
            />
          </Field>
          <Field label="VIN" error={errores.vin}>
            <input
              maxLength={17}
              value={d.vin || ""}
              onChange={(e) => updateUpper("vin", e.target.value, 17)}
            />
          </Field>
        </div>
      </section>
      <section className="intake-section">
        <header>
          <h3>Condiciones de ingreso</h3>
          <p>Datos registrados al momento de recibir el vehículo.</p>
        </header>
        <div className="form-grid">
          <Field label="Modalidad *" error={errores.modality && "Selecciona la modalidad."}>
            <select
              value={d.modality}
              onChange={(e) => set("modality", e.target.value)}
            >
              <option value="PARTICULAR">PARTICULAR</option>
              {insurers.map(
                (insurer) => (
                  <option key={insurer.code} value={insurer.code}>{insurer.name}</option>
                ),
              )}
            </select>
          </Field>
          <Field label="Color *" error={!esColorPersonalizado && (errores.color || errores.colorType) ? "Selecciona el color del vehículo." : undefined}>
            <select
              value={
                d.colorType === "PERSONALIZADO" ? "__CUSTOM__" : d.color || ""
              }
              onChange={(e) => {
                if (e.target.value === "__CUSTOM__") {
                  set("colorType", "PERSONALIZADO");
                  set("color", "");
                } else {
                  set("colorType", "CATALOGO");
                  set("color", e.target.value);
                }
              }}
            >
              <option value="">Selecciona</option>
              {colors.map((color) => (
                <option key={color}>{color}</option>
              ))}
              <option value="__CUSTOM__">Otro color (especificar)</option>
            </select>
          </Field>
          {d.colorType === "PERSONALIZADO" && (
            <Field label="Color personalizado" required error={errores.color && "Ingresa un color de 2 a 40 letras."}>
              <input
                maxLength={40}
                value={d.color || ""}
                placeholder="Ej. Gris Nardo"
                onChange={(e) =>
                  set("color", e.target.value.replace(/[^A-Za-zÀ-ÿ ]/g, ""))
                }
              />
            </Field>
          )}
          <Field label="Kilometraje" error={errores.mileage}>
            <input
              inputMode="numeric"
              maxLength={7}
              value={d.mileage || ""}
              onChange={(e) => updateNumeric("mileage", e.target.value, 7)}
            />
          </Field>
          <Field label="Número de siniestro" required={siniestroObligatorio} error={errorSiniestro}>
            <input
              disabled={d.claimPending === "true"}
              value={d.claim || ""}
              onChange={(e) => set("claim", e.target.value)}
            />
          </Field>
          <Field label="Combustible">
            <select
              value={d.fuel || ""}
              onChange={(e) => set("fuel", e.target.value)}
            >
              <option value="">No registrado</option>
              {[
                [0, "Vacío"],
                [25, "1/4"],
                [50, "1/2"],
                [75, "3/4"],
                [100, "Lleno"],
              ].map(([value, label]) => (
                <option value={value} key={value}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
          <label className="claim-field">
            <input
              type="checkbox"
              checked={d.claimPending === "true"}
              onChange={(e) => set("claimPending", String(e.target.checked))}
            />
            {" Número de siniestro pendiente"}
          </label>
        </div>
      </section>
    </div>
  );
}
function Field({ label, children, error, required = label.endsWith("*") }: {
  label: string;
  children: ReactNode;
  error?: string;
  required?: boolean;
}) {
  const errorId = useId();
  const control = isValidElement<{
    value?: string;
    onChange?: (event: { target: { value: string } }) => void;
    placeholder?: string;
    "aria-invalid"?: boolean;
    "aria-describedby"?: string;
    "aria-required"?: boolean;
  }>(children)
    ? children
    : null;
  const value = control?.props.value;
  const placeholders: Record<string, string> = {
    "DNI o RUC *": "DNI (8) o RUC (11)",
    "Cliente *": "Nombre o razón social",
    Celular: "999 999 999",
    Correo: "nombre@correo.com",
    "Placa *": "ABC-123 · NG-1234 · E ABC-789 · CD-0123",
    "Marca *": "Ej. TOYOTA",
    "Modelo *": "Ej. COROLLA",
    "Color personalizado": "Ej. Gris Nardo",
    Año: "Ej. 2024",
    VIN: "17 caracteres",
    Kilometraje: "Ej. 12500",
    "Número de siniestro": "Código de la aseguradora",
  };
  const input =
    control && (control.type === "input" || control.type === "select")
      ? cloneElement(control, {
          ...(control.type === "input" ? { placeholder: control.props.placeholder || placeholders[label] } : {}),
          "aria-invalid": error ? true : undefined,
          "aria-describedby": error ? errorId : undefined,
          "aria-required": required || undefined,
        })
      : children;
  const palette: Record<string, string> = {
    Blanco: "#f8fafc",
    Negro: "#171717",
    Gris: "#7b8490",
    Plata: "#c5ccd3",
    Rojo: "#dc2626",
    Azul: "#2563eb",
    Verde: "#15803d",
    Amarillo: "#eab308",
    Beige: "#d6c19a",
    Marrón: "#7c4a2d",
    Naranja: "#ea580c",
  };
  const fuelValues = ["0", "25", "50", "75", "100"];
  const fuelLabels = ["Vacío", "1/4", "1/2", "3/4", "Lleno"];
  const fuelIndex = fuelValues.indexOf(value || "");
  const fuelLevel = Math.max(0, fuelIndex) * 25;
  const fuel =
    label === "Combustible" && control ? (
      <div className="fuel-control">
        <div className="fuel-control-header">
          <button
            type="button"
            className={fuelIndex === -1 ? "active" : ""}
            onClick={() => control.props.onChange?.({ target: { value: "" } })}
          >
            Sin registrar
          </button>
          <strong>
            {fuelIndex === -1 ? "No registrado" : fuelLabels[fuelIndex]}
          </strong>
        </div>
        <input
          type="range"
          min="0"
          max="4"
          step="1"
          value={Math.max(0, fuelIndex)}
          style={{
            background: `linear-gradient(to right, var(--dark) 0%, var(--dark) ${fuelLevel}%, #d5dce3 ${fuelLevel}%, #d5dce3 100%)`,
          }}
          onChange={(event) =>
            control.props.onChange?.({
              target: { value: fuelValues[Number(event.target.value)] },
            })
          }
        />
        <div className="fuel-marks">
          {fuelLabels.map((item, index) => (
            <span className={index === fuelIndex ? "active" : ""} key={item}>
              {item}
            </span>
          ))}
        </div>
      </div>
    ) : (
      input
    );
  return (
    <label
      className={`wizard-field ${label === "Color *" ? "color-field" : label === "Color personalizado" ? "custom-color-field" : label === "Combustible" ? "fuel-field" : ""}`}
    >
      <span>{required && !label.endsWith("*") ? `${label} *` : label}</span>
      <div className="field-with-swatch">
        {fuel}
        {label === "Color *" && (
          <i
            className="color-swatch"
            style={{ background: palette[value || ""] || "#fff" }}
            aria-label={`Color ${value || "sin seleccionar"}`}
          />
        )}
      </div>
      {error && <small id={errorId} className="lookup-field-error">{error}</small>}
    </label>
  );
}
