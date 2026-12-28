// Tablero Las 2 N: lee la pestaña "Tabla" publicada desde Google Sheets (o la copia local data.csv).

const $ = (sel) => document.querySelector(sel);
const coll = new Intl.Collator("es", { numeric: true, sensitivity: "base" });
const PALETA = ["#24513a", "#c8962e", "#7a4b2a", "#3e7c91", "#a4482a", "#6e5a8e", "#7f9a6b", "#d98c3f"];

// Estilo de los gráficos y mezcla de colores para el mapa del campo
if (typeof Chart !== "undefined") {
  Chart.defaults.font.family = "'Hanken Grotesk', system-ui, sans-serif";
  Chart.defaults.color = "#56635a";
  Chart.defaults.borderColor = "#dde1d8";
}
const PAPEL = [241, 242, 236];
const VERDE = [36, 81, 58];
const OXIDO_RGB = [164, 72, 42];
const mezcla = (a, b, t) => `rgb(${a.map((x, i) => Math.round(x + (b[i] - x) * t)).join(",")})`;
const EVENTOS = ["Granizo", "Seca", "Ramularia", "Helada", "Viento"];
const charts = {};
let DATA = [];

// ---------- utilidades ----------

const fmt = (n, d = 0) =>
  n == null || !Number.isFinite(n)
    ? "–"
    : n.toLocaleString("es-AR", { minimumFractionDigits: d, maximumFractionDigits: d });

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// Acepta "22,5" (coma decimal) y "22.5" (punto decimal)
function num(s) {
  if (s == null) return null;
  let t = String(s).trim();
  if (!t) return null;
  if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

// Cultivo principal a partir del texto de la planilla
function cultivoBase(c) {
  if (!c) return "Sin cultivo";
  if (/^soja/i.test(c)) return "Soja";
  if (/^maíz/i.test(c)) return "Maíz";
  if (/^avena/i.test(c)) return "Avena";
  if (/^vicia/i.test(c)) return "Vicia";
  if (/^trigo/i.test(c)) return "Trigo";
  if (/^cebada/i.test(c)) return "Cebada";
  if (/^sorgo/i.test(c)) return "Sorgo forrajero";
  if (/^girasol/i.test(c)) return "Girasol";
  if (/^ryegrass/i.test(c)) return "Ryegrass";
  if (/^remolacha/i.test(c)) return "Remolacha forrajera";
  return c.split(" (")[0];
}

// ---------- datos ----------

function parsear(texto) {
  const filas = Papa.parse(texto.trim(), { skipEmptyLines: true }).data;
  return filas
    .slice(1) // encabezado
    .filter((f) => f[0] && String(f[0]).trim())
    .map((f) => {
      const cultivo = (f[2] || "").trim();
      return {
        lote: String(f[0]).trim(),
        campana: (f[1] || "").trim(),
        cultivo,
        base: cultivoBase(cultivo),
        rend: num(f[3]),
        ha: num(f[4]),
        ev: (f[5] || "").split(",").map((s) => s.trim()).filter(Boolean),
      };
    });
}

// Promedio ponderado por hectárea (solo filas con rendimiento)
function wavg(rs) {
  let s = 0, h = 0;
  for (const r of rs) if (r.rend != null && r.ha != null) { s += r.rend * r.ha; h += r.ha; }
  return h ? s / h : null;
}

// Hectáreas únicas por lote y campaña (cada cultivo repite la superficie del lote)
function hectareas(rs) {
  const vistos = new Set();
  let t = 0;
  for (const r of rs) {
    const k = r.lote + "|" + r.campana + "|" + r.ha;
    if (r.ha != null && !vistos.has(k)) { vistos.add(k); t += r.ha; }
  }
  return t;
}

// ---------- filtros ----------

function valoresUnicos(campo) {
  return [...new Set(DATA.map((r) => r[campo]))].filter(Boolean);
}

function poblarFiltros() {
  const cam = valoresUnicos("campana").sort();
  const bases = valoresUnicos("base").sort(coll.compare);
  const lotes = valoresUnicos("lote").sort(coll.compare);

  const opts = (el, lista, todos, previo) => {
    el.innerHTML = [`<option value="${todos}">${todos === "Todas" ? "Todas" : "Todos"}</option>`]
      .concat(lista.map((v) => `<option value="${esc(v)}">${esc(v)}</option>`))
      .join("");
    if (previo && [...el.options].some((o) => o.value === previo)) el.value = previo;
  };
  opts($("#f-campana"), cam, "Todas", $("#f-campana").value);
  opts($("#f-cultivo"), bases, "Todos", $("#f-cultivo").value);
  poblarTipos();
  opts($("#f-lote"), lotes, "Todos", $("#f-lote").value);

  // Cultivo del mapa de calor: sin opción "Todos", con Soja por defecto
  const hm = $("#hm-cultivo");
  const previoHm = hm.value;
  hm.innerHTML = bases.map((v) => `<option value="${esc(v)}">${esc(v)}</option>`).join("");
  hm.value = previoHm && bases.includes(previoHm) ? previoHm : (bases.includes("Soja") ? "Soja" : bases[0]);
}

// Segundo filtro: variedades del cultivo principal elegido (ej. tipos de avena)
function poblarTipos() {
  const base = $("#f-cultivo").value;
  const el = $("#f-tipo");
  const lbl = $("#lbl-tipo");
  const previo = el.value;
  const tipos = base === "Todos"
    ? []
    : [...new Set(DATA.filter((r) => r.base === base).map((r) => r.cultivo))].filter(Boolean).sort(coll.compare);
  if (tipos.length < 2) {
    lbl.hidden = true;
    el.innerHTML = "";
    return;
  }
  el.innerHTML = [`<option value="Todos">Todos</option>`]
    .concat(tipos.map((v) => `<option value="${esc(v)}">${esc(v)}</option>`))
    .join("");
  if (previo && tipos.includes(previo)) el.value = previo;
  lbl.hidden = false;
}

function filtrar(conCultivo = true) {
  const c = $("#f-campana").value;
  const b = $("#f-cultivo").value;
  const l = $("#f-lote").value;
  const t = $("#lbl-tipo").hidden ? "Todos" : $("#f-tipo").value;
  return DATA.filter(
    (r) =>
      (c === "Todas" || r.campana === c) &&
      (!conCultivo || b === "Todos" || r.base === b) &&
      (!conCultivo || t === "Todos" || r.cultivo === t) &&
      (l === "Todos" || r.lote === l)
  );
}

// ---------- KPIs ----------

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Cuenta desde el valor anterior hasta el nuevo: el tablero responde a cada filtro
function animar(el, valor, d = 0) {
  const previo = el.dataset.v ? Number(el.dataset.v) : NaN;
  if (valor == null || !Number.isFinite(valor)) { el.textContent = "–"; el.dataset.v = ""; return; }
  el.dataset.v = valor;
  if (reduceMotion || !Number.isFinite(previo)) { el.textContent = fmt(valor, d); return; }
  const t0 = performance.now();
  const paso = (t) => {
    const p = Math.min(1, (t - t0) / 450);
    const e = 1 - Math.pow(1 - p, 3);
    el.textContent = fmt(previo + (valor - previo) * e, d);
    if (p < 1) requestAnimationFrame(paso);
  };
  requestAnimationFrame(paso);
}

function kpis(rs) {
  animar($("#k-lotes"), new Set(rs.map((r) => r.lote)).size);
  animar($("#k-ha"), hectareas(rs), 1);
  const prom = wavg(rs);
  const kr = $("#k-rend");
  if (prom == null) { kr.textContent = "Sin datos"; kr.dataset.v = ""; } else animar(kr, prom);
  animar($("#k-ev"), rs.reduce((a, r) => a + r.ev.length, 0));
  deltaRend(prom);
}

// Cuánto se aleja el rendimiento filtrado del promedio histórico del cultivo elegido
function deltaRend(prom) {
  const el = $("#k-delta");
  const b = $("#f-cultivo").value;
  if (prom == null || b === "Todos") { el.textContent = ""; el.className = "delta"; return; }
  const ref = wavg(DATA.filter((r) => r.base === b && r.rend != null));
  if (ref == null) { el.textContent = ""; return; }
  const d = (prom / ref - 1) * 100;
  el.textContent = `${d >= 0 ? "+" : ""}${fmt(d, 1)} % frente al promedio histórico de ${b}`;
  el.className = "delta " + (d >= 0 ? "pos" : "neg");
}

// ---------- gráficos ----------

function dibujar(id, config) {
  if (charts[id]) charts[id].destroy();
  charts[id] = new Chart($("#" + id), config);
}

function graficoCampanas(rs) {
  const campanas = valoresUnicos("campana").sort();
  const conRend = rs.filter((r) => r.rend != null);
  const cuenta = {};
  for (const r of conRend) cuenta[r.base] = (cuenta[r.base] || 0) + 1;
  const bases = Object.keys(cuenta).sort((a, b) => cuenta[b] - cuenta[a]).slice(0, 6);

  const datasets = bases.map((base, i) => ({
    label: base,
    data: campanas.map((c) => {
      const v = wavg(conRend.filter((r) => r.campana === c && r.base === base));
      return v == null ? null : Math.round(v);
    }),
    borderColor: PALETA[i % PALETA.length],
    backgroundColor: PALETA[i % PALETA.length],
    tension: 0.2,
    borderWidth: 2,
    pointRadius: 2.5,
    spanGaps: true,
  }));

  const actual = $("#f-campana").value;
  dibujar("c-campana", {
    type: "line",
    data: { labels: campanas, datasets },
    options: {
      maintainAspectRatio: false,
      interaction: { mode: "index", intersect: false },
      onHover: (e, els) => { e.native.target.style.cursor = els.length ? "pointer" : "default"; },
      onClick: (e, els) => {
        if (!els.length) return;
        const c = campanas[els[0].index];
        setFiltro("#f-campana", actual === c ? "Todas" : c);
      },
      plugins: {
        legend: { position: "bottom" },
        tooltip: { callbacks: { label: (ctx) => ctx.parsed.y == null ? null : `${ctx.dataset.label}: ${fmt(ctx.parsed.y)} kg/ha` } },
      },
      scales: { y: { title: { display: true, text: "kg/ha" }, beginAtZero: true } },
    },
  });
}

function graficoLotes(rs) {
  const base = $("#f-cultivo").value === "Todos" ? "Soja" : $("#f-cultivo").value;
  const grupos = {};
  for (const r of rs) if (r.base === base && r.rend != null) (grupos[r.lote] ||= []).push(r);
  const filas = Object.entries(grupos)
    .map(([lote, arr]) => ({ lote, v: wavg(arr), ha: hectareas(arr), n: arr.filter((r) => r.rend != null).length }))
    .filter((x) => x.v != null)
    .sort((a, b) => b.v - a.v);

  const sel = $("#f-lote").value;
  dibujar("c-lotes", {
    type: "bar",
    data: {
      labels: filas.map((f) => "Lote " + f.lote),
      datasets: [{
        label: `Rendimiento de ${base} (kg/ha)`,
        data: filas.map((f) => Math.round(f.v)),
        backgroundColor: filas.map((f) => (f.lote === sel ? "#c8962e" : "#7fa389")),
        borderRadius: 3,
        barPercentage: 0.78,
        categoryPercentage: 0.86,
      }],
    },
    options: {
      indexAxis: "y",
      maintainAspectRatio: false,
      onHover: (e, els) => { e.native.target.style.cursor = els.length ? "pointer" : "default"; },
      onClick: (e, els) => {
        if (!els.length) return;
        const f = filas[els[0].index];
        setFiltro("#f-lote", f.lote === sel ? "Todos" : f.lote);
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (ctx) => {
              const f = filas[ctx.dataIndex];
              return [`${fmt(f.v)} kg/ha`, `${fmt(f.ha, 1)} ha · ${f.n} registros`];
            },
          },
        },
      },
      scales: {
        x: { beginAtZero: true, grid: { color: "#e4e8df" }, title: { display: true, text: "kg/ha" } },
        y: { grid: { display: false }, ticks: { font: { size: 12 }, autoSkip: false } },
      },
    },
  });
}

