// Rotaciones y Rendimientos: lee la planilla publicada en Google Sheets (o la copia data.csv).

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const coll = new Intl.Collator("es", { numeric: true, sensitivity: "base" });

const EVENTOS = ["Granizo", "Seca", "Ramularia", "Helada", "Viento"];
const SIN_COSECHA = ["Pastura", "Campo natural", "Sin cultivo"];
const VERDEOS = ["Avena", "Ryegrass", "Vicia"];
const MIN_COSECHAS = 3;

// color de fondo, color de texto, abreviatura
const CULTIVOS = {
  "Soja": ["#5aa63c", "#0d2110", "Sj"],
  "Maíz": ["#f2b705", "#2b2000", "Mz"],
  "Cebada": ["#d9c27a", "#2e2608", "Cb"],
  "Trigo": ["#a8702a", "#ffffff", "Tr"],
  "Avena": ["#9cc4b2", "#10291f", "Av"],
  "Pastura": ["#1d5240", "#ffffff", "Pa"],
  "Ryegrass": ["#4a94a3", "#04191d", "Rg"],
  "Vicia": ["#7a5ba6", "#ffffff", "Vi"],
  "Alpiste": ["#e2803f", "#2a1000", "Al"],
  "Papa": ["#8c4a5a", "#ffffff", "Pp"],
  "Girasol": ["#ffd95c", "#2b2000", "Gi"],
  "Sorgo forrajero": ["#b5443a", "#ffffff", "Sg"],
  "Remolacha forrajera": ["#c2417f", "#ffffff", "Re"],
  "Arveja": ["#b4d455", "#1c2600", "Ar"],
  "Campo natural": ["#c3cbc2", "#1c2420", "CN"],
  "Sin cultivo": ["#eef0ec", "#5a665f", ""],
};
const estiloCultivo = (b) => CULTIVOS[b] || ["#8b958f", "#ffffff", b.slice(0, 2)];

let DATA = [];
let CAMPANAS = [];
let AVISOS = [];    // datos de la planilla para revisar
let LOTES = [];
let REF = {};       // promedio histórico por clase
let REF_CAMP = {};  // promedio por clase y campaña
let E = { tab: "campo", modo: "cultivo", campana: "", cultivo: "", tipo: "", lote: "", pcampana: "" };

// ---------- utilidades ----------

const fmt = (n, d = 0) => (n == null || !Number.isFinite(n) ? "–"
  : n.toLocaleString("es-AR", { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: "always" }));
const fmtHa = (n) => fmt(n, Number.isInteger(n) ? 0 : 1);
const pct = (x) => { const r = Math.round(x * 100); return r === 0 ? "0 %" : (r > 0 ? "+" : "−") + Math.abs(r) + " %"; };
const signo = (x) => (Math.round(x * 100) > 0 ? "mas" : Math.round(x * 100) < 0 ? "menos" : "");
const corta = (c) => c.replace(/^\d\d(\d\d)-\d\d(\d\d)$/, "$1/$2");
const plural = (n, uno, varios) => `${fmt(n)} ${n === 1 ? uno : varios}`;
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const agrupar = (rs, f) => { const g = new Map(); for (const r of rs) { const k = f(r); g.has(k) ? g.get(k).push(r) : g.set(k, [r]); } return g; };
const muestra = (b) => `<i class="muestra" style="background:${estiloCultivo(b)[0]}"></i>`;
const botonLote = (l, c = "") => `<button type="button" class="lote" data-lote="${esc(l)}" data-camp="${esc(c)}">${esc(l)}</button>`;

