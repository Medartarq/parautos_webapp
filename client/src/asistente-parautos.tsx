import { useEffect, useRef, useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import type {
  AssistantAnswer,
  AssistantRelatedArticle,
  AssistantSuggestionsResponse,
  CurrentUser,
} from "@parautos/shared";
import { solicitarApi } from "./cliente-api";

type Mensaje =
  | { id: number; tipo: "USUARIO"; texto: string }
  | { id: number; tipo: "ASISTENTE"; texto: string }
  | { id: number; tipo: "RESPUESTA"; respuesta: AssistantAnswer };

const sugerenciasIniciales = [
  "¿Cómo creo una orden nueva?",
  "¿Cómo apruebo una cotización?",
  "¿Qué significan los estados de la orden?",
  "¿Cómo registro la recepción de un repuesto?",
  "¿Cómo publico y entrego un vehículo?",
];

function IconoAsistente() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3a7 7 0 0 0-7 7v3a3 3 0 0 0 3 3h1v-6H7v-1a5 5 0 0 1 10 0v1h-2v6h2a2 2 0 0 0 2-2v-4a7 7 0 0 0-7-7Z" /><path d="M9 21h6" /></svg>;
}

function IconoCerrar() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>;
}

function Parrafos({ texto }: Readonly<{ texto: string }>) {
  return <>{texto.split(/\n{2,}/).filter(Boolean).map((parrafo, indice) => <p key={indice}>{parrafo}</p>)}</>;
}

function ListaRelacionada({ articulos, onOpen }: Readonly<{ articulos: AssistantRelatedArticle[]; onOpen: (titulo: string) => void }>) {
  if (!articulos.length) return null;
  return <section className="assistant-related" aria-label="Temas relacionados">
    <h4>Temas relacionados</h4>
    <div>{articulos.map((articulo) => <button type="button" key={articulo.id} onClick={() => onOpen(`Cuéntame sobre ${articulo.title}`)}><strong>{articulo.title}</strong><span>{articulo.category}</span></button>)}</div>
  </section>;
}

function Respuesta({ respuesta, user, onNavigate, onAsk }: Readonly<{
  respuesta: AssistantAnswer;
  user: CurrentUser;
  onNavigate: (route: string) => void;
  onAsk: (pregunta: string) => void;
}>) {
  return <article className="assistant-answer">
    <header><span>{respuesta.category}</span><h3>{respuesta.title}</h3><p>{respuesta.summary}</p></header>
    <div className="assistant-copy"><Parrafos texto={respuesta.content} /></div>
    {respuesta.steps.length > 0 && <section className="assistant-steps" aria-label="Pasos">
      <h4>Paso a paso</h4>
      <ol>{respuesta.steps.map((paso, indice) => <li key={indice}>{paso}</li>)}</ol>
    </section>}
    {respuesta.tips.length > 0 && <section className="assistant-tips" aria-label="Consejos">
      <h4>Consejos</h4>
      <ul>{respuesta.tips.map((consejo, indice) => <li key={indice}>{consejo}</li>)}</ul>
    </section>}
    {respuesta.warnings.length > 0 && <section className="assistant-warnings" aria-label="Advertencias">
      <h4>Ten en cuenta</h4>
      <ul>{respuesta.warnings.map((advertencia, indice) => <li key={indice}>{advertencia}</li>)}</ul>
    </section>}
    {respuesta.links.length > 0 && <section className="assistant-links" aria-label="Pantallas relacionadas">
      {respuesta.links.map((enlace) => <button type="button" key={enlace.route} onClick={() => onNavigate(enlace.route)}>{enlace.label}</button>)}
    </section>}
    <ListaRelacionada articulos={respuesta.related} onOpen={onAsk} />
    {respuesta.suggestions.length > 0 && <section className="assistant-suggestions" aria-label="Preguntas sugeridas">
      <h4>Puedes preguntar</h4>
      <div>{respuesta.suggestions.slice(0, 5).map((sugerencia) => <button type="button" key={sugerencia} onClick={() => onAsk(sugerencia)}>{sugerencia}</button>)}</div>
    </section>}
    {respuesta.source === "FALLBACK" && <small className="assistant-note">Asistente local de {user.names.split(" ")[0]}. No se enviaron datos a terceros.</small>}
  </article>;
}

