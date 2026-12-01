const categoriasAbiertas = new Set<string>();
let listaVerificacionInicializada = false;

function nombreCategoria(category: HTMLElement) {
  return category.querySelector("h3")?.childNodes[0]?.textContent?.trim() || "";
}

function actualizarCategoria(category: HTMLElement) {
  const heading = category.querySelector<HTMLHeadingElement>("h3");
  if (!heading) return;
  const name = nombreCategoria(category);
  const rows = category.querySelectorAll(".check-row");
  const answered = category.querySelectorAll(".segmented .selected").length;
  let count = heading.querySelector<HTMLSpanElement>(".check-category-count");
  if (!count) { count = document.createElement("span"); count.className = "check-category-count"; heading.append(count); }
  count.textContent = `${answered}/${rows.length}`;
  category.classList.toggle("is-collapsed", !categoriasAbiertas.has(name));
  heading.setAttribute("aria-expanded", String(categoriasAbiertas.has(name)));
}

function prepararListaVerificacion() {
  const categories = [...document.querySelectorAll<HTMLElement>(".full-wizard .check-category")];
  if (!categories.length) return;
  if (!listaVerificacionInicializada) { categoriasAbiertas.add(nombreCategoria(categories[0])); listaVerificacionInicializada = true; }
  categories.forEach((category) => {
    const heading = category.querySelector<HTMLHeadingElement>("h3");
    if (!heading || heading.dataset.checklistToggle) return actualizarCategoria(category);
    heading.dataset.checklistToggle = "true";
    heading.tabIndex = 0;
    heading.setAttribute("role", "button");
    const toggle = () => { const name = nombreCategoria(category); categoriasAbiertas.has(name) ? categoriasAbiertas.delete(name) : categoriasAbiertas.add(name); actualizarCategoria(category); };
    heading.addEventListener("click", toggle);
    heading.addEventListener("keydown", (event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); toggle(); } });
    actualizarCategoria(category);
  });
}

if (typeof document !== "undefined") new MutationObserver(() => requestAnimationFrame(prepararListaVerificacion)).observe(document.body, { childList: true, subtree: true });
