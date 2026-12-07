import { useEffect, useState } from "react";
import { solicitarApi } from "./cliente-api";

type Rate = { hhPlanchado: number; hhMecanica: number; panoPintura: number };
type Insurer = { id: number; code: string; name: string; active: boolean; rates: { PEN: Rate; USD: Rate } };
type ApiInsurer = Insurer & { currency: "PEN" | "USD"; hhPlanchado: number; hhMecanica: number; panoPintura: number };
const emptyRate = (): Rate => ({ hhPlanchado: 0, hhMecanica: 0, panoPintura: 0 });

export function VistaConfiguracion() {
  const [igvRate, setIgvRate] = useState(18);
  const [insurers, setInsurers] = useState<Insurer[]>([]);
  const [message, setMessage] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [newInsurer, setNewInsurer] = useState({ code: "", name: "", PEN: emptyRate(), USD: emptyRate() });
  const load = async () => {
    const result = await solicitarApi<{ igvRate: number; insurers: ApiInsurer[] }>("/setup/configuration");
    setIgvRate(result.igvRate);
    const grouped = new Map<number, Insurer>();
    result.insurers.forEach((item) => {
      const current = grouped.get(item.id) || { id: item.id, code: item.code, name: item.name, active: item.active, rates: { PEN: emptyRate(), USD: emptyRate() } };
      current.rates[item.currency] = { hhPlanchado: item.hhPlanchado, hhMecanica: item.hhMecanica, panoPintura: item.panoPintura };
      grouped.set(item.id, current);
    });
    setInsurers([...grouped.values()]);
  };
  useEffect(() => { void load().catch((error) => setMessage(error instanceof Error ? error.message : "No fue posible cargar la configuración.")); }, []);
  const updateInsurer = (id: number, patch: Partial<Insurer>) => setInsurers((current) => current.map((item) => item.id === id ? { ...item, ...patch } : item));
  const updateRate = (id: number, currency: "PEN" | "USD", patch: Partial<Rate>) => setInsurers((current) => current.map((item) => item.id === id ? { ...item, rates: { ...item.rates, [currency]: { ...item.rates[currency], ...patch } } } : item));
  const save = async (insurer: Insurer) => {
    setBusy(true);
    try { await solicitarApi(`/setup/configuration/insurers/${insurer.id}`, { method: "PUT", body: JSON.stringify(insurer) }); setMessage(`${insurer.name} actualizada.`); }
    catch (error) { setMessage(error instanceof Error ? error.message : "No fue posible guardar la aseguradora."); }
    finally { setBusy(false); }
  };
  const saveIgv = async () => { setBusy(true); try { await solicitarApi("/setup/configuration/igv", { method: "PATCH", body: JSON.stringify({ igvRate }) }); setMessage("IGV actualizado."); } catch (error) { setMessage(error instanceof Error ? error.message : "No fue posible guardar el IGV."); } finally { setBusy(false); } };
  const createInsurer = async () => { setBusy(true); try { await solicitarApi("/setup/configuration/insurers", { method: "POST", body: JSON.stringify({ code: newInsurer.code, name: newInsurer.name, rates: { PEN: newInsurer.PEN, USD: newInsurer.USD } }) }); setNewInsurer({ code: "", name: "", PEN: emptyRate(), USD: emptyRate() }); await load(); setMessage("Aseguradora creada."); } catch (error) { setMessage(error instanceof Error ? error.message : "No fue posible crear la aseguradora."); } finally { setBusy(false); } };
  return <section className="configuration-page"><div className="page-head"><div><h1>Configuración</h1><p>Administre los valores predeterminados para cotizaciones y aseguradoras.</p></div></div>
    {message && <p className="hint" role="status">{message}</p>}
    <section className="card configuration-card"><header><div><h2>Parámetros de cotización</h2><small>El IGV se aplicará a las nuevas cotizaciones.</small></div></header><div className="card-body configuration-igv"><label>IGV (%)<input type="number" min="0" max="100" step="0.01" value={igvRate} onChange={(event) => setIgvRate(Number(event.target.value))} /></label><button className="btn primary" disabled={busy} onClick={() => void saveIgv()}>Guardar IGV</button></div></section>
    <section className="card configuration-card"><header><div><h2>Aseguradoras y tarifas</h2><small>Las tarifas se mantienen separadas para soles y dólares. Desactive una aseguradora para conservar el historial.</small></div><span className="configuration-count">{insurers.filter((insurer) => insurer.active).length} activas</span></header><div className="configuration-insurers">{insurers.map((insurer) => <article className={insurer.active ? "" : "configuration-inactive"} key={insurer.id}><div className="configuration-insurer-head"><label>Nombre<input value={insurer.name} onChange={(event) => updateInsurer(insurer.id, { name: event.target.value })} /></label><label>Código<input value={insurer.code} onChange={(event) => updateInsurer(insurer.id, { code: event.target.value.toUpperCase() })} /></label><label className="configuration-active">Activa<input type="checkbox" checked={insurer.active} onChange={(event) => updateInsurer(insurer.id, { active: event.target.checked })} /></label></div><div className="configuration-rates">{(["PEN", "USD"] as const).map((currency) => <div key={currency}><h3>{currency === "PEN" ? "Soles (S/)" : "Dólares (US$)"}</h3><label>HH Planchado<input type="number" min="0" step="0.01" value={insurer.rates[currency].hhPlanchado} onChange={(event) => updateRate(insurer.id, currency, { hhPlanchado: Number(event.target.value) })} /></label><label>HH Mecánica<input type="number" min="0" step="0.01" value={insurer.rates[currency].hhMecanica} onChange={(event) => updateRate(insurer.id, currency, { hhMecanica: Number(event.target.value) })} /></label><label>Paño pintura<input type="number" min="0" step="0.01" value={insurer.rates[currency].panoPintura} onChange={(event) => updateRate(insurer.id, currency, { panoPintura: Number(event.target.value) })} /></label></div>)}</div><button className="btn primary" disabled={busy} onClick={() => void save(insurer)}>Guardar cambios</button></article>)}<article className="configuration-add"><h3>Agregar aseguradora</h3><div className="configuration-insurer-head"><label>Nombre<input value={newInsurer.name} onChange={(event) => setNewInsurer((current) => ({ ...current, name: event.target.value }))} /></label><label>Código<input value={newInsurer.code} onChange={(event) => setNewInsurer((current) => ({ ...current, code: event.target.value.toUpperCase() }))} /></label><span /><button className="btn primary" disabled={busy || !newInsurer.name || !newInsurer.code} onClick={() => void createInsurer()}>Agregar</button></div></article></div></section>
  </section>;
}
