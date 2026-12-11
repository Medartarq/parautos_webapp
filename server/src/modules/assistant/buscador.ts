import type { UserRole } from "@parautos/shared";
import { articuloPorId, articuloPorRuta, articulos, erroresConocidos, type ArticuloAsistente } from "./conocimiento.js";

const palabrasVacias = new Set([
  "a", "al", "algo", "algun", "alguna", "algunas", "alguno", "algunos", "ante", "antes", "como", "con", "contra", "cual", "cuales", "cuando", "de", "del", "desde", "donde", "dos", "el", "ella", "ellas", "ellos", "en", "entre", "era", "es", "esa", "ese", "eso", "esta", "estas", "este", "esto", "estos", "fue", "ha", "hace", "hago", "hacer", "hasta", "hay", "la", "las", "le", "les", "lo", "los", "me", "mi", "mis", "mucho", "muy", "no", "nos", "o", "otra", "otro", "para", "pero", "poco", "por", "porque", "que", "quien", "quienes", "se", "sin", "sobre", "su", "sus", "te", "tu", "tus", "un", "una", "unas", "uno", "unos", "y", "ya", "yo",
]);

const gruposSinonimos: string[][] = [
  ["orden", "caso", "servicio", "trabajo", "expediente", "ot", "orden de servicio", "orden de trabajo"],
  ["cotizacion", "cotizar", "presupuesto", "proforma", "valorizacion", "cotizaciones", "quote"],
  ["repuesto", "repuestos", "pieza", "piezas", "autoparte", "autopartes", "componente", "componentes", "insumo"],
  ["proveedor", "proveedores", "suministro", "distribuidor", "distribuidores", "proveedor de repuestos"],
  ["siniestro", "seguro", "aseguradora", "reclamo", "poliza", "claim"],
  ["checklist", "inventario", "inspeccion", "revision", "control de recepcion", "lista de verificacion"],
  ["evidencia", "evidencias", "foto", "fotos", "fotografia", "fotografias", "imagen", "imagenes", "camara"],
  ["firma", "rubrica", "firma del cliente", "trazo"],
  ["control final", "cierre", "verificacion", "qc", "calidad", "control de calidad", "final control"],
  ["entrega", "entregar", "conformidad", "acta", "acta de conformidad", "delivery"],
  ["notificacion", "notificaciones", "campana", "alerta", "alertas", "aviso", "avisos", "pendiente", "pendientes"],
  ["auditoria", "historial", "log", "logs", "eventos", "trazabilidad", "audit"],
  ["reporte", "reportes", "estadistica", "estadisticas", "metrica", "metricas", "exportar", "exportacion"],
  ["demo", "demostracion", "prueba", "pruebas", "ficticio", "ficticios", "capacitacion"],
  ["error", "fallo", "falla", "problema", "problemas", "incidencia", "no funciona", "no puedo", "bloqueado"],
  ["contrasena", "clave", "password", "credencial"],
  ["usuario", "usuarios", "cuenta", "cuentas", "asesor", "administrador", "superadministrador"],
  ["placa", "matricula", "patente"],
  ["vehiculo", "auto", "carro", "automovil", "unidad"],
  ["documento", "dni", "ruc", "cedula", "identidad"],
  ["danio", "danos", "dano", "danada", "danado", "daniada", "daniado", "golpe", "golpes", "golpeada", "golpeado", "abolladura", "rayon", "rayones"],
  ["reparacion", "reparar", "taller", "arreglo", "mano de obra"],
  ["aprobacion", "aprobar", "apruebo", "aprueba", "aprobado", "aprobada", "aprobar cotizacion", "aceptacion"],
  ["version", "versiones", "v1", "v2", "v3", "revision de cotizacion"],
  ["recepcion", "recibir", "recibo", "recibido", "recepcionar", "ingreso", "entrada"],
  ["solicitud", "solicitudes", "pedido", "pedidos", "requerimiento"],
  ["seguimiento", "tracking", "estado publico", "consulta publica"],
  ["pdf", "documento pdf", "archivo pdf"],
  ["excel", "xlsx", "hoja de calculo"],
  ["configuracion", "ajustes", "parametros", "settings"],
];

const sinonimos = new Map<string, Set<string>>();
for (const grupo of gruposSinonimos) {
  const normalizados = grupo.map(normalizar);
  for (const palabra of normalizados) {
    const conjunto = sinonimos.get(palabra) ?? new Set<string>();
    for (const otra of normalizados) if (otra !== palabra) conjunto.add(otra);
    sinonimos.set(palabra, conjunto);
  }
}