function graficoEventos(rs) {
  const campanas = [...new Set(rs.map((r) => r.campana))].sort();
  const datasets = EVENTOS.map((ev, i) => ({
    label: ev,
    data: campanas.map((c) => rs.filter((r) => r.campana === c && r.ev.includes(ev)).length),
    backgroundColor: PALETA[i % PALETA.length],
  }));
  dibujar("c-eventos", {
    type: "bar",
    data: { labels: campanas, datasets },
    options: {
      maintainAspectRatio: false,
      plugins: { legend: { position: "bottom" } },
      scales: { x: { stacked: true }, y: { stacked: true, beginAtZero: true, title: { display: true, text: "Registros" } } },
    },
  });
}

// ---------- mapa de calor ----------

function mapaCalor() {
  const cultivo = $("#hm-cultivo").value;
  const c = $("#f-campana").value;
  const l = $("#f-lote").value;
  const base = DATA.filter((r) => r.base === cultivo && (l === "Todos" || r.lote === l) && (c === "Todas" || r.campana === c));
  const lotes = [...new Set(base.map((r) => r.lote))].sort(coll.compare);
  const campanas = (c === "Todas" ? valoresUnicos("campana") : [c]).sort();

  const celdas = {};
  let min = Infinity, max = -Infinity;
  for (const lote of lotes) for (const camp of campanas) {
    const v = wavg(base.filter((r) => r.lote === lote && r.campana === camp));
    celdas[lote + "|" + camp] = v;
    if (v != null) { min = Math.min(min, v); max = Math.max(max, v); }
  }

  // Color según el desvío frente al promedio del cultivo: verde arriba, óxido abajo, papel en el medio
  const promedio = wavg(DATA.filter((r) => r.base === cultivo));
  const color = (v) => {
    if (v == null || !promedio) return "";
    const t = Math.max(-1, Math.min(1, (v / promedio - 1) / 0.5));
    const fondo = t >= 0 ? mezcla(PAPEL, VERDE, t) : mezcla(PAPEL, OXIDO_RGB, -t);
    const texto = Math.abs(t) > 0.6 ? "#ffffff" : "#13201a";
    return `background:${fondo};color:${texto}`;
  };

  const cab = "<tr><th class='lote'>Lote</th>" + campanas.map((x) => `<th>${esc(x)}</th>`).join("") + "</tr>";
  const cuerpo = lotes.map((lote) =>
    "<tr><td class='lote'><button type='button' class='enlace' data-lote='" + esc(lote) + "'>" + esc(lote) + "</button></td>" +
    campanas.map((camp) => {
      const v = celdas[lote + "|" + camp];
      return `<td style="${color(v)}"><button type="button" class="celda-btn" data-lote="${esc(lote)}" data-camp="${esc(camp)}" aria-label="Lote ${esc(lote)}, ${esc(camp)}: ${v == null ? "sin rendimiento" : fmt(v) + " kg/ha"}">${v == null ? "" : fmt(v)}</button></td>`;
    }).join("") + "</tr>"
  ).join("");

  $("#heatmap").innerHTML = lotes.length
    ? `<table class="heatmap"><thead>${cab}</thead><tbody>${cuerpo}</tbody></table>`
    : "<p class='nota'>No hay datos de ese cultivo con los filtros actuales.</p>";
}

