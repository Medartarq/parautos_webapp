import { useState, type CSSProperties, type FormEvent } from "react";
import logo from "./assets/logo_parautos.svg";
import "./seguimiento-publico.css";

type Seguimiento = {
  orderNumber: string;
  plate: string;
  brand: string;
  model: string;
  publicStatus: string;
};

const metadatosEstado: Record<string, { label: string; progress: number }> = {
  COTIZACION_PENDIENTE: { label: "En taller", progress: 25 },
  ESPERA_APROBACION: { label: "En taller", progress: 25 },
  ESPERA_REPUESTOS: { label: "Espera de repuestos", progress: 50 },
  EN_REPARACION: { label: "En reparacion", progress: 75 },
  LISTA_PARA_ENTREGA: { label: "Listo para entregar", progress: 100 },
};

const etapas = ["En taller", "Espera de repuestos", "En reparacion", "Listo para entregar"];
async function consultarSeguimiento(url: string) {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 8_000);
  try { return await fetch(url, { cache: "no-store", signal: controller.signal }); }
  finally { window.clearTimeout(timeout); }
}

export function SeguimientoPublico() {
  const query = new URLSearchParams(window.location.search);
  const [plate, setPlate] = useState(query.get("plate") || "");
  const [code, setCode] = useState(query.get("code") || "");
  const [seguimiento, establecerSeguimiento] = useState<Seguimiento>();
  const [mensaje, establecerMensaje] = useState<string>();
  const [cargando, establecerCarga] = useState(false);
  const [revisarPlaca, setRevisarPlaca] = useState(false);
  const [revisarCodigo, setRevisarCodigo] = useState(false);
  const placaNormalizada = plate.replace(/[^a-z0-9]/gi, "").toUpperCase();
  const codigoNormalizado = code.replace(/\D/g, "");
  const placaValida = placaNormalizada.length > 0;
  const codigoValido = /^\d{6}$/.test(codigoNormalizado);
  const errorPlaca = revisarPlaca && !placaValida;
  const errorCodigo = revisarCodigo && !codigoValido;

  async function enviarConsulta(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (cargando) return;
    setRevisarPlaca(true);
    setRevisarCodigo(true);
    establecerSeguimiento(undefined);
    establecerMensaje(undefined);
    if (!placaValida || !codigoValido) return;
    establecerCarga(true);
    try {
      const query = `plate=${encodeURIComponent(placaNormalizada)}&code=${encodeURIComponent(codigoNormalizado)}`;
      let response: Response;
      try {
        response = await consultarSeguimiento(`/api/v1/tracking?${query}`);
      } catch (errorProxy) {
        const esDesarrolloRedLocal = import.meta.env.DEV && location.hostname !== "localhost" && location.hostname !== "127.0.0.1";
        if (!esDesarrolloRedLocal) throw errorProxy;
        response = await consultarSeguimiento(`http://${location.hostname}:3000/api/v1/tracking?${query}`);
      }
      if (response.status === 404) {
        establecerMensaje("No encontramos una orden con esos datos. Verifica la placa y el codigo exactamente como aparecen en tu constancia.");
        return;
      }
      if (!response.ok) {
        const body = await response.json().catch(() => undefined) as { error?: { message?: string } } | undefined;
        throw new Error(body?.error?.message || "No fue posible realizar la consulta.");
      }
      establecerSeguimiento((await response.json() as { tracking: Seguimiento }).tracking);
    } catch (error) {
      establecerMensaje(error instanceof DOMException && error.name === "AbortError" ? "La consulta tardó demasiado. Verifica la conexión e inténtalo nuevamente." : error instanceof Error ? error.message : "No fue posible realizar la consulta.");
    } finally {
      establecerCarga(false);
    }
  }

  const finalizada = seguimiento?.publicStatus === "ENTREGADA" || seguimiento?.publicStatus === "CANCELADA";
  const metadatos = seguimiento ? metadatosEstado[seguimiento.publicStatus] : undefined;
  return (
    <main className="tracking-page">
      <header className="tracking-header"><img src={logo} alt="PARAUTOS" /></header>
      <section className="tracking-content">
        <div className="tracking-intro"><p>SEGUIMIENTO DE SERVICIO</p><h1>Consulta tu vehiculo</h1><span>Ingresa la placa y el código de 6 dígitos entregado por tu asesor en la recepción o constancia.</span></div>
        <form className="tracking-card" onSubmit={enviarConsulta} noValidate>
          <div className="tracking-fields">
            <div className="tracking-field">
              <label>Placa<input value={plate} onChange={(event) => setPlate(event.target.value)} onBlur={() => setRevisarPlaca((revisar) => revisar || Boolean(plate))} maxLength={16} autoCapitalize="characters" autoComplete="off" placeholder="ABC-123" aria-invalid={errorPlaca} aria-describedby={errorPlaca ? "seguimiento-placa-error" : undefined} /></label>
              {errorPlaca && <small id="seguimiento-placa-error" className="tracking-field-error">Ingresa una placa válida. Ejemplo: ABC-123.</small>}
            </div>
            <div className="tracking-field">
              <label>Código de consulta<input value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))} onBlur={() => setRevisarCodigo((revisar) => revisar || Boolean(code))} inputMode="numeric" maxLength={6} autoComplete="one-time-code" placeholder="Ej. 123456" aria-invalid={errorCodigo} aria-describedby={errorCodigo ? "seguimiento-codigo-error" : undefined} /></label>
              {errorCodigo && <small id="seguimiento-codigo-error" className="tracking-field-error">El código debe tener 6 dígitos.</small>}
            </div>
            <button type="submit" disabled={cargando}>{cargando ? "Consultando..." : "Consultar"}</button>
          </div>
          <p className="tracking-help">¿No tienes el código? Solicítalo a tu asesor de servicio. No se usa la contraseña de tu cuenta.</p>
          <div role="status">
            {cargando && (
              <p className="tracking-message tracking-loading">
                <span className="tracking-spinner" aria-hidden="true" />
                Consultando el estado de tu vehículo…
              </p>
            )}
          </div>
          {mensaje && <p className="tracking-message error" role="alert">{mensaje}</p>}
           {seguimiento && finalizada && <section className="tracking-result terminal" aria-live="polite"><h2>{seguimiento.publicStatus === "ENTREGADA" ? "Servicio finalizado" : "Seguimiento finalizado"}</h2><p>{seguimiento.publicStatus === "ENTREGADA" ? "El vehiculo fue entregado y este seguimiento ha concluido. Gracias por confiar en PARAUTOS." : "La atencion fue cancelada. Para cualquier consulta, comunicate con tu asesor de servicio."}</p></section>}
          {seguimiento && !finalizada && metadatos && <section className="tracking-result" aria-live="polite"><small>ORDEN {seguimiento.orderNumber}</small><h2>{seguimiento.brand} {seguimiento.model} <span>{seguimiento.plate}</span></h2><p>Etapa actual: <strong>{metadatos.label}</strong></p><div className="tracking-progress" style={{ "--progress": `${metadatos.progress}%` } as CSSProperties}>{etapas.map((stage, index) => <div className={metadatos.progress >= (index + 1) * 25 ? "done" : ""} key={stage}><i>{metadatos.progress >= (index + 1) * 25 ? "OK" : index + 1}</i><span>{stage}</span></div>)}</div><p className="tracking-note">Esta barra representa la etapa alcanzada, no el porcentaje fisico exacto de reparacion.</p></section>}
          {seguimiento && !finalizada && !metadatos && <p className="tracking-message error" role="alert">No fue posible mostrar el estado de esta orden.</p>}
        </form>
      </section>
    </main>
  );
}