export function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, " ")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function dividirPalabras(texto: string): string[] {
  return normalizar(texto).split(" ").filter((palabra) => palabra.length > 1 && !palabrasVacias.has(palabra));
}

function gruposDeBusqueda(texto: string): string[][] {
  return dividirPalabras(texto).map((palabra) => {
    const variantes = new Set<string>([palabra]);
    for (const alternativa of sinonimos.get(palabra) ?? []) variantes.add(alternativa);
    if (palabra.endsWith("es") && palabra.length > 5) variantes.add(palabra.slice(0, -2));
    if (palabra.endsWith("s") && palabra.length > 4) variantes.add(palabra.slice(0, -1));
    return [...variantes];
  });
}

function distanciaEdicion(izquierda: string, derecha: string): number {
  if (izquierda === derecha) return 0;
  if (Math.abs(izquierda.length - derecha.length) > 2) return 3;
  const anterior = Array.from({ length: derecha.length + 1 }, (_, indice) => indice);
  for (let i = 1; i <= izquierda.length; i += 1) {
    let diagonal = anterior[0]!;
    anterior[0] = i;
    for (let j = 1; j <= derecha.length; j += 1) {
      const arriba = anterior[j]!;
      anterior[j] = Math.min(
        anterior[j]! + 1,
        anterior[j - 1]! + 1,
        diagonal + (izquierda[i - 1] === derecha[j - 1] ? 0 : 1),
      );
      diagonal = arriba;
    }
  }
  return anterior[derecha.length]!;
}

function camposDelArticulo(articulo: ArticuloAsistente): Array<{ texto: string; peso: number }> {
  return [
    { texto: normalizar(articulo.titulo), peso: 9 },
    { texto: normalizar(articulo.palabrasClave.join(" ")), peso: 5 },
    { texto: normalizar(articulo.resumen), peso: 3 },
    { texto: normalizar([...articulo.pasos, ...articulo.consejos, ...articulo.advertencias].join(" ")), peso: 2 },
    { texto: normalizar(articulo.contenido), peso: 1.2 },
  ];
}

function puntuarArticulo(articulo: ArticuloAsistente, grupos: string[][], frase: string): number {
  const campos = camposDelArticulo(articulo);
  let puntaje = 0;
  for (const variantes of grupos) {
    let encontrada = false;
    for (const campo of campos) {
      if (variantes.some((variante) => campo.texto.includes(variante))) {
        puntaje += campo.peso;
        encontrada = true;
      }
    }
    if (!encontrada && variantes.some((variante) => variante.length >= 5)) {
      const candidatas = campos[1]!.texto.split(" ");
      if (candidatas.some((candidata) => candidata.length >= 5 && variantes.some((variante) => variante.length >= 5 && distanciaEdicion(variante, candidata) <= 1)))
        puntaje += 2;
    }
  }
  const titulo = normalizar(articulo.titulo);
  if (frase.length >= 4 && titulo.includes(frase)) puntaje += 12;
  if (frase.length >= 4 && normalizar(articulo.palabrasClave.join(" ")).includes(frase)) puntaje += 8;
  return puntaje;
}

export type ResultadoBusqueda = { articulo: ArticuloAsistente; puntaje: number };

export function buscarArticulos(consulta: string, ruta?: string): ResultadoBusqueda[] {
  const frase = normalizar(consulta);
  const grupos = gruposDeBusqueda(consulta);
  const resultado = articulos.map((articulo) => ({
    articulo,
    puntaje: puntuarArticulo(articulo, grupos, frase),
  }));
  const idRuta = ruta ? articuloPorRuta[ruta] : undefined;
  if (idRuta && (grupos.length <= 3 || /\b(aqui|esta pantalla|este modulo|esto|ayuda)\b/.test(frase))) {
    const actual = resultado.find((item) => item.articulo.id === idRuta);
    if (actual) actual.puntaje += 3;
  }
  return resultado
    .filter((item) => item.puntaje > 0)
    .sort((izquierda, derecha) => derecha.puntaje - izquierda.puntaje || izquierda.articulo.titulo.localeCompare(derecha.articulo.titulo, "es"));
}