// Acepta "22,5", "22.5" y miles con punto: "5.200" y "5.200,5"
function num(s) {
  let t = String(s ?? "").trim();
  if (!t) return null;
  if (t.includes(",") || /^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, "").replace(",", ".");
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

function cultivoBase(c) {
  if (!c) return "Sin cultivo";
  const reglas = [[/^soja/i, "Soja"], [/^ma[ií]z/i, "Maíz"], [/^avena/i, "Avena"], [/^vicia/i, "Vicia"], [/^trigo/i, "Trigo"],
    [/^cebada/i, "Cebada"], [/^sorgo/i, "Sorgo forrajero"], [/^girasol/i, "Girasol"], [/^ryegrass/i, "Ryegrass"], [/^remolacha/i, "Remolacha forrajera"]];
  return reglas.find(([re]) => re.test(c))?.[1] || c.split(" (")[0];
}
// La soja de segunda se compara solo contra otras de segunda
const claseDe = (c, base) => (/^soja\s*(de\s*)?(2|segunda)/i.test(c) ? "Soja de 2ª" : base);

// Errores de carga más probables. No cambia ningún dato: solo avisa
const RINDE_MIN = 100, RINDE_MAX = 20000;
function revisarFila(f, fila) {
  const [lote, campana, cultivo, rinde, ha, eventos] = [0, 1, 2, 3, 4, 5].map((k) => String(f[k] ?? "").trim());
  const v = num(rinde), h = num(ha), a = [];
  const aviso = (texto) => a.push({ fila, lote, campana, texto });
  const [, y1, y2] = campana.match(/^(\d{4})-(\d{4})$/) || [];
  if (!y1 || Number(y2) !== Number(y1) + 1) aviso(`la campaña "${campana}" no tiene la forma 2025-2026`);
  if (rinde && v == null) aviso(`el rinde "${rinde}" no es un número y no se cuenta`);
  if (v != null && v !== 0 && v < RINDE_MIN) aviso(`rinde de ${rinde}: ¿está en toneladas? Va en kg/ha, por ejemplo 5200`);
  if (v > RINDE_MAX) aviso(`rinde de ${rinde} kg/ha: parece demasiado alto`);
  if (ha && h == null) aviso(`las hectáreas "${ha}" no son un número`);
  if (v != null && !h) aviso("tiene rinde pero no hectáreas, y no entra en los promedios");
  if (cultivo && !CULTIVOS[cultivoBase(cultivo)]) aviso(`el cultivo "${cultivo}" no se reconoce`);
  for (const e of eventos.split(",").map((x) => x.trim()).filter(Boolean)) if (!EVENTOS.includes(e)) aviso(`el evento "${e}" no se reconoce`);
  return a;
}

function parsear(texto) {
  AVISOS = [];
  // Se guarda el número de fila de la planilla antes de descartar las vacías
  const filas = Papa.parse(texto.trimEnd()).data.map((f, k) => [f, k + 1]).slice(1)
    .filter(([f]) => String(f[0] ?? "").trim())
    .map(([f, fila], i) => {
      AVISOS.push(...revisarFila(f, fila));
      const cultivo = (f[2] || "").trim();
      const base = cultivoBase(cultivo);
      return {
        i, lote: String(f[0]).trim(), campana: (f[1] || "").trim(), cultivo, base, clase: claseDe(cultivo, base),
        rend: num(f[3]), ha: num(f[4]), ev: (f[5] || "").split(",").map((s) => s.trim()).filter(Boolean),
      };
    });
  // En la planilla, algunos eventos están en una fila aparte, sin cultivo: se pasan al cultivo de ese lote y campaña
  const reales = filas.filter((r) => r.cultivo);
  const sueltas = [];
  for (const f of filas.filter((r) => !r.cultivo)) {
    const mismos = reales.filter((r) => r.lote === f.lote && r.campana === f.campana);
    const dueno = mismos.find((r) => r.rend != null && r.ha === f.ha) || mismos.find((r) => r.rend != null) || mismos[0];
    if (dueno) dueno.ev = [...new Set([...dueno.ev, ...f.ev])]; else sueltas.push(f);
  }
  return [...reales, ...sueltas].map((r, i) => ({ ...r, i }));
}

function wavg(rs, campo = "rend") {
  let s = 0, h = 0;
  for (const r of rs) if (r[campo] != null && r.ha) { s += r[campo] * r.ha; h += r.ha; }
  return h ? s / h : null;
}

// Cada sector de un lote cuenta una vez por campaña
function hectareas(rs) {
  const v = new Map();
  for (const r of rs) if (r.ha != null) v.set(r.lote + "|" + r.campana + "|" + r.ha, r.ha);
  return [...v.values()].reduce((a, b) => a + b, 0);
}

const claveCC = (r) => r.clase + "|" + r.campana;

function preparar() {
  CAMPANAS = [...new Set(DATA.map((r) => r.campana))].filter(Boolean).sort();
  LOTES = [...new Set(DATA.map((r) => r.lote))].sort(coll.compare);
  const conRend = DATA.filter((r) => r.rend != null);
  REF = {}; REF_CAMP = {};
  for (const [k, rs] of agrupar(conRend, (r) => r.clase)) REF[k] = wavg(rs);
  for (const [k, rs] of agrupar(conRend, claveCC)) REF_CAMP[k] = { v: wavg(rs), lotes: new Set(rs.map((r) => r.lote)).size };
  for (const r of DATA) {
    r.vsHist = r.rend != null && REF[r.clase] ? r.rend / REF[r.clase] - 1 : null;
    const rc = REF_CAMP[claveCC(r)];
    r.vsCamp = r.rend != null && rc?.v && rc.lotes > 1 ? r.rend / rc.v - 1 : null;
  }
  enlazarAntecesores();
  // Repite: mismo cultivo que en la campaña anterior, sin contar pasturas ni verdeos sin cosecha
  const cuenta = (r) => !SIN_COSECHA.includes(r.base) && !(VERDEOS.includes(r.base) && r.rend == null);
  const sembrado = new Set(DATA.filter(cuenta).map((r) => r.lote + "|" + r.campana + "|" + r.base));
  for (const r of DATA) {
    const prev = CAMPANAS[CAMPANAS.indexOf(r.campana) - 1];
    r.repite = !!prev && cuenta(r) && sembrado.has(r.lote + "|" + prev + "|" + r.base);
  }
}

// Lo último que tuvo el lote antes de cada cultivo: primero en la misma campaña (por ejemplo, la avena
// antes del maíz o la cebada antes de la soja de 2ª) y, si no hubo nada, lo último de la campaña anterior.
// En los lotes con sectores, cada sector sigue su propia historia según sus hectáreas.
function enlazarAntecesores() {
  const celdas = agrupar(DATA, (r) => r.lote + "|" + r.campana);
  for (const [clave, rs] of celdas) {
    const [lote, camp] = clave.split("|");
    const prev = celdas.get(lote + "|" + CAMPANAS[CAMPANAS.indexOf(camp) - 1]) || [];
    rs.forEach((r, i) => {
      r.antes = rs.slice(0, i).reverse().find((x) => x.ha === r.ha) || prev.filter((x) => x.ha === r.ha).at(-1) || null;
      if (r.antes || !prev.length) return;
      // Cambió la superficie: solo se enlaza si todos los sectores venían de lo mismo
      const ultimos = [...agrupar(prev, (x) => x.ha).values()].map((g) => g.at(-1));
      if (new Set(ultimos.map(nombreAntecesor)).size === 1) r.antes = ultimos[0];
    });
  }
}
// Nombre corto para agrupar: junta las variantes que para el cultivo siguiente son lo mismo
function nombreAntecesor(r) {
  if (r.clase === "Soja") return "Soja de 1ª";
  if (r.base === "Avena") {
    if (r.rend != null || /cosecha/i.test(r.cultivo)) return "Avena de cosecha";
    return /vicia/i.test(r.cultivo) ? "Avena + Vicia pastoreada" : "Avena pastoreada";
  }
  if (r.base === "Vicia") return r.rend != null || /cosecha/i.test(r.cultivo) ? "Vicia de cosecha" : "Vicia de servicio";
  if (r.base === "Ryegrass") return "Ryegrass pastoreado";
  return r.clase;
}
const esPastoreada = (r) => !!r && /^Avena.*pastoreada$/.test(nombreAntecesor(r));

const basesConRinde = () => [...agrupar(DATA.filter((r) => r.rend != null), (r) => r.base)].sort((a, b) => b[1].length - a[1].length).map(([b]) => b);

// ---------- campo: lectura de la campaña ----------

function pintarCampana() {
  const c = E.campana;
  const rs = DATA.filter((r) => r.campana === c);
  const i = CAMPANAS.indexOf(c);
  $("#c-campana").value = c;
  $("#c-prev").disabled = i <= 0;
  $("#c-next").disabled = i >= CAMPANAS.length - 1;

  const grupos = [...agrupar(rs.filter((r) => r.base !== "Sin cultivo"), (r) => r.clase + (r.rend == null ? "|sin" : ""))].map(([, g]) => ({ clase: g[0].clase, base: g[0].base, ha: hectareas(g), v: wavg(g), d: null }));
  for (const g of grupos) if (g.v != null && REF[g.clase]) g.d = g.v / REF[g.clase] - 1;
  const cosechas = grupos.filter((g) => g.v != null).sort((a, b) => b.ha - a.ha);
  const resto = grupos.filter((g) => g.v == null).sort((a, b) => b.ha - a.ha);
  const maxHa = Math.max(...grupos.map((g) => g.ha), 1);

  const fila = (g) =>
    `<li><button type="button" data-resalta="${esc(g.base)}">
      <span class="nombre">${muestra(g.base)}${esc(g.clase)}</span>
      <span class="ha">${fmtHa(g.ha)} ha</span>
      ${g.v != null ? `<span class="kg">${fmt(g.v)}<small> kg/ha</small></span><span class="d ${signo(g.d)}">${pct(g.d)}</span>` : ""}
      <span class="barra-ha" style="width:${(g.ha / maxHa) * 100}%;background:${estiloCultivo(g.base)[0]}"></span>
    </button></li>`;

  const repiten = [...agrupar(rs.filter((r) => r.repite), (r) => r.base)];
  const eventos = EVENTOS.map((e) => [e, [...new Set(rs.filter((r) => r.ev.includes(e)).map((r) => r.lote))]]).filter(([, l]) => l.length);
  const avisos = [
    ...repiten.map(([b, g]) => { const l = [...new Set(g.map((r) => r.lote))]; return `<li><b>${plural(l.length, "lote repite", "lotes repiten")} ${esc(b.toLowerCase())}</b><span>${l.map((x) => botonLote(x, c)).join("")}</span></li>`; }),
    ...eventos.map(([e, l]) => `<li><b>${esc(e)} en ${plural(l.length, "lote", "lotes")}</b><span>${l.map((x) => botonLote(x, c)).join("")}</span></li>`),
  ];

  $("#campana").innerHTML =
    `<p class="superficie"><strong>${fmtHa(hectareas(rs))}</strong> ha en ${plural(new Set(rs.map((r) => r.lote)).size, "lote", "lotes")}</p>` + lluviaCampana(c) +
    (cosechas.length
      ? `<h3>Lo que se cosechó</h3><ul class="cultivos">${cosechas.map(fila).join("")}</ul><p class="nota">El porcentaje compara con el promedio histórico del cultivo en el campo.</p>`
      : `<p class="aviso">Esta campaña todavía no tiene rindes cargados.</p>`) +
    (resto.length ? `<h3>${cosechas.length ? "Sin cosecha cargada" : "Lo que figura en los lotes"}</h3><ul class="cultivos sin">${resto.map(fila).join("")}</ul>` : "") +
    (avisos.length ? `<h3>Para tener en cuenta</h3><ul class="avisos">${avisos.join("")}</ul>` : "");
}

// ---------- lluvia ----------

const MESES = ["Jul", "Ago", "Sep", "Oct", "Nov", "Dic", "Ene", "Feb", "Mar", "Abr", "May", "Jun"];
const MES_LARGO = ["julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre", "enero", "febrero", "marzo", "abril", "mayo", "junio"];
// Meses en que el agua más pesa en el rinde (posición dentro de MESES)
const CRITICOS = { "Soja": [6, 7], "Soja de 2ª": [7, 8], "Maíz": [5, 6], "Trigo": [3, 4], "Cebada": [3, 4] };
let LLUVIA = {};      // campaña -> 12 meses { mm, medido, parcial } o null
let LLUVIA_MEDIA = []; // promedio de cada mes
let lluviaEstado = "cargando";

const inicioCampana = (c) => Number(c.slice(0, 4));

async function lluviaEstimada() {
  const hasta = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
  const desde = inicioCampana(CAMPANAS[0]) + "-07-01";
  const clave = ["lluvia", CONFIG.latitud, CONFIG.longitud, desde].join("|");
  let guardada = null;
  try { guardada = JSON.parse(localStorage.getItem(clave)); } catch { /* sin almacenamiento */ }
  if (guardada?.hasta === hasta) return guardada;
  try {
    const r = await fetch(`https://archive-api.open-meteo.com/v1/archive?latitude=${CONFIG.latitud}&longitude=${CONFIG.longitud}&start_date=${desde}&end_date=${hasta}&daily=precipitation_sum&timezone=America%2FArgentina%2FBuenos_Aires`);
    if (!r.ok) throw new Error(r.status);
    const { time, precipitation_sum: mm } = (await r.json()).daily;
    const meses = {};
    let ultimo = "";
    time.forEach((d, i) => { if (mm[i] == null) return; const m = d.slice(0, 7); meses[m] = (meses[m] || 0) + mm[i]; ultimo = d; });
    const nueva = { hasta, ultimo, meses };
    try { localStorage.setItem(clave, JSON.stringify(nueva)); } catch { /* sin almacenamiento */ }
    return nueva;
  } catch { return guardada; }
}

async function cargarLluvia() {
  const [est, csv] = await Promise.all([lluviaEstimada(), CONFIG.lluviasCsvUrl ? leer(CONFIG.lluviasCsvUrl, /^\s*"?Campa/i) : null]);
  const medidas = {};
  if (csv) for (const f of Papa.parse(csv.trim(), { skipEmptyLines: true }).data.slice(1)) medidas[String(f[0]).trim()] = f.slice(1, 13).map(num);
  LLUVIA = {};
  for (const c of CAMPANAS) {
    LLUVIA[c] = MESES.map((_, i) => {
      const anio = inicioCampana(c) + (i > 5 ? 1 : 0), mes = ((i + 6) % 12) + 1;
      const k = `${anio}-${String(mes).padStart(2, "0")}`;
      const med = medidas[c]?.[i];
      // El mes en curso todavía puede sumar lluvias: no se compara como si estuviera completo
      if (med != null) return { mm: med, medido: true, parcial: new Date() < new Date(anio, mes, 1) };
      if (est?.meses[k] == null) return null;
      const fin = `${k}-${new Date(anio, mes, 0).getDate()}`;
      return { mm: est.meses[k], medido: false, parcial: est.ultimo < fin };
    });
  }
  LLUVIA_MEDIA = MESES.map((_, i) => {
    const v = CAMPANAS.map((c) => LLUVIA[c][i]).filter((m) => m && !m.parcial).map((m) => m.mm);
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
  });
  lluviaEstado = LLUVIA_MEDIA.some((v) => v != null) ? "lista" : "sin datos";
  if (["campo", "rindes", "clima"].includes(E.tab)) render();
}

// Suma los meses completos y los compara con el promedio de esos mismos meses
function resumenLluvia(c, indices = MESES.map((_, i) => i)) {
  const ok = indices.filter((i) => LLUVIA[c]?.[i] && !LLUVIA[c][i].parcial);
  if (!ok.length) return null;
  const mm = ok.reduce((a, i) => a + LLUVIA[c][i].mm, 0), media = ok.reduce((a, i) => a + LLUVIA_MEDIA[i], 0);
  return { mm, d: media ? mm / media - 1 : 0, completa: ok.length === indices.length, ultimo: ok.at(-1) };
}

function lluviaCampana(c) {
  if (lluviaEstado !== "lista") return lluviaEstado === "cargando" ? `<h3>Lluvia</h3><p class="nota">Cargando lluvias</p>` : "";
  const r = resumenLluvia(c);
  if (!r) return "";
  const max = Math.max(...CAMPANAS.flatMap((x) => LLUVIA[x].map((m) => m?.mm || 0)), 1);
  const dif = Math.round(r.d * 100);
  const texto = dif === 0 ? "igual que el promedio" : `<span class="d ${signo(r.d)}">${Math.abs(dif)} % ${dif > 0 ? "más" : "menos"}</span> que el promedio`;
  return `<h3>Lluvia</h3><p><b>${fmt(r.mm)} mm</b>${r.completa ? "" : ` hasta ${MES_LARGO[r.ultimo]}`}, ${texto}${r.completa ? "" : " para esos meses"}.</p>` +
    `<ol class="lluvia-mini">${MESES.map((m, i) => {
      const x = LLUVIA[c][i];
      return `<li class="${x?.parcial ? "parcial" : ""}"><span>${x ? fmt(x.mm) : ""}</span><i style="height:${x ? Math.max(1, (x.mm / max) * 64) : 0}px"></i><b>${m}</b></li>`;
    }).join("")}</ol>`;
}

function pintarLluviaTabla() {
  const caja = $("#lluvia-tabla");
  if (lluviaEstado !== "lista") {
    caja.innerHTML = `<p class="aviso">${lluviaEstado === "cargando" ? "Cargando lluvias" : "No se pudo leer la lluvia. Revisá la conexión y tocá Actualizar."}</p>`;
    return;
  }
  const celda = (x) => {
    if (!x) return "<td></td>";
    const t = Math.min(1, x.mm / 220);
    return `<td class="${x.medido ? "medido" : ""}${x.parcial ? " parcial" : ""}" style="background:${mezcla([244, 248, 251], [22, 78, 138], t)};color:${t > 0.6 ? "#fff" : "#17201b"}">${fmt(x.mm)}</td>`;
  };
  const filas = [...CAMPANAS].reverse().map((c) => ({ c, r: resumenLluvia(c) })).filter((f) => f.r);
  const completas = filas.filter((f) => f.r.completa).map((f) => f.r.mm);
  caja.innerHTML = `<table class="lluvia"><thead><tr><th><span class="solo-lector">Campaña</span></th>${MESES.map((m) => `<th>${m}</th>`).join("")}<th>Total</th><th class="dif">Diferencia</th></tr></thead><tbody>` +
    filas.map(({ c, r }) => `<tr><th>${corta(c)}</th>${LLUVIA[c].map(celda).join("")}<td class="total">${fmt(r.mm)}</td><td class="dif d ${signo(r.d)}">${pct(r.d)}</td></tr>`).join("") +
    `<tr class="promedio"><th>Media</th>${LLUVIA_MEDIA.map((v) => `<td>${fmt(v)}</td>`).join("")}<td class="total">${completas.length ? fmt(completas.reduce((a, b) => a + b, 0) / completas.length) : ""}</td><td class="dif"></td></tr></tbody></table>` +
    `<p class="nota">Lluvia estimada para un punto entre Azul y Tandil, no medida en el campo: puede diferir bastante en un mes puntual. Los valores <b class="ej">subrayados</b> son los cargados en la planilla y reemplazan a la estimación. El mes en curso va atenuado y no entra en el total ni en la diferencia. Fuente: <a href="https://open-meteo.com/">Open-Meteo</a>, CC BY 4.0.</p>`;
}

function pintarLluviaRinde(base, rs) {
  const caja = $("#lluvia-rinde");
  caja.innerHTML = "";
  // Las sojas de 1ª y 2ª tienen meses críticos distintos: no se mezclan
  const clase = rs.length && rs.every((r) => r.clase === "Soja de 2ª") ? "Soja de 2ª" : base;
  const meses = CRITICOS[clase];
  if (!meses || lluviaEstado !== "lista") return;
  const suyas = rs.filter((r) => r.clase === clase);
  const pts = CAMPANAS.map((c) => ({ c, v: wavg(suyas.filter((r) => r.campana === c)), r: resumenLluvia(c, meses) }))
    .filter((p) => p.v != null && p.r?.completa).map((p) => ({ c: p.c, v: p.v, mm: p.r.mm }));
  if (pts.length < 6) return;
  const orden = [...pts].sort((a, b) => a.mm - b.mm), k = Math.floor(pts.length / 2);
  const media = (l) => l.reduce((a, p) => a + p.v, 0) / l.length;
  const secas = media(orden.slice(0, k)), humedas = media(orden.slice(-k));
  const nombre = clase === "Soja" ? "soja de 1ª" : clase.toLowerCase();
  const ms = MES_LARGO[meses[0]] + " y " + MES_LARGO[meses[1]];
  caja.innerHTML = `<h2>Cuánto pesó la lluvia de ${ms}</h2>` +
    `<p class="nota">Son los meses en que el agua más define el rinde de ${esc(nombre)}. Cada punto es una campaña.</p>` +
    `<p class="frase">En las ${k} campañas más lluviosas en esos meses rindió <b>${fmt(humedas)}</b> kg/ha en promedio. En las ${k} más secas, <b>${fmt(secas)}</b>.</p><div class="puntos" id="dispersion"></div>` +
    `<p class="nota">La lluvia es una estimación y son ${pts.length} campañas: sirve para orientarse, no prueba que la diferencia sea solo por el agua.</p>`;
  const cj = $("#dispersion"), W = Math.min(cj.clientWidth, 860), H = 320, L = 52, R = 24, T = 14, B = 44;
  const mx = Math.ceil(Math.max(...pts.map((p) => p.mm)) / 50) * 50;
  const paso = [250, 500, 1000, 2000].find((p) => Math.max(...pts.map((q) => q.v)) / p <= 6) || 2500;
  const my = Math.ceil(Math.max(...pts.map((p) => p.v)) / paso) * paso;
  const m0 = Math.floor(Math.min(...pts.map((p) => p.mm)) / 50) * 50, y0 = Math.floor((Math.min(...pts.map((p) => p.v)) - paso * 0.2) / paso) * paso;
  const x = (v) => L + 14 + ((W - L - R - 14) * (v - m0)) / (mx - m0), y = (v) => T + (H - T - B) * (1 - (v - y0) / (my - y0));
  let s = "";
  for (let v = y0; v <= my; v += paso) s += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="guia"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${fmt(v)}</text>`;
  for (let v = m0; v <= mx; v += mx - m0 > 300 ? 100 : 50) s += `<text x="${x(v)}" y="${H - 24}" text-anchor="middle">${v}</text>`;
  s += `<text x="${(L + W - R) / 2}" y="${H - 5}" text-anchor="middle">mm en ${ms}</text>`;
  // La etiqueta va donde no pise a otra
  const puestas = [];
  for (const p of [...pts].sort((a, b) => b.v - a.v)) {
    const px = x(p.mm), py = y(p.v);
    const [ex, ey] = [[0, -11], [0, 20], [26, 4], [-26, 4]].map(([a, b]) => [px + a, py + b])
      .find(([a, b]) => a > L + 14 && a < W - 14 && !puestas.some(([u, w]) => Math.abs(u - a) < 38 && Math.abs(w - b) < 14) && !pts.some((q) => q !== p && Math.abs(x(q.mm) - a) < 24 && Math.abs(y(q.v) - b + 4) < 11)) || [];
    if (ex != null) puestas.push([ex, ey]);
    s += `<circle cx="${px}" cy="${py}" r="6" fill="${estiloCultivo(base)[0]}"><title>${p.c}: ${fmt(p.mm)} mm, ${fmt(p.v)} kg/ha</title></circle>` + (ex != null ? `<text x="${ex}" y="${ey}" text-anchor="middle" class="et">${corta(p.c)}</text>` : "");
  }
  cj.innerHTML = `<svg width="${W}" height="${H}" role="img" aria-label="Rinde según la lluvia de ${ms}">${s}</svg>`;
}

// ---------- campo: mapa de rotación ----------

const mezcla = (a, b, t) => `rgb(${a.map((x, i) => Math.round(x + (b[i] - x) * t)).join(",")})`;
function colorRinde(d) {
  const t = Math.max(-1, Math.min(1, d / 0.5));
  return t >= 0 ? [mezcla([238, 241, 236], [18, 92, 104], t), t > 0.55 ? "#fff" : "#1c2420"]
    : [mezcla([238, 241, 236], [184, 72, 30], -t), t < -0.6 ? "#fff" : "#1c2420"];
}

function pintarMapa() {
  const porCelda = agrupar(DATA, (r) => r.lote + "|" + r.campana);
  const rinde = E.modo === "rinde";
  const vistas = basesConRinde();
  if (rinde && E.cultivo && !vistas.includes(E.cultivo)) E.cultivo = "";
  const presentes = [...agrupar(DATA, (r) => r.base)].sort((a, b) => b[1].length - a[1].length).map(([b]) => b)
    .filter((b) => b !== "Sin cultivo" && (!rinde || vistas.includes(b)));

  $$("[data-modo]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.modo === E.modo)));
  $("#leyenda").innerHTML = presentes.map((b) =>
    `<button type="button" data-resalta="${esc(b)}" aria-pressed="${E.cultivo === b}">${muestra(b)}${esc(b)}</button>`).join("");

  const parte = (r) => {
    const [bg, fg, ab] = estiloCultivo(r.base);
    if (rinde) {
      if (r.rend == null) return "";
      const [f, t] = colorRinde(r.vsHist ?? 0);
      return `<i data-b="${esc(r.base)}" style="background:${f};color:${t};--cult:${bg}">${E.cultivo ? fmt(r.rend) + (r.clase === "Soja de 2ª" ? "<sup>2ª</sup>" : "") : pct(r.vsHist ?? 0).replace(" %", "")}</i>`;
    }
    return `<i data-b="${esc(r.base)}" style="background:${bg};color:${fg}">${r.clase === "Soja de 2ª" ? "S2" : ab}</i>`;
  };

  $("#mapa").innerHTML =
    `<div class="mapa ${rinde ? "rinde" : ""}" style="--n:${CAMPANAS.length}">` +
    `<div class="fila cab"><span></span>${CAMPANAS.map((c) => `<button type="button" data-campana="${c}" aria-label="Campaña ${c}" aria-pressed="${c === E.campana}">${corta(c).replace("/", "<wbr>/")}</button>`).join("")}</div>` +
    LOTES.map((l) => `<div class="fila"><button type="button" class="nl" data-lote="${esc(l)}" data-camp="${E.campana}">${esc(l)}</button>` +
      CAMPANAS.map((c) => {
        const rs = porCelda.get(l + "|" + c) || [];
        return `<span class="celda${c === E.campana ? " sel" : ""}" data-lote="${esc(l)}" data-camp="${c}">${rs.map(parte).join("")}</span>`;
      }).join("") + "</div>").join("") + "</div>";
  $("#mapa-nota").innerHTML = rinde
    ? (E.cultivo
      ? `<span class="escala"></span>Rinde de ${esc(E.cultivo.toLowerCase())}<span class="solo-pc"> en kg/ha</span>. Naranja: por debajo de su promedio histórico. Azul: por encima.${E.cultivo === "Soja" ? " La soja de 2ª se compara solo con otras de 2ª." : ""} <span class="solo-cel">Tocá una celda para ver el número.</span> Tocá ${esc(E.cultivo)} otra vez para volver a ver todos.`
      : `<span class="escala"></span>Cuánto rindió cada cosecha frente al promedio histórico de ese cultivo. <span class="solo-pc">El número es el %: +20 es un 20 % más.</span> <span class="solo-cel">Naranja: por debajo. Azul: por encima. Tocá una celda para ver el número.</span> La línea de abajo indica el cultivo. <span class="solo-pc">Tocá un cultivo para ver sus kg/ha.</span>`)
    : `Cada fila es un lote y cada columna una campaña. Una celda partida tuvo más de un cultivo en la campaña. Tocá una celda para abrir el lote.`;
  resaltar();
}

// Al elegir un cultivo, el resto se apaga y su recorrido por el campo queda a la vista
function resaltar() {
  const b = E.cultivo;
  $$("#mapa i").forEach((x) => x.classList.toggle("off", !!b && x.dataset.b !== b));
  $$("[data-resalta]").forEach((x) => x.setAttribute("aria-pressed", String(!!b && x.dataset.resalta === b)));
}

// ---------- rindes ----------

function chipsCultivo(sel, actual) {
  $(sel).innerHTML = basesConRinde().map((b) => `<button type="button" data-cultivo="${esc(b)}" aria-pressed="${b === actual}">${muestra(b)}${esc(b)}</button>`).join("");
}
const cultivoRinde = () => { const b = basesConRinde(); return b.includes(E.cultivo) ? E.cultivo : (b.includes("Soja") ? "Soja" : b[0]); };

function deTipo(rs, tipo) {
  if (!tipo) return rs;
  if (tipo === "1ª") return rs.filter((r) => r.clase !== "Soja de 2ª");
  if (tipo === "2ª") return rs.filter((r) => r.clase === "Soja de 2ª");
  return rs.filter((r) => r.cultivo === tipo);
}
function tiposDe(rs) {
  const t = [...agrupar(rs, (r) => r.cultivo)].sort((a, b) => b[1].length - a[1].length).map(([x]) => x);
  if (t.length < 2) return [];
  const clases = new Set(rs.map((r) => r.clase));
  return [...(clases.size > 1 ? ["1ª", "2ª"] : []), ...t];
}
const nombreTipo = (t) => (t === "1ª" ? "Todas las de 1ª" : t === "2ª" ? "Todas las de 2ª" : t);

let puntosRs = [];
function pintarRindes() {
  const b = cultivoRinde();
  chipsCultivo("#r-cultivos", b);
  const todos = DATA.filter((r) => r.base === b && r.rend != null);
  const tipos = tiposDe(todos);
  if (E.tipo && !tipos.includes(E.tipo)) E.tipo = "";
  $("#r-tipo-l").hidden = !tipos.length;
  opciones("#r-tipo", tipos, "Todos los tipos", E.tipo, nombreTipo);

  const rs = deTipo(todos, E.tipo);
  const camp = CAMPANAS.map((c) => ({ c, v: wavg(rs.filter((r) => r.campana === c)) })).filter((x) => x.v != null);
  const mejor = camp.reduce((a, x) => (x.v > a.v ? x : a), camp[0]);
  const peor = camp.reduce((a, x) => (x.v < a.v ? x : a), camp[0]);
  $("#r-titular").innerHTML =
    `<p class="grande"><strong>${fmt(wavg(rs))}</strong> kg/ha es el promedio de ${esc(b.toLowerCase())} en ${plural(rs.length, "cosecha", "cosechas")}.</p>` +
    (camp.length > 1 ? `<p>La mejor campaña fue ${mejor.c}, con ${fmt(mejor.v)}. La más floja, ${peor.c}, con ${fmt(peor.v)}.</p>` : "");
  puntosRs = rs;
  pintarPuntos();
  pintarLluviaRinde(b, rs);
  pintarRanking(rs);
}

function pintarPuntos() {
  const caja = $("#puntos");
  const W = caja.clientWidth;
  if (!W || !puntosRs.length) return;
  const chico = W < 620;
  const H = chico ? 300 : 380, L = chico ? 42 : 52, R = 8, T = 14, B = 30;
  const max = Math.max(...puntosRs.map((r) => r.rend), 1);
  const paso = [250, 500, 1000, 2000, 2500, 5000].find((p) => max / p <= 6) || 5000;
  const tope = Math.ceil(max / paso) * paso;
  const cs = CAMPANAS.filter((c) => c >= puntosRs.reduce((a, r) => (r.campana < a ? r.campana : a), "9") && c <= puntosRs.reduce((a, r) => (r.campana > a ? r.campana : a), ""));
  const ancho = (W - L - R) / cs.length;
  const x = (c) => L + ancho * (cs.indexOf(c) + 0.5);
  const y = (v) => T + (H - T - B) * (1 - v / tope);
  const color = estiloCultivo(puntosRs[0].base)[0];
  let s = "";
  for (let v = 0; v <= tope; v += paso) s += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="guia"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${fmt(v)}</text>`;
  cs.forEach((c, i) => { if (!chico || (cs.length - 1 - i) % 2 === 0) s += `<text x="${x(c)}" y="${H - 8}" text-anchor="middle">${corta(c)}</text>`; });
  const prom = cs.map((c) => ({ c, v: wavg(puntosRs.filter((r) => r.campana === c)) })).filter((p) => p.v != null);
  for (const [c, g] of agrupar(puntosRs, (r) => r.campana)) {
    g.forEach((r, i) => {
      const dx = g.length < 2 ? 0 : (((i * 7) % g.length) / (g.length - 1) - 0.5) * ancho * 0.6;
      s += `<circle cx="${(x(c) + dx).toFixed(1)}" cy="${y(r.rend).toFixed(1)}" r="${chico ? 4 : 5.5}" fill="${color}" data-lote="${esc(r.lote)}" data-camp="${c}" data-i="${r.i}"/>`;
    });
  }
  s += `<polyline points="${prom.map((p) => x(p.c) + "," + y(p.v)).join(" ")}" class="media"/>` + prom.map((p) => `<circle cx="${x(p.c)}" cy="${y(p.v)}" r="3" class="media-p"/>`).join("");
  caja.innerHTML = `<svg width="${W}" height="${H}" role="img" aria-label="Rinde de cada lote por campaña, en kg/ha">${s}</svg>`;
}

function pintarRanking(rs) {
  const filas = [...agrupar(rs, (r) => r.lote)].map(([lote, g]) => {
    const comp = g.filter((r) => r.vsCamp != null);
    return { lote, n: g.length, v: wavg(g), d: comp.length ? wavg(comp, "vsCamp") : null };
  }).filter((f) => f.d != null).sort((a, b) => b.d - a.d);
  const max = Math.max(0.1, ...filas.filter((f) => f.n >= MIN_COSECHAS).map((f) => Math.abs(f.d)));
  const fila = (f) => {
    const w = Math.min(1, Math.abs(f.d) / max) * 50;
    return `<li><button type="button" data-lote="${esc(f.lote)}" class="${f.n < MIN_COSECHAS ? "pocos" : ""}">
      <b>${esc(f.lote)}</b>
      <span class="eje"><i class="${signo(f.d)}" style="width:${w}%;${f.d >= 0 ? "left:50%" : `left:${50 - w}%`}"></i></span>
      <span class="d ${signo(f.d)}">${pct(f.d)}</span>
      <span class="kg">${fmt(f.v)}</span>
      <span class="n">${plural(f.n, "cosecha", "cosechas")}</span></button></li>`;
  };
  const firmes = filas.filter((f) => f.n >= MIN_COSECHAS), pocos = filas.filter((f) => f.n < MIN_COSECHAS);
  $("#ranking").innerHTML = filas.length
    ? (firmes.length ? `<div class="ranking-cab"><span>Lote</span><span>Frente al campo</span><span>kg/ha</span></div><ol class="ranking">${firmes.map(fila).join("")}</ol>` : "") +
      (pocos.length ? `<h3>Con menos de ${MIN_COSECHAS} cosechas</h3><ol class="ranking">${pocos.map(fila).join("")}</ol>` : "")
    : `<p class="aviso">No hay dos lotes con este cultivo en la misma campaña para comparar.</p>`;
}

// ---------- rotación ----------

function barras(filas, color) {
  const max = Math.max(...filas.map((f) => f.v), 1);
  const lista = (fs) => `<ul class="barras">${fs.map((f) =>
    `<li class="${f.n < MIN_COSECHAS ? "pocos" : ""}"><span class="t">${esc(f.k)}</span><span class="kg">${fmt(f.v)}</span>` +
    `<span class="pista"><i style="width:${(f.v / max) * 100}%;background:${color || estiloCultivo(f.base)[0]}"></i></span>` +
    `<span class="lotes">${f.lotes}</span></li>`).join("")}</ul>`;
  const firmes = filas.filter((f) => f.n >= MIN_COSECHAS), pocos = filas.filter((f) => f.n < MIN_COSECHAS);
  return (firmes.length ? lista(firmes) : "") +
    (pocos.length ? `<details class="mas-datos" ${firmes.length ? "" : "open"}><summary>${plural(pocos.length, "caso", "casos")} con menos de ${MIN_COSECHAS} cosechas</summary>${lista(pocos)}</details>` : "");
}
const listaLotes = (g) => g.map((r) => `<button type="button" class="lote" data-lote="${esc(r.lote)}" data-camp="${r.campana}">${esc(r.lote)} <small>${corta(r.campana)}</small></button>`).join("");
const frenteAlCampo = (g) => { const d = wavg(g, "vsCamp"); return d == null ? "" : `, <span class="d ${signo(d)}">${pct(d)}</span> frente al campo`; };
const aFilas = (m, conLotes = true) => [...m].map(([k, g]) => ({ k, n: g.length, v: wavg(g), base: g[0].base, lotes: conLotes ? `<details><summary>${plural(g.length, "cosecha", "cosechas")}${frenteAlCampo(g)}</summary><div>${listaLotes(g)}</div></details>` : plural(g.length, "cosecha", "cosechas") }))
  .filter((f) => f.v != null).sort((a, b) => (b.n >= MIN_COSECHAS) - (a.n >= MIN_COSECHAS) || b.v - a.v);

function pintarRotacion() {
  const b = cultivoRinde();
  chipsCultivo("#a-cultivos", b);
  const cosechas = DATA.filter((r) => r.base === b && r.rend != null);
  const nota = `Según lo último que tuvo el lote justo antes de sembrar, aunque haya sido un verdeo de la misma campaña. El porcentaje compara con el promedio del campo en esos mismos años.`;

  const porClase = agrupar(cosechas, (r) => r.clase);
  $("#antecesor").innerHTML = [...porClase].sort(([a], [z]) => a.length - z.length).map(([clase, rs]) => {
    const con = rs.filter((r) => r.antes && r.antes.base !== "Sin cultivo");
    const sin = rs.length - con.length;
    return `<h2>${esc(clase)} según lo que hubo justo antes</h2><p class="nota">${nota}</p>` +
      (con.length ? barras(aFilas(agrupar(con, (r) => nombreAntecesor(r.antes)))) : `<p class="aviso">No hay datos de lo que hubo antes.</p>`) +
      (sin ? `<p class="nota">${plural(sin, "cosecha queda", "cosechas quedan")} afuera porque no se sabe qué hubo antes.</p>` : "");
  }).join("");

  const tras = new Map(), avena = new Map();
  const sumar = (m, k, r) => (m.has(k) ? m.get(k).push(r) : m.set(k, [r]));
  for (const r of cosechas) {
    const a = r.antes, aa = a?.antes;
    if (a?.base === "Pastura") sumar(tras, "Pastura → " + r.clase, r);
    else if (aa?.base === "Pastura" && VERDEOS.includes(a.base) && a.rend == null) sumar(tras, `Pastura → ${nombreAntecesor(a)} → ${r.clase}`, r);
    if (esPastoreada(a)) sumar(avena, `${aa && aa.base !== "Sin cultivo" ? nombreAntecesor(aa) + " → " : ""}${nombreAntecesor(a).replace(" pastoreada", "")} → ${r.clase}`, r);
  }
  const vacio = `<p class="aviso">No hay casos de ${esc(b.toLowerCase())} en la planilla.</p>`;
  $$(".cult-rot").forEach((x) => { x.textContent = b; });
  $("#pastura").innerHTML = tras.size ? barras(aFilas(tras)) : vacio;
  $("#avena").innerHTML = avena.size ? barras(aFilas(avena)) : vacio;

  $("#pastura-lotes").innerHTML = LOTES.map((l) => ({ l, n: new Set(DATA.filter((r) => r.lote === l && r.base === "Pastura").map((r) => r.campana)).size }))
    .filter((x) => x.n).sort((a, z) => z.n - a.n || coll.compare(a.l, z.l))
    .map((x) => `<button type="button" data-lote="${esc(x.l)}"><b>${esc(x.l)}</b> ${x.n} de ${CAMPANAS.length}</button>`).join("") || vacio;
}

// ---------- clima ----------

function pintarClima() {
  pintarLluviaTabla();
  const cs = CAMPANAS.filter((c) => DATA.some((r) => r.campana === c && r.ev.length));
  const n = (e, c) => DATA.filter((r) => r.campana === c && r.ev.includes(e)).length;
  const max = Math.max(1, ...EVENTOS.flatMap((e) => cs.map((c) => n(e, c))));
  $("#eventos").innerHTML = `<table class="eventos"><thead><tr><th></th>${cs.map((c) => `<th>${corta(c)}</th>`).join("")}</tr></thead><tbody>` +
    EVENTOS.map((e) => `<tr><th>${e}</th>${cs.map((c) => {
      const k = n(e, c), t = 24 + 20 * Math.sqrt(k / max);
      return `<td>${k ? `<button type="button" data-evento="${e}" data-c="${c}" aria-label="${e} en ${c}: ${k}" style="width:${t}px;height:${t}px">${k}</button>` : ""}</td>`;
    }).join("")}</tr>`).join("") + "</tbody></table>";
  $("#evento-detalle").innerHTML = "";

  const filas = [], sinPar = new Set();
  for (const e of EVENTOS) for (const [clase, g] of agrupar(DATA.filter((r) => r.rend != null && r.ev.includes(e)), (r) => r.clase)) {
    const testigos = new Set();
    const difs = g.map((r) => {
      const libres = DATA.filter((s) => s.clase === clase && s.campana === r.campana && s.rend != null && !s.ev.length);
      const sanos = wavg(libres);
      if (sanos) libres.forEach((s) => testigos.add(s.i));
      return sanos ? { ha: r.ha, d: r.rend / sanos - 1 } : null;
    }).filter(Boolean);
    if (difs.length) filas.push({ e, clase, base: g[0].base, n: difs.length, m: testigos.size, d: wavg(difs, "d") });
    else sinPar.add(`${e.toLowerCase()} en ${clase.toLowerCase()}`);
  }
  const firme = (f) => Math.min(f.n, f.m) >= MIN_COSECHAS;
  filas.sort((a, b) => firme(b) - firme(a) || a.d - b.d);
  $("#impacto").innerHTML = filas.length ? `<table class="simple"><thead><tr><th>Evento</th><th>Cultivo</th><th class="num">Diferencia</th><th class="num">Afectados</th><th class="num">Sin evento</th></tr></thead><tbody>` +
    filas.map((f) => `<tr class="${firme(f) ? "" : "pocos"}"><td>${f.e}</td><td>${muestra(f.base)}${esc(f.clase)}</td><td class="num d ${signo(f.d)}">${pct(f.d)}</td><td class="num">${f.n}</td><td class="num">${f.m}</td></tr>`).join("") + "</tbody></table>" +
      `<p class="nota">Atenuado: hay menos de ${MIN_COSECHAS} cosechas de un lado o del otro.</p>` +
      (sinPar.size ? `<p class="nota">Sin comparación posible, porque afectó a todos los lotes de ese cultivo: ${esc([...sinPar].join(", "))}.</p>` : "")
    : `<p class="aviso">No hay lotes sin evento en las mismas campañas para comparar.</p>`;
}

function detalleEvento(e, c) {
  const rs = DATA.filter((r) => r.campana === c && r.ev.includes(e));
  $$("[data-evento]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.evento === e && b.dataset.c === c)));
  $("#evento-detalle").innerHTML = `<h3>${e} en ${c}</h3><table class="simple"><thead><tr><th>Lote</th><th>Cultivo</th><th class="num">kg/ha</th></tr></thead><tbody>` +
    rs.map((r) => `<tr><td>${botonLote(r.lote, c)}</td><td>${muestra(r.base)}${esc(r.cultivo)}</td><td class="num">${fmt(r.rend)}</td></tr>`).join("") + "</tbody></table>";
}

// ---------- planilla ----------

function filasPlanilla() {
  const q = $("#p-buscar").value.trim().toLowerCase();
  return deTipo(DATA.filter((r) => (!E.pcampana || r.campana === E.pcampana) && (!E.cultivo || r.base === E.cultivo) && (!E.lote || r.lote === E.lote) &&
    (!q || [r.lote, "lote " + r.lote, r.campana, r.cultivo, r.ev.join(" ")].join(" ").toLowerCase().includes(q))), E.tipo);
}
function opciones(sel, lista, todos, valor, nombre = (x) => x) {
  $(sel).innerHTML = (todos ? `<option value="">${todos}</option>` : "") + lista.map((v) => `<option value="${esc(v)}">${esc(nombre(v))}</option>`).join("");
  $(sel).value = valor;
}
function pintarPlanilla() {
  const tipos = E.cultivo ? tiposDe(DATA.filter((r) => r.base === E.cultivo)) : [];
  if (E.tipo && !tipos.includes(E.tipo)) E.tipo = "";
  opciones("#p-campana", [...CAMPANAS].reverse(), "Todas", E.pcampana);
  opciones("#p-cultivo", [...new Set(DATA.map((r) => r.base))].sort(coll.compare), "Todos", E.cultivo);
  opciones("#p-tipo", tipos, "Todos", E.tipo, nombreTipo);
  opciones("#p-lote", LOTES, "Todos", E.lote);
  $("#p-tipo-l").hidden = !tipos.length;
  tablaPlanilla();
}
function tablaPlanilla() {
  const rs = filasPlanilla();
  $("#p-cuenta").textContent = rs.length ? plural(rs.length, "registro", "registros") : "Ningún registro coincide. Probá quitando un filtro.";
  $("#p-tabla tbody").innerHTML = rs.map((r) => `<tr><td>${botonLote(r.lote, r.campana)}</td><td>${esc(r.campana)}</td><td>${muestra(r.base)}${esc(r.cultivo || "Sin cultivo")}${r.ev.map((e) => `<em class="ev">${esc(e)}</em>`).join("")}</td><td class="num">${r.rend == null ? "" : fmt(r.rend)}</td><td class="num">${fmtHa(r.ha)}</td></tr>`).join("");
}
function descargar() {
  const c = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const n = (v) => (v == null ? "" : String(v).replace(".", ","));
  const txt = "\ufeff" + [["Lote", "Campaña", "Cultivo", "Rendimiento (kg/ha)", "Hectáreas (ha)", "Eventos"], ...filasPlanilla().map((r) => [r.lote, r.campana, r.cultivo, n(r.rend), n(r.ha), r.ev.join(", ")])]
    .map((f) => f.map(c).join(";")).join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([txt], { type: "text/csv;charset=utf-8" }));
  a.download = "rotaciones.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// ---------- ficha de lote ----------

let fichaLote = "";
function pintarFicha(lote, camp) {
  fichaLote = lote;
  const rs = DATA.filter((r) => r.lote === lote);
  const cs = CAMPANAS.filter((c) => rs.some((r) => r.campana === c)).reverse();
  const i = LOTES.indexOf(lote);
  const clases = [...agrupar(rs.filter((r) => r.rend != null), (r) => r.clase)].map(([k, g]) => {
    const comp = g.filter((r) => r.vsCamp != null);
    return { k, base: g[0].base, n: g.length, v: wavg(g), d: comp.length ? wavg(comp, "vsCamp") : null };
  }).sort((a, b) => b.n - a.n);

  $("#ficha-cuerpo").innerHTML =
    `<header><div><h2 id="ficha-titulo">Lote ${esc(lote)}</h2><p>${fmtHa(hectareas(rs.filter((r) => r.campana === cs[0])))} ha en ${cs[0]}</p></div>
      <div class="mover"><button type="button" data-ir="${esc(LOTES[i - 1] || "")}" ${i <= 0 ? "disabled" : ""} aria-label="Lote anterior">‹</button><button type="button" data-ir="${esc(LOTES[i + 1] || "")}" ${i >= LOTES.length - 1 ? "disabled" : ""} aria-label="Lote siguiente">›</button><button type="button" data-cerrar>Cerrar</button></div></header>` +
    (clases.length ? `<h3>Cómo rinde este lote</h3><table class="simple"><thead><tr><th>Cultivo</th><th class="num">kg/ha</th><th class="num">Frente al campo</th><th class="num">Cosechas</th></tr></thead><tbody>` +
      clases.map((f) => `<tr class="${f.n < MIN_COSECHAS ? "pocos" : ""}"><td>${muestra(f.base)}${esc(f.k)}</td><td class="num">${fmt(f.v)}</td><td class="num d ${f.d == null ? "" : signo(f.d)}">${f.d == null ? "–" : pct(f.d)}</td><td class="num">${f.n}</td></tr>`).join("") +
      `</tbody></table><p class="nota">Frente al campo: contra el promedio de ese cultivo en las mismas campañas.</p>` : `<p class="aviso">Este lote no tiene cosechas cargadas.</p>`) +
    `<h3>Historia</h3><ol class="historia">` + cs.map((c) => `<li class="${c === camp ? "sel" : ""}"><b>${corta(c)}</b><div>` +
      rs.filter((r) => r.campana === c).map((r) => `<p style="--c:${estiloCultivo(r.base)[0]}"><span>${esc(r.cultivo || "Sin cultivo")}` +
        (r.repite ? `<em>Repite ${esc(r.base.toLowerCase())}</em>` : "") + r.ev.map((e) => `<em class="ev">${esc(e)}</em>`).join("") + `</span>` +
        (r.rend != null ? `<span class="kg">${r.rend === 0 ? "Perdido" : fmt(r.rend)}${r.vsCamp != null ? `<small class="d ${signo(r.vsCamp)}">${pct(r.vsCamp)}</small>` : ""}</span>` : "") + `</p>`).join("") +
      "</div></li>").join("") + "</ol>";
}
function abrirFicha(lote, camp) {
  ocultarGlobo();
  pintarFicha(lote, camp);
  const d = $("#ficha");
  if (!d.open) { history.pushState({ ficha: true }, ""); d.showModal(); }
  d.scrollTop = 0;
  const li = camp && d.querySelector("li.sel");
  if (li && li.getBoundingClientRect().bottom > d.getBoundingClientRect().bottom) li.scrollIntoView({ block: "center" });
}

// ---------- globo de ayuda (solo con mouse) ----------

function mostrarGlobo(el, x, y) {
  const g = $("#globo");
  const rs = el.dataset.i ? [DATA[el.dataset.i]] : DATA.filter((r) => r.lote === el.dataset.lote && r.campana === el.dataset.camp);
  g.innerHTML = `<b>Lote ${esc(el.dataset.lote)}</b> ${esc(el.dataset.camp)}` + rs.map((r) =>
    `<p>${muestra(r.base)}${esc(r.cultivo || "Sin cultivo")}${r.rend != null ? `<strong>${fmt(r.rend)} kg/ha</strong>` : ""}${r.ev.length ? " " + esc(r.ev.join(", ")) : ""}</p>`).join("");
  g.hidden = false;
  const { width: w, height: h } = g.getBoundingClientRect();
  g.style.left = Math.max(8, Math.min(x + 14, innerWidth - w - 8)) + "px";
  g.style.top = (y + 18 + h > innerHeight ? y - h - 12 : y + 18) + "px";
}
const ocultarGlobo = () => { $("#globo").hidden = true; };

// ---------- navegación ----------

const PINTAR = { campo: () => { pintarCampana(); pintarMapa(); }, rindes: pintarRindes, rotacion: pintarRotacion, clima: pintarClima, planilla: pintarPlanilla };

function render() {
  if (!DATA.length) return;
  $$("[data-panel]").forEach((p) => { p.hidden = p.dataset.panel !== E.tab; });
  $$("[data-tab]").forEach((b) => (b.dataset.tab === E.tab ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current")));
  PINTAR[E.tab]();
  guardarVista();
}
// La vista queda en la dirección: se puede guardar o mandar por mensaje
function guardarVista() {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(E)) if (v && k !== "tab") q.set(k, v);
  history.replaceState(history.state, "", "#" + E.tab + "?" + q);
}
function leerDireccion() {
  const [tab, q] = location.hash.slice(1).split("?");
  if (PINTAR[tab]) E.tab = tab;
  for (const [k, v] of new URLSearchParams(q || "")) if (k in E && k !== "tab") E[k] = v;
}
function validarEstado() {
  if (!CAMPANAS.includes(E.campana)) E.campana = [...CAMPANAS].reverse().find((c) => DATA.some((r) => r.campana === c && r.rend != null)) || CAMPANAS.at(-1);
  if (!CAMPANAS.includes(E.pcampana)) E.pcampana = "";
  if (!LOTES.includes(E.lote)) E.lote = "";
  if (!DATA.some((r) => r.base === E.cultivo)) E.cultivo = "";
  if (E.modo !== "rinde") E.modo = "cultivo";
}
const cambiar = (x) => { Object.assign(E, x); render(); };

async function leer(url, encabezado = /^\s*"?Lote/i) {
  try {
    const r = await fetch(url + (url.includes("?") ? "&" : "?") + "t=" + Date.now(), { cache: "no-store" });
    const t = r.ok ? await r.text() : "";
    return encabezado.test(t.replace(/^\ufeff/, "")) ? t.replace(/^\ufeff/, "") : null;
  } catch { return null; }
}
function pintarAvisos() {
  const caja = $("#avisos-carga");
  caja.hidden = !AVISOS.length;
  caja.innerHTML = AVISOS.length ? `<summary>${plural(AVISOS.length, "dato para revisar", "datos para revisar")} en la planilla</summary><ul>` +
    AVISOS.slice(0, 50).map((a) => `<li><b>Fila ${a.fila}, lote ${esc(a.lote)}, ${esc(a.campana)}:</b> ${esc(a.texto)}</li>`).join("") +
    `</ul>${AVISOS.length > 50 ? `<p>Y ${AVISOS.length - 50} más.</p>` : ""}` : "";
}

async function cargar() {
  const boton = $("#recargar");
  boton.disabled = true;
  $("#origen").textContent = "Cargando datos";
  const vivo = CONFIG.sheetCsvUrl ? await leer(CONFIG.sheetCsvUrl) : null;
  const texto = vivo || await leer(CONFIG.fallbackCsv);
  boton.disabled = false;
  if (!texto) { $("#origen").textContent = "No se pudo leer la planilla. Revisá la conexión y tocá Actualizar."; return; }
  DATA = parsear(texto);
  preparar();
  validarEstado();
  opciones("#c-campana", [...CAMPANAS].reverse(), "", E.campana, (c) => "Campaña " + c);
  const hora = new Date().toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit", hour12: false });
  $("#origen").textContent = vivo ? `Planilla leída ${hora}` : "Sin conexión con la planilla: copia guardada";
  pintarAvisos();
  document.body.classList.add("listo");
  render();
  cargarLluvia();
}

function iniciar() {
  $("#titulo").textContent = document.title = CONFIG.titulo;
  leerDireccion();

  document.addEventListener("click", (ev) => {
    const t = (s) => ev.target.closest(s);
    let b;
    if ((b = t("[data-tab]"))) { cambiar({ tab: b.dataset.tab }); scrollTo(0, 0); }
    else if ((b = t("[data-ir]"))) pintarFicha(b.dataset.ir), $("#ficha").scrollTop = 0;
    else if (t("[data-cerrar]")) $("#ficha").close();
    else if ((b = t("[data-lote]"))) abrirFicha(b.dataset.lote, b.dataset.camp);
    else if ((b = t("[data-campana]"))) cambiar({ campana: b.dataset.campana });
    else if ((b = t("[data-modo]"))) cambiar({ modo: b.dataset.modo });
    else if ((b = t("[data-resalta]"))) { E.cultivo = E.cultivo === b.dataset.resalta ? "" : b.dataset.resalta; E.tipo = ""; if (E.modo === "rinde") pintarMapa(); else resaltar(); guardarVista(); }
    else if ((b = t("[data-cultivo]"))) cambiar({ cultivo: b.dataset.cultivo, tipo: "" });
    else if ((b = t("[data-evento]"))) detalleEvento(b.dataset.evento, b.dataset.c);
  });

  const mover = (d) => { const c = CAMPANAS[CAMPANAS.indexOf(E.campana) + d]; if (c) cambiar({ campana: c }); };
  $("#c-prev").onclick = () => mover(-1);
  $("#c-next").onclick = () => mover(1);
  $("#c-campana").onchange = (e) => cambiar({ campana: e.target.value });
  $("#p-campana").onchange = (e) => cambiar({ pcampana: e.target.value });
  $("#p-cultivo").onchange = (e) => cambiar({ cultivo: e.target.value, tipo: "" });
  $("#p-tipo").onchange = (e) => cambiar({ tipo: e.target.value });
  $("#r-tipo").onchange = (e) => cambiar({ tipo: e.target.value });
  $("#p-lote").onchange = (e) => cambiar({ lote: e.target.value });
  $("#p-buscar").oninput = tablaPlanilla;
  $("#p-limpiar").onclick = () => { $("#p-buscar").value = ""; cambiar({ pcampana: "", cultivo: "", tipo: "", lote: "" }); };
  $("#p-bajar").onclick = descargar;
  $("#recargar").onclick = cargar;

  // La ficha se cierra tocando afuera, con Escape o con el botón Atrás del celular
  const ficha = $("#ficha");
  ficha.addEventListener("click", (e) => { if (e.target === ficha) ficha.close(); });
  ficha.addEventListener("close", () => { if (history.state?.ficha) history.back(); });
  addEventListener("popstate", () => { if (ficha.open) ficha.close(); });

  if (matchMedia("(hover: hover)").matches) {
    document.addEventListener("mousemove", (e) => {
      const el = e.target.closest?.(".celda, .puntos circle[data-lote]");
      el ? mostrarGlobo(el, e.clientX, e.clientY) : ocultarGlobo();
    });
  }
  new ResizeObserver(() => { if (E.tab === "rindes") pintarPuntos(); }).observe($("#puntos"));
  cargar();
}

document.addEventListener("DOMContentLoaded", iniciar);