// ---------- tablas ----------

function tablaImpacto() {
  const rs = filtrar(false).filter((r) => r.rend != null);
  const bases = [...new Set(rs.map((r) => r.base))].sort(coll.compare);
  const filas = [];
  for (const b of bases) {
    const con = rs.filter((r) => r.base === b && r.ev.length > 0);
    const sin = rs.filter((r) => r.base === b && r.ev.length === 0);
    if (con.length < 5 || sin.length < 5) continue;
    const pc = con.reduce((a, r) => a + r.rend, 0) / con.length;
    const ps = sin.reduce((a, r) => a + r.rend, 0) / sin.length;
    filas.push({ b, pc, ps, dif: (pc - ps) / ps * 100, n1: con.length, n2: sin.length });
  }
  $("#impacto").innerHTML = filas.length
    ? `<table><thead><tr><th>Cultivo</th><th class="num">Con evento</th><th class="num">Sin evento</th><th class="num">Diferencia</th></tr></thead><tbody>` +
      filas.map((f) => `<tr><td>${esc(f.b)}</td><td class="num">${fmt(f.pc)} <small>(${f.n1})</small></td><td class="num">${fmt(f.ps)} <small>(${f.n2})</small></td><td class="num ${f.dif >= 0 ? "pos" : "neg"}">${f.dif >= 0 ? "+" : ""}${fmt(f.dif, 1)} %</td></tr>`).join("") +
      "</tbody></table>"
    : "<p class='nota'>Sin cultivos con datos suficientes con los filtros actuales.</p>";
}

