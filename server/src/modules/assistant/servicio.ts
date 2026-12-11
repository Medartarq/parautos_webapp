import type {
  AssistantAnswer,
  AssistantQuery,
  AssistantRelatedArticle,
  CurrentUser,
} from "@parautos/shared";
import {
  advertenciaDeRol,
  articuloActual,
  buscarArticulos,
  detectarCodigoError,
  enlacesPermitidos,
  esAgradecimiento,
  esAyudaGeneral,
  esPreguntaDeEstado,
  esPreguntaDeError,
  esPreguntaDeRol,
  esSaludo,
  normalizar,
  sugerenciasPara,
} from "./buscador.js";
import {
  articuloPorId,
  erroresConocidos,
  visionGeneral,
  type ArticuloAsistente,
  type ErrorConocido,
} from "./conocimiento.js";

function relacionados(articulo: ArticuloAsistente, consulta: string, limite = 4): AssistantRelatedArticle[] {
  return buscarArticulos(consulta)
    .filter((item) => item.articulo.id !== articulo.id)
    .slice(0, limite)
    .map((item) => ({
      id: item.articulo.id,
      title: item.articulo.titulo,
      category: item.articulo.categoria,
      summary: item.articulo.resumen,
    }));
}

function sugerenciasDeArticulo(articulo: ArticuloAsistente, rol: CurrentUser["role"]): string[] {
  return [...new Set([...articulo.preguntasSugeridas, ...sugerenciasPara(rol)])].slice(0, 7);
}

function avisoDeModo(modo: AssistantQuery["mode"]): string[] {
  return modo === "demo"
    ? ["Estás en modo demo: los datos que veas o modifiques son ficticios y no afectan la operación real."]
    : [];
}

export function respuestaDesdeArticulo(
  articulo: ArticuloAsistente,
  usuario: CurrentUser,
  consulta: string,
  modo?: AssistantQuery["mode"],
): AssistantAnswer {
  const avisoRol = advertenciaDeRol(articulo, usuario.role);
  return {
    source: "ARTICLE",
    articleId: articulo.id,
    title: articulo.titulo,
    category: articulo.categoria,
    summary: articulo.resumen,
    content: articulo.contenido,
    steps: articulo.pasos,
    tips: articulo.consejos,
    warnings: [...avisoDeModo(modo), ...(avisoRol ? [avisoRol] : []), ...articulo.advertencias],
    links: enlacesPermitidos(articulo, usuario.role).map((enlace) => ({ route: enlace.route, label: enlace.label })),
    related: relacionados(articulo, consulta),
    suggestions: sugerenciasDeArticulo(articulo, usuario.role),
  };
}

function respuestaDesdeError(codigo: string, usuario: CurrentUser, consulta: string): AssistantAnswer {
  const conocido: ErrorConocido | undefined = erroresConocidos[codigo];
  if (conocido) {
    const permitidos = (conocido.enlaces ?? []).filter((enlace) => !enlace.roles || enlace.roles.includes(usuario.role));
    return {
      source: "ERROR",
      errorCode: codigo,
      title: conocido.titulo,
      category: "Errores",
      summary: conocido.significado,
      content: [
        `Código: ${codigo}.`,
        conocido.significado,
        `Causa probable: ${conocido.causa}`,
      ].join("\n\n"),
      steps: conocido.solucion,
      tips: [
        "El request ID que aparece junto al error sirve para rastrear el caso en los registros técnicos.",
        "Si el error se repite después de corregir los datos, actualiza la pantalla y vuelve a intentarlo una sola vez.",
      ],
      warnings: [
        "No repitas una operación que pudo haberse completado: actualiza primero para evitar duplicados.",
      ],
      links: permitidos.map((enlace) => ({ route: enlace.route, label: enlace.label })),
      related: relacionados(articuloPorId("errores-generales") ?? visionGeneral, `${codigo} ${consulta}`),
      suggestions: ["¿Cómo interpreto un error 409?", "¿Qué hago con un error 500?", "¿Dónde encuentro el request ID?"],
    };
  }

  return {
    source: "ERROR",
    errorCode: codigo,
    title: `Error ${codigo}`,
    category: "Errores",
    summary: "El servidor devolvió un código que no está en el catálogo local detallado.",
    content:
      "El código no coincide con una explicación específica de esta versión del asistente. Los códigos con guion bajo suelen ser errores de negocio o de validación del backend. Revisa el mensaje que acompaña al error y el estado actual de la pantalla.\n\nSi el error es 500 o no muestra un mensaje claro, anota el request ID y contacta al administrador.",
    steps: [
      "Anota el código completo, el mensaje y el request ID.",
      "Actualiza la pantalla y revisa si la operación ya se completó.",
      "Corrige los datos señalados si es un error de validación.",
      "Si persiste, reporta el código y el request ID al administrador.",
    ],
    tips: ["Puedes buscar el código exacto en este asistente para obtener una explicación más detallada."],
    warnings: ["No compartas contraseñas, tokens ni datos personales en un reporte de error."],
    links: [],
    related: relacionados(articuloPorId("errores-generales") ?? visionGeneral, consulta),
    suggestions: ["¿Cómo interpreto un error 409?", "¿Qué hago con un error 500?", "¿Qué es VALIDATION_ERROR?"],
  };
}