export function AsistenteParautos({ user, route, routeLabel, demoMode, onNavigate }: Readonly<{
  user: CurrentUser;
  route: string;
  routeLabel?: string;
  demoMode: boolean;
  onNavigate: (route: string) => void;
}>) {
  const [abierto, setAbierto] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [mensajes, setMensajes] = useState<Mensaje[]>([]);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string>();
  const contador = useRef(0);
  const entrada = useRef<HTMLInputElement>(null);
  const lista = useRef<HTMLDivElement>(null);

  const sugerenciasQuery = useQuery({
    queryKey: ["assistant-suggestions", user.id, demoMode, route],
    queryFn: ({ signal }) => solicitarApi<AssistantSuggestionsResponse>(`/assistant/suggestions?route=${encodeURIComponent(route)}`, { signal }),
    enabled: abierto,
    staleTime: 5 * 60_000,
    retry: false,
  });
  const sugerencias = sugerenciasQuery.data?.suggestions?.length ? sugerenciasQuery.data.suggestions : sugerenciasIniciales;

  useEffect(() => {
    if (!abierto) return;
    entrada.current?.focus({ preventScroll: true });
    const cerrarConEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setAbierto(false);
    };
    window.addEventListener("keydown", cerrarConEscape);
    return () => window.removeEventListener("keydown", cerrarConEscape);
  }, [abierto]);

  useEffect(() => {
    if (lista.current) lista.current.scrollTop = lista.current.scrollHeight;
  }, [mensajes, cargando]);

  const siguienteId = () => ++contador.current;

  const consultar = async (texto: string) => {
    const pregunta = texto.trim();
    if (!pregunta || cargando) return;
    setError(undefined);
    setMensaje("");
    setMensajes((actuales) => [...actuales, { id: siguienteId(), tipo: "USUARIO", texto: pregunta }]);
    setCargando(true);
    try {
      const respuesta = await solicitarApi<AssistantAnswer>("/assistant/query", {
        method: "POST",
        body: JSON.stringify({ message: pregunta, route, mode: demoMode ? "demo" : "production" }),
      });
      setMensajes((actuales) => [...actuales, { id: siguienteId(), tipo: "RESPUESTA", respuesta }]);
    } catch (causa) {
      const detalle = causa instanceof Error ? causa.message : "No fue posible consultar el asistente.";
      setError(detalle);
      setMensajes((actuales) => [...actuales, { id: siguienteId(), tipo: "ASISTENTE", texto: `No pude completar la consulta. ${detalle} Revisa la conexión e inténtalo nuevamente.` }]);
    } finally {
      setCargando(false);
    }
  };

  const enviar = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void consultar(mensaje);
  };

  const navegar = (destino: string) => {
    onNavigate(destino);
    setAbierto(false);
  };

  const limpiar = () => {
    setMensajes([]);
    setMensaje("");
    setError(undefined);
    entrada.current?.focus();
  };

  return <div className="assistant-widget">
    {abierto && <section id="assistant-panel" className="assistant-panel" role="dialog" aria-label="Asistente de PARAUTOS">
      <header className="assistant-head">
        <div><span className="assistant-mark" aria-hidden="true"><IconoAsistente /></span><div><strong>Asistente PARAUTOS</strong><small>Ayuda local · sin IA externa</small></div></div>
        <div className="assistant-head-actions">
          {mensajes.length > 0 && <button type="button" onClick={limpiar}>Limpiar</button>}
          <button type="button" className="assistant-close" onClick={() => setAbierto(false)} aria-label="Cerrar asistente"><IconoCerrar /></button>
        </div>
      </header>
      <div className="assistant-log" ref={lista} aria-live="polite">
        {mensajes.length === 0 && <div className="assistant-welcome">
          <span className="assistant-mark big" aria-hidden="true"><IconoAsistente /></span>
          <h3>Hola, {user.names.split(" ")[0]}</h3>
          <p>Te explico cómo funciona la aplicación con la documentación interna. No uso agentes, modelos de lenguaje ni servicios de IA externos.</p>
          <p className="assistant-context">Estás en <b>{routeLabel ?? route}</b>{demoMode ? " y en modo demostración" : ""}. Puedo darte el detalle de esta pantalla o de cualquier otro módulo.</p>
          <div className="assistant-quick">{sugerencias.map((sugerencia) => <button type="button" key={sugerencia} onClick={() => void consultar(sugerencia)}>{sugerencia}</button>)}</div>
        </div>}
        {mensajes.map((item) => item.tipo === "USUARIO"
          ? <div className="assistant-user" key={item.id}><span>{item.texto}</span></div>
          : item.tipo === "ASISTENTE"
            ? <div className="assistant-system" key={item.id}><span>{item.texto}</span></div>
            : <Respuesta key={item.id} respuesta={item.respuesta} user={user} onNavigate={navegar} onAsk={(pregunta) => void consultar(pregunta)} />)}
        {cargando && <div className="assistant-thinking" role="status"><span /><span /><span /><small>Revisando la documentación local…</small></div>}
      </div>
      {error && <p className="assistant-error" role="alert">{error}</p>}
      <form className="assistant-form" onSubmit={enviar}>
        <label className="sr-only" htmlFor="assistant-message">Escribe tu pregunta</label>
        <input ref={entrada} id="assistant-message" value={mensaje} onChange={(event) => setMensaje(event.target.value)} maxLength={600} placeholder="Ej.: ¿cómo registro una recepción parcial?" autoComplete="off" disabled={cargando} />
        <button type="submit" disabled={cargando || !mensaje.trim()} aria-label="Enviar pregunta">Enviar</button>
      </form>
      <footer className="assistant-foot">Respuestas basadas en la documentación de esta instalación. No se envían datos a terceros.</footer>
    </section>}
    <button type="button" className={`assistant-toggle${abierto ? " active" : ""}`} aria-expanded={abierto} aria-controls="assistant-panel" onClick={() => setAbierto((valor) => !valor)} title="Abrir asistente de PARAUTOS">
      <span aria-hidden="true">{abierto ? <IconoCerrar /> : <IconoAsistente />}</span>
      <b>{abierto ? "Cerrar" : "Ayuda"}</b>
    </button>
  </div>;
}