function tablaCultivo(rs) {
  const grupos = {};
  for (const r of rs) (grupos[r.base] ||= []).push(r);
  const filas = Object.entries(grupos)
    .map(([b, arr]) => ({ b, reg: arr.filter((r) => r.rend != null).length, v: wavg(arr), ha: hectareas(arr) }))
    .filter((f) => f.reg > 0)
    .sort((a, b) => (b.v ?? 0) - (a.v ?? 0));
  $("#tabla-cultivo").innerHTML = filas.length
    ? `<table><thead><tr><th>Cultivo</th><th class="num">Registros</th><th class="num">kg/ha</th><th class="num">Hectáreas</th></tr></thead><tbody>` +
      filas.map((f) => `<tr><td>${esc(f.b)}</td><td class="num">${fmt(f.reg)}</td><td class="num">${fmt(f.v)}</td><td class="num">${fmt(f.ha, 1)}</td></tr>`).join("") +
      "</tbody></table>"
    : "<p class='nota'>Sin rendimientos con los filtros actuales.</p>";
}

function tablaDetalle(rs) {
  const q = $("#buscar").value.trim().toLowerCase();
  const visibles = q
    ? rs.filter((r) => [r.lote, r.campana, r.cultivo, r.ev.join(" ")].join(" ").toLowerCase().includes(q))
    : rs;
  $("#detalle tbody").innerHTML = visibles.map((r) =>
    `<tr><td>${esc(r.lote)}</td><td>${esc(r.campana)}</td><td>${esc(r.cultivo)}</td>` +
    `<td class="num">${r.rend == null ? "" : fmt(r.rend)}</td><td class="num">${r.ha == null ? "" : fmt(r.ha, 1)}</td>` +
    `<td>${esc(r.ev.join(", "))}</td></tr>`
  ).join("");
}