function respuestaGuia(usuario: CurrentUser, ruta: string | undefined, modo: AssistantQuery["mode"]): AssistantAnswer {
  const actual = articuloActual(ruta) ?? visionGeneral;
  return {
    source: "GUIDE",
    articleId: actual.id,
    title: "Asistente local de PARAUTOS",
    category: "Ayuda",
    summary: "Respondo con la documentación interna de la aplicación, sin enviar datos a servicios externos.",
    content: [
      `Hola, ${usuario.names}. Soy el asistente local de PARAUTOS. Puedo explicarte procedimientos, estados, permisos, documentos y errores usando la documentación interna de la aplicación; no uso agentes, modelos de lenguaje ni servicios de IA externos.`,
      `En este momento estás en ${actual.titulo.toLowerCase()}. Puedo darte el detalle de esa pantalla o ayudarte con cualquier otro módulo.`,
    ].join("\n\n"),
    steps: [
      "Escribe tu pregunta como se la harías a un compañero: por ejemplo, «¿cómo apruebo una cotización?».",
      "Si conoces el código de error, escríbelo tal cual: por ejemplo, QUOTE_NOT_EDITABLE.",
      "Usa las preguntas sugeridas si no sabes por dónde empezar.",
      "Abre una de las pantallas relacionadas cuando quieras ir directo al módulo.",
    ],
    tips: [
      "Puedo explicar el flujo completo o un paso concreto.",
      "También puedo decirte qué hace cada rol y por qué una opción no aparece en tu menú.",
    ],
    warnings: avisoDeModo(modo),
    links: enlacesPermitidos(actual, usuario.role).map((enlace) => ({ route: enlace.route, label: enlace.label })),
    related: buscarArticulos("guia general modulos").slice(0, 4).map((item) => ({
      id: item.articulo.id,
      title: item.articulo.titulo,
      category: item.articulo.categoria,
      summary: item.articulo.resumen,
    })),
    suggestions: sugerenciasPara(usuario.role, ruta),
  };
}

function respuestaAgradecimiento(usuario: CurrentUser, ruta: string | undefined): AssistantAnswer {
  const actual = articuloActual(ruta) ?? visionGeneral;
  return {
    source: "GUIDE",
    title: "De nada",
    category: "Ayuda",
    summary: "Sigo disponible para otra consulta sobre PARAUTOS.",
    content: `Con gusto, ${usuario.names}. Si necesitas otro procedimiento, un estado o un código de error, escríbelo y lo revisamos.`,
    steps: [],
    tips: ["Puedes abrir el módulo relacionado con el botón de abajo."],
    warnings: [],
    links: enlacesPermitidos(actual, usuario.role).map((enlace) => ({ route: enlace.route, label: enlace.label })),
    related: [],
    suggestions: sugerenciasPara(usuario.role, ruta),
  };
}

