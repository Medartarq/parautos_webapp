import { describe, expect, it } from "vitest";
import type { CurrentUser } from "@parautos/shared";
import { buscarArticulos, detectarCodigoError, normalizar } from "./buscador.js";
import { responderConsulta } from "./servicio.js";

const usuario: CurrentUser = {
  id: 7,
  names: "Ana Asesora",
  username: "ana",
  email: "ana@parautos.pe",
  role: "ASESOR",
};

describe("asistente local", () => {
  it("normaliza acentos, signos y mayúsculas", () => {
    expect(normalizar("¿Cómo APRUEBO una Cotización?")).toBe("como apruebo una cotizacion");
  });

  it("encuentra el artículo de cotizaciones por una pregunta natural", () => {
    const [primero] = buscarArticulos("como apruebo una cotizacion con repuestos");
    expect(primero?.articulo.id).toBe("cotizaciones");
  });

  it("encuentra repuestos por sinónimos", () => {
    const [primero] = buscarArticulos("como recibo una autoparte dañada");
    expect(primero?.articulo.id).toBe("repuestos-seguimiento");
  });

  it("encuentra el diagnóstico pendiente en la recepción", () => {
    const [primero] = buscarArticulos("como cargo un diagnostico pendiente");
    expect(primero?.articulo.id).toBe("diagnostico-recepcion");
  });

  it("detecta códigos de error exactos", () => {
    expect(detectarCodigoError("Me sale QUOTE_NOT_EDITABLE al guardar")).toBe("QUOTE_NOT_EDITABLE");
    expect(detectarCodigoError("error 500")).toBeUndefined();
  });

  it("responde un código de error con pasos y significado", () => {
    const respuesta = responderConsulta({ message: "QUOTE_NOT_EDITABLE" }, usuario);
    expect(respuesta.source).toBe("ERROR");
    expect(respuesta.errorCode).toBe("QUOTE_NOT_EDITABLE");
    expect(respuesta.steps.length).toBeGreaterThan(0);
    expect(respuesta.content).toContain("PENDIENTES");
  });

  it("avisa cuando la función no está disponible para el rol", () => {
    const respuesta = responderConsulta({ message: "como veo los reportes" }, usuario);
    expect(respuesta.articleId).toBe("reportes");
    expect(respuesta.warnings.join(" ")).toContain("Tu rol actual es Asesor");
    expect(respuesta.links.some((enlace) => enlace.route === "reports")).toBe(false);
  });

  it("responde un saludo con la guía y sugerencias", () => {
    const respuesta = responderConsulta({ message: "hola", route: "parts" }, usuario);
    expect(respuesta.source).toBe("GUIDE");
    expect(respuesta.suggestions.length).toBeGreaterThan(0);
    expect(respuesta.content).toContain("asistente local");
  });

  it("usa el contexto de la pantalla cuando la pregunta es muy corta", () => {
    const respuesta = responderConsulta({ message: "ayuda", route: "control" }, usuario);
    expect(respuesta.source).toBe("GUIDE");
  });

  it("devuelve un fallback controlado sin inventar procedimientos", () => {
    const respuesta = responderConsulta({ message: "xzqw plop" }, usuario);
    expect(respuesta.source).toBe("FALLBACK");
    expect(respuesta.content).toContain("no inventa");
  });
});