// ---------- render ----------

// ---------- análisis agronómico ----------

const NO_ROTA = ["Pastura", "Campo natural", "Sin cultivo"];

function poblarAnalisis() {
  const bases = valoresUnicos("base").sort(coll.compare);
  const lotes = valoresUnicos("lote").sort(coll.compare);
  const setSel = (el, lista, previo, def) => {
    el.innerHTML = lista.map((v) => `<option value="${esc(v)}">${esc(v)}</option>`).join("");
    el.value = previo && lista.includes(previo) ? previo : def;
  };
  const fl = $("#f-lote").value;
  setSel($("#an-lote"), lotes, fl !== "Todos" ? fl : $("#an-lote").value, lotes[0]);
  setSel($("#an-cultivo"), bases, $("#an-cultivo").value, bases.includes("Soja") ? "Soja" : bases[0]);
}

function analisis() {
  historialLote();
  antecesor();
  desvios();
}

function historialLote() {
  const lote = $("#an-lote").value;
  const rs = DATA.filter((r) => r.lote === lote);
  if (!rs.length) {
    $("#historial").innerHTML = "<p class='nota'>Sin datos para este lote.</p>";
    return;
  }
  const campanas = [...new Set(rs.map((r) => r.campana))].sort();
  let previos = new Set();
  const filas = campanas.map((c) => {
    const del = rs.filter((r) => r.campana === c);
    const bases = [...new Set(del.map((r) => r.base))];
    const repite = bases.filter((b) => previos.has(b) && !NO_ROTA.includes(b));
    previos = new Set(bases);
    return { c, bases, v: wavg(del), repite };
  });
  $("#historial").innerHTML =
    `<table><thead><tr><th>Campaña</th><th>Cultivos</th><th class="num">kg/ha</th><th>Alerta</th></tr></thead><tbody>` +
    filas.map((f) =>
      `<tr><td>${esc(f.c)}</td><td>${esc(f.bases.join(" + "))}</td><td class="num">${fmt(f.v)}</td>` +
      `<td>${f.repite.length ? "Repite " + esc(f.repite.join(", ")) : ""}</td></tr>`
    ).join("") +
    "</tbody></table>";
}

function antecesor() {
  const target = $("#an-cultivo").value;
  const grupos = {};
  const porLote = {};
  for (const r of DATA) (porLote[r.lote] ||= []).push(r);
  for (const lote in porLote) {
    const rs = porLote[lote];
    const campanas = [...new Set(rs.map((r) => r.campana))].sort();
    const cultivosPor = {};
    for (const r of rs) (cultivosPor[r.campana] ||= new Set()).add(r.cultivo);
    campanas.forEach((c, i) => {
      if (i === 0) return;
      const prev = [...cultivosPor[campanas[i - 1]]];
      for (const r of rs) {
        if (r.campana !== c || r.base !== target || r.rend == null) continue;
        for (const p of prev) (grupos[p] ||= []).push(r);
      }
    });
  }
  const filas = Object.entries(grupos)
    .map(([p, arr]) => ({ p, n: arr.length, v: wavg(arr) }))
    .filter((f) => f.v != null)
    .sort((a, b) => b.v - a.v);
  $("#antecesor").innerHTML = filas.length
    ? `<table><thead><tr><th>Antecesor</th><th class="num">Registros</th><th class="num">kg/ha</th></tr></thead><tbody>` +
      filas.map((f) => `<tr><td>${esc(f.p)}</td><td class="num">${fmt(f.n)}</td><td class="num">${fmt(f.v)}</td></tr>`).join("") +
      "</tbody></table>"
    : "<p class='nota'>Sin datos suficientes para este cultivo.</p>";
}