function respuestaFallback(
  usuario: CurrentUser,
  consulta: string,
  ruta: string | undefined,
  modo: AssistantQuery["mode"],
): AssistantAnswer {
  const resultados = buscarArticulos(consulta, ruta);
  const mejores = resultados.slice(0, 4);
  const actual = articuloActual(ruta);
  const sugerencias = [...new Set([...(actual?.preguntasSugeridas ?? []), ...sugerenciasPara(usuario.role, ruta)])].slice(0, 7);
  return {
    source: "FALLBACK",
    title: "No encontré una coincidencia exacta",
    category: "Ayuda",
    summary: "Puedo intentarlo con otras palabras o mostrarte los temas más cercanos.",
    content: [
      `No encontré una respuesta suficientemente precisa para «${consulta.trim()}». El asistente es local y determinístico: trabaja con la documentación incluida en esta versión, así que no inventa procedimientos que no estén documentados.`,
      mejores.length
        ? "Estos son los temas más cercanos. Si ninguno corresponde, prueba con el nombre de la pantalla, la acción o el código de error."
        : "Prueba con el nombre de una pantalla (Órdenes, Cotizaciones, Repuestos, Control final), una acción (aprobar, recibir, publicar, entregar) o un código de error.",
    ].join("\n\n"),
    steps: [
      "Indica la pantalla o el módulo donde estás.",
      "Describe la acción que intentas realizar.",
      "Si recibiste un error, escribe el código exacto.",
    ],
    tips: [
      "Ejemplos: «¿cómo registro una recepción parcial?», «¿por qué no puedo iniciar la reparación?», «¿qué es PARTS_PENDING?».",
    ],
    warnings: avisoDeModo(modo),
    links: actual ? enlacesPermitidos(actual, usuario.role).map((enlace) => ({ route: enlace.route, label: enlace.label })) : [],
    related: mejores.map((item) => ({
      id: item.articulo.id,
      title: item.articulo.titulo,
      category: item.articulo.categoria,
      summary: item.articulo.resumen,
    })),
    suggestions: sugerencias,
  };
}

export function responderConsulta(entrada: AssistantQuery, usuario: CurrentUser): AssistantAnswer {
  const consulta = entrada.message.trim();
  const codigo = detectarCodigoError(consulta);
  if (codigo) return respuestaDesdeError(codigo, usuario, consulta);

  if (esSaludo(consulta) && normalizar(consulta).split(" ").length <= 5)
    return respuestaGuia(usuario, entrada.route, entrada.mode);

  if (esAgradecimiento(consulta))
    return respuestaAgradecimiento(usuario, entrada.route);

  if (esAyudaGeneral(consulta))
    return respuestaGuia(usuario, entrada.route, entrada.mode);

  if (esPreguntaDeRol(consulta)) {
    const articulo = articuloPorId("roles-permisos")!;
    return respuestaDesdeArticulo(articulo, usuario, consulta, entrada.mode);
  }

  if (esPreguntaDeEstado(consulta)) {
    const articulo = articuloPorId("estados-orden")!;
    return respuestaDesdeArticulo(articulo, usuario, consulta, entrada.mode);
  }

  const resultados = buscarArticulos(consulta, entrada.route);
  const primero = resultados[0];

  if (primero && primero.puntaje >= 8)
    return respuestaDesdeArticulo(primero.articulo, usuario, consulta, entrada.mode);

  if (esPreguntaDeError(consulta)) {
    const articulo = articuloPorId("errores-generales")!;
    return respuestaDesdeArticulo(articulo, usuario, consulta, entrada.mode);
  }

  if (primero && primero.puntaje >= 4)
    return respuestaDesdeArticulo(primero.articulo, usuario, consulta, entrada.mode);

  const actual = articuloActual(entrada.route);
  if (actual && normalizar(consulta).split(" ").filter((palabra) => palabra.length > 2).length === 0)
    return respuestaDesdeArticulo(actual, usuario, consulta, entrada.mode);

  return respuestaFallback(usuario, consulta, entrada.route, entrada.mode);
}

export function obtenerSugerencias(usuario: CurrentUser, ruta?: string): string[] {
  return sugerenciasPara(usuario.role, ruta);
}