export function detectarCodigoError(mensaje: string): string | undefined {
  const mayusculas = mensaje.toUpperCase();
  for (const codigo of Object.keys(erroresConocidos))
    if (new RegExp(`(^|[^A-Z0-9_])${codigo}([^A-Z0-9_]|$)`).test(mayusculas)) return codigo;
  const generico = mayusculas.match(/\b[A-Z][A-Z0-9]+(?:_[A-Z0-9]+){1,}\b/);
  return generico?.[0];
}

export function esSaludo(mensaje: string): boolean {
  const texto = normalizar(mensaje);
  return /^(hola|holi|buenas|buenos dias|buenas tardes|buenas noches|saludos|hey|que tal)\b/.test(texto);
}

export function esAgradecimiento(mensaje: string): boolean {
  return /^(gracias|muchas gracias|ok gracias|perfecto gracias|listo gracias)\b/.test(normalizar(mensaje));
}

export function esAyudaGeneral(mensaje: string): boolean {
  const texto = normalizar(mensaje);
  return /^(ayuda|ayudame|que puedes hacer|que sabes|opciones|menu de ayuda|como funciona|como funciona parautos|que es parautos|guia|tutorial|no se que hacer|empieza|empezar)\b/.test(texto)
    || ["que puedes hacer", "que sabes hacer", "como funciona parautos", "para que sirve parautos", "dame opciones"].some((frase) => texto.includes(frase));
}

export function esPreguntaDeError(mensaje: string): boolean {
  const texto = normalizar(mensaje);
  return /\b(error|errores|fallo|falla|problema|no funciona|no puedo|no me deja|bloqueado|bloqueada|se cae|no carga)\b/.test(texto);
}

export function esPreguntaDeRol(mensaje: string): boolean {
  const texto = normalizar(mensaje);
  return /\b(rol|roles|permiso|permisos|puede hacer|quien puede|quienes pueden|acceso|no veo el menu|no me aparece)\b/.test(texto);
}

export function esPreguntaDeEstado(mensaje: string): boolean {
  const texto = normalizar(mensaje);
  return /\b(estado|estados|transicion|flujo|etapa|etapas|pipeline)\b/.test(texto);
}

export function articuloActual(ruta?: string): ArticuloAsistente | undefined {
  const id = ruta ? articuloPorRuta[ruta] : undefined;
  return id ? articuloPorId(id) : undefined;
}

export function sugerenciasPara(rol: UserRole, ruta?: string): string[] {
  const sugerencias: string[] = [];
  const actual = articuloActual(ruta);
  if (actual) sugerencias.push(...actual.preguntasSugeridas.slice(0, 2));
  const comunes = [
    "¿Cómo creo una orden nueva?",
    "¿Cómo cargo un diagnóstico pendiente?",
    "¿Cómo apruebo una cotización?",
    "¿Cómo registro la recepción de un repuesto?",
    "¿Qué significan los estados de la orden?",
    "¿Cómo publico y entrego un vehículo?",
    "¿Cómo funcionan las notificaciones?",
    "¿Qué errores puedo encontrar y cómo los resuelvo?",
  ];
  if (rol !== "ASESOR") {
    sugerencias.push("¿Cómo interpreto los reportes?", "¿Cómo consulto la auditoría?");
  } else {
    sugerencias.push("¿Qué puedo hacer según mi rol?", "¿Cómo cambio mi contraseña?");
  }
  if (rol === "SUPERADMINISTRADOR") {
    sugerencias.push("¿Cómo administro usuarios?", "¿Cómo funciona el modo demo?");
  }
  return [...new Set([...sugerencias, ...comunes])].slice(0, 7);
}

export function enlacesPermitidos(articulo: ArticuloAsistente, rol: UserRole): ArticuloAsistente["enlaces"] {
  return articulo.enlaces.filter((enlace) => !enlace.roles || enlace.roles.includes(rol));
}

export function advertenciaDeRol(articulo: ArticuloAsistente, rol: UserRole): string | undefined {
  if (!articulo.roles || articulo.roles.includes(rol)) return undefined;
  const nombres: Record<UserRole, string> = {
    SUPERADMINISTRADOR: "Superadministrador",
    ADMINISTRADOR: "Administrador",
    ASESOR: "Asesor",
  };
  const permitidos = articulo.roles.map((permitido) => nombres[permitido]).join(" o ");
  return `Esta función está disponible para ${permitidos}. Tu rol actual es ${nombres[rol]}, así que la explicación es informativa pero no verás la opción en el menú.`;
}