function desvios() {
  const target = $("#an-cultivo").value;
  const todos = DATA.filter((r) => r.base === target && r.rend != null);
  const prom = wavg(todos);
  const c = $("#f-campana").value;
  const l = $("#f-lote").value;
  const filas = todos
    .filter((r) => (c === "Todas" || r.campana === c) && (l === "Todos" || r.lote === l))
    .map((r) => ({ ...r, dev: prom ? ((r.rend - prom) / prom) * 100 : null }))
    .sort((a, b) => (a.dev ?? 0) - (b.dev ?? 0));
  const cab = `<p class="nota">Promedio histórico de ${esc(target)}: ${fmt(prom)} kg/ha (${fmt(todos.length)} registros).</p>`;
  $("#desvio").innerHTML = cab + (filas.length
    ? `<div class="tabla-scroll"><table><thead><tr><th>Lote</th><th>Campaña</th><th>Cultivo</th><th class="num">kg/ha</th><th class="num">Desvío</th></tr></thead><tbody>` +
      filas.map((f) => `<tr><td>${esc(f.lote)}</td><td>${esc(f.campana)}</td><td>${esc(f.cultivo)}</td><td class="num">${fmt(f.rend)}</td><td class="num">${fmt(f.dev, 1)}%</td></tr>`).join("") +
      "</tbody></table></div>"
    : "<p class='nota'>Sin registros con los filtros actuales.</p>");
}

// ---------- pastura y pastoreo ----------

const SIN_CULTIVO = ["Pastura", "Campo natural", "Sin cultivo"];

function pasturaYPastoreo() {
  const porLote = {};
  for (const r of DATA) (porLote[r.lote] ||= []).push(r);

  const filasLotes = [];
  const despuesPastura = {};
  const pastoreo = [];

  for (const lote in porLote) {
    const rs = porLote[lote];
    const campanas = [...new Set(rs.map((r) => r.campana))].sort();
    const porCamp = {};
    for (const r of rs) (porCamp[r.campana] ||= []).push(r);

    const campPastura = campanas.filter((c) => porCamp[c].some((r) => r.base === "Pastura")).length;
    const campCultivo = campanas.filter((c) => porCamp[c].some((r) => !SIN_CULTIVO.includes(r.base))).length;
    filasLotes.push({ lote, campPastura, campCultivo });

    campanas.forEach((c, i) => {
      if (i === 0) return;
      const previas = porCamp[campanas[i - 1]];
      const actuales = porCamp[c];
      const vienePastura = previas.some((r) => r.base === "Pastura");
      for (const cur of actuales) {
        if (cur.rend == null || SIN_CULTIVO.includes(cur.base)) continue;
        // Cultivos "sobre avena … pastoreada" se sembraron sobre la avena de la misma campaña
        const pastoreada = /sobre avena.*pastore/i.test(cur.cultivo)
          ? actuales.filter((a) => a.base === "Avena" && a.rend == null)
          : [];
        if (vienePastura) {
          const cadena = pastoreada.length ? pastoreada[0].cultivo + " → " + cur.cultivo : cur.cultivo;
          (despuesPastura["Pastura → " + cadena] ||= []).push(cur);
        }
        for (const a of pastoreada) {
          pastoreo.push({ lote, campana: cur.campana, avena: a.cultivo, sig: cur.cultivo, rend: cur.rend, ha: cur.ha });
        }
        for (const prev of previas) {
          if (prev.base === "Avena" && prev.rend == null) {
            pastoreo.push({ lote, campana: cur.campana, avena: prev.cultivo, sig: cur.cultivo, rend: cur.rend, ha: cur.ha });
          }
        }
      }
    });
  }

  // Pastura y campañas por lote
  filasLotes.sort((a, b) => coll.compare(a.lote, b.lote));
  $("#pastura-lotes").innerHTML =
    `<table><thead><tr><th>Lote</th><th class="num">Campañas en pastura</th><th class="num">Campañas con cultivo</th></tr></thead><tbody>` +
    filasLotes.map((f) => `<tr><td>${esc(f.lote)}</td><td class="num">${fmt(f.campPastura)}</td><td class="num">${fmt(f.campCultivo)}</td></tr>`).join("") +
    "</tbody></table>";

  // Cultivos después de pastura
  const filasDespues = Object.entries(despuesPastura)
    .map(([nombre, arr]) => ({ nombre, n: arr.length, v: wavg(arr) }))
    .sort((a, b) => (b.v ?? 0) - (a.v ?? 0));
  $("#pastura-despues").innerHTML = filasDespues.length
    ? `<table><thead><tr><th>Cultivo después de pastura</th><th class="num">Registros</th><th class="num">kg/ha</th></tr></thead><tbody>` +
      filasDespues.map((f) => `<tr><td>${esc(f.nombre)}</td><td class="num">${fmt(f.n)}</td><td class="num">${fmt(f.v)}</td></tr>`).join("") +
      "</tbody></table>"
    : "<p class='nota'>Sin cultivos cosechados después de pastura.</p>";

  // Combinaciones avena pastoreada → cultivo siguiente
  const combos = {};
  for (const p of pastoreo) (combos[p.avena + " → " + p.sig] ||= []).push(p);
  const filasComb = Object.entries(combos)
    .map(([k, arr]) => ({ k, n: arr.length, v: wavg(arr), arr }))
    .sort((a, b) => (b.v ?? 0) - (a.v ?? 0));
  $("#pastoreo-avena").innerHTML = filasComb.length
    ? `<table><thead><tr><th>Combinación</th><th class="num">Registros</th><th class="num">kg/ha</th></tr></thead><tbody>` +
      filasComb.map((f) => `<tr><td>${esc(f.k)}</td><td class="num">${fmt(f.n)}</td><td class="num">${fmt(f.v)}</td></tr>`).join("") +
      "</tbody></table>" +
      `<h3 class="sub-h">Detalle por lote y campaña</h3><div class="tabla-scroll"><table><thead><tr><th>Lote</th><th>Campaña</th><th>Avena pastoreada</th><th>Cultivo siguiente</th><th class="num">kg/ha</th></tr></thead><tbody>` +
      pastoreo.sort((a, b) => coll.compare(a.lote, b.lote) || a.campana.localeCompare(b.campana))
        .map((p) => `<tr><td>${esc(p.lote)}</td><td>${esc(p.campana)}</td><td>${esc(p.avena)}</td><td>${esc(p.sig)}</td><td class="num">${fmt(p.rend)}</td></tr>`).join("") +
      "</tbody></table></div>"
    : "<p class='nota'>Sin avenas pastoreadas registradas.</p>";
}

// Cambia un filtro desde un gráfico, una tabla o un chip
function setFiltro(sel, valor) {
  $(sel).value = valor;
  if (sel === "#f-cultivo") poblarTipos();
  render();
}

// Chips con los filtros activos: cada uno se puede quitar con un toque
function pintarActivos() {
  const items = [];
  if ($("#f-campana").value !== "Todas") items.push(["#f-campana", "Campaña " + $("#f-campana").value, "Todas"]);
  if ($("#f-cultivo").value !== "Todos") items.push(["#f-cultivo", $("#f-cultivo").value, "Todos"]);
  if (!$("#lbl-tipo").hidden && $("#f-tipo").value !== "Todos") items.push(["#f-tipo", $("#f-tipo").value, "Todos"]);
  if ($("#f-lote").value !== "Todos") items.push(["#f-lote", "Lote " + $("#f-lote").value, "Todos"]);
  $("#activos").innerHTML = items.length
    ? items.map(([sel, texto, def]) =>
        `<button type="button" class="chip" data-reset="${sel}" data-default="${def}" aria-label="Quitar filtro ${esc(texto)}">${esc(texto)} <span aria-hidden="true">×</span></button>`
      ).join("") + `<button type="button" class="enlace" data-reset-all>Quitar todos</button>`
    : `<p class="nota">Sin filtros: se ven todos los registros. Tocá una barra, un punto o una celda del mapa para filtrar.</p>`;
}

// Ficha de una celda del mapa: los registros de ese lote en esa campaña
function mostrarFicha(lote, camp) {
  const el = $("#ficha");
  const rs = DATA.filter((r) => r.lote === lote && r.campana === camp);
  if (!rs.length) { el.hidden = true; el.innerHTML = ""; return; }
  // Un solo cultivo: su rendimiento. Doble cultivo: cada uno por separado, sin promediar entre ellos
  const doble = rs.length > 1;
  const v = doble ? null : wavg(rs);
  el.innerHTML =
    `<div class="ficha-cab"><div><span class="ficha-titulo">Lote ${esc(lote)} · ${esc(camp)}</span>` +
    `<strong>${doble ? "Doble cultivo" : (v == null ? "Sin rendimiento" : fmt(v) + " kg/ha")}</strong>` +
    `<span class="ficha-titulo">${doble ? "Se cosechó un cultivo y se sembró otro en la misma campaña. Cada uno se muestra aparte." : "Un cultivo en esta campaña"}</span></div>` +
    `<button type="button" class="secundario" data-ver-lote="${esc(lote)}">Ver todo el lote</button></div>` +
    "<ul>" + rs.map((r) =>
      `<li><span>${esc(r.cultivo)}</span><span class="num">${r.rend == null ? "sin cosecha" : fmt(r.rend) + " kg/ha"}</span>` +
      `<span class="num">${r.ha == null ? "" : fmt(r.ha, 1) + " ha"}</span>` +
      (r.ev.length ? `<em>${esc(r.ev.join(", "))}</em>` : "") + "</li>"
    ).join("") + "</ul>";
  el.hidden = false;
}

function render() {
  const rs = filtrar(true);
  pintarActivos();
  $("#ficha").hidden = true;
  pasturaYPastoreo();
  poblarAnalisis();
  analisis();
  kpis(rs);
  graficoCampanas(filtrar(true));
  graficoLotes(filtrar(true));
  graficoEventos(filtrar(true));
  mapaCalor();
  tablaImpacto();
  tablaCultivo(rs);
  tablaDetalle(rs);
}

// ---------- carga ----------

async function cargar() {
  $("#origen").textContent = "Cargando datos…";
  let texto = null;
  let origen = "";

  const url = CONFIG.sheetCsvUrl;
  if (url && !url.startsWith("PEGAR")) {
    try {
      const r = await fetch(url + (url.includes("?") ? "&" : "?") + "t=" + Date.now(), { cache: "no-store" });
      const t = r.ok ? await r.text() : "";
      if (t && !t.trim().startsWith("<") && /^\s*"?Lote/i.test(t)) {
        texto = t;
        origen = "Google Sheet · en vivo";
      }
    } catch (e) { /* pasa al respaldo */ }
  }

  if (!texto) {
    try {
      const r = await fetch(CONFIG.fallbackCsv + "?t=" + Date.now(), { cache: "no-store" });
      texto = await r.text();
      origen = "Copia local (data.csv)";
    } catch (e) {
      $("#origen").textContent = "No se pudieron cargar los datos";
      return;
    }
  }

  DATA = parsear(texto);
  poblarFiltros();
  render();
  $("#origen").textContent = `${origen} · ${new Date().toLocaleString("es-AR")}`;
}

// ---------- eventos ----------

function mostrarPestana(id) {
  document.querySelectorAll(".pestanas button").forEach((b) => {
    const on = b.dataset.tab === id;
    b.classList.toggle("activa", on);
    b.setAttribute("aria-selected", String(on));
  });
  document.querySelectorAll("[data-panel]").forEach((p) => { p.hidden = p.dataset.panel !== id; });
  Object.values(charts).forEach((c) => c.resize());
}

function iniciar() {
  $("#titulo").textContent = CONFIG.titulo;
  $("#f-cultivo").addEventListener("change", () => { poblarTipos(); render(); });
  for (const id of ["#f-campana", "#f-tipo", "#f-lote"]) $(id).addEventListener("change", render);
  $("#hm-cultivo").addEventListener("change", mapaCalor);
  $("#heatmap").addEventListener("click", (e) => {
    const celda = e.target.closest("button.celda-btn");
    if (celda) { mostrarFicha(celda.dataset.lote, celda.dataset.camp); return; }
    const lote = e.target.closest("button[data-lote]");
    if (lote) setFiltro("#f-lote", lote.dataset.lote);
  });
  $("#ficha").addEventListener("click", (e) => {
    const b = e.target.closest("[data-ver-lote]");
    if (b) setFiltro("#f-lote", b.dataset.verLote);
  });
  $("#activos").addEventListener("click", (e) => {
    const todos = e.target.closest("[data-reset-all]");
    if (todos) { $("#limpiar").click(); return; }
    const chip = e.target.closest("[data-reset]");
    if (chip) setFiltro(chip.dataset.reset, chip.dataset.default);
  });
  $("#an-lote").addEventListener("change", analisis);
  $("#an-cultivo").addEventListener("change", analisis);
  $("#buscar").addEventListener("input", () => tablaDetalle(filtrar(true)));
  $("#limpiar").addEventListener("click", () => {
    $("#f-campana").value = "Todas";
    $("#f-cultivo").value = "Todos";
    poblarTipos();
    $("#f-lote").value = "Todos";
    render();
  });
  document.querySelectorAll(".pestanas button").forEach((b) =>
    b.addEventListener("click", () => mostrarPestana(b.dataset.tab))
  );
  $("#recargar").addEventListener("click", cargar);
  cargar();
}

document.addEventListener("DOMContentLoaded", iniciar);
