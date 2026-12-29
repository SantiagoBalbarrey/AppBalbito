// Pruebas de los cálculos. Se corren con: node --test tests/*.test.js
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const raiz = path.join(__dirname, "..");
const leer = (f) => fs.readFileSync(path.join(raiz, f), "utf8");

// Carga la app real, sin pantalla: solo se usan sus funciones de cálculo
const ctx = vm.createContext({ console, document: { addEventListener() {} } });
ctx.window = ctx; ctx.self = ctx;
vm.runInContext(leer("recursos/papaparse.min.js"), ctx);
vm.runInContext(leer("app.js") + `
;globalThis.app = { num, wavg, hectareas, parsear, claseDe, cultivoBase, nombreAntecesor,
  cargar(t) { DATA = parsear(t); preparar(); return DATA; },
  get avisos() { return AVISOS; }, get ref() { return REF; } };`, ctx);
const app = ctx.app;

const CAB = "Lote,Campaña,Cultivo,Rendimiento (kg/ha),Hectáreas (ha),Eventos\n";
const cargar = (...filas) => app.cargar(CAB + filas.join("\n"));
const buscar = (d, lote, campana, cultivo) => d.find((r) => r.lote === lote && r.campana === campana && r.cultivo.startsWith(cultivo));
const antes = (r) => (r.antes ? app.nombreAntecesor(r.antes) : null);
const cerca = (a, b, tol = 0.5) => assert.ok(Math.abs(a - b) <= tol, `${a} debería ser ${b}`);

const AVENA = "Avena + Vicia (con barbecho)";
const MAIZ_AV = "Maíz (sobre avena vicia de pastoreo)";
const SOJA2 = "Soja 2° (sobre cebada o avena de cosecha)";

test("num: coma y punto decimal", () => {
  assert.equal(app.num("22,5"), 22.5);
  assert.equal(app.num("22.5"), 22.5);
  assert.equal(app.num(" 40 "), 40);
});
test("num: miles con punto", () => {
  assert.equal(app.num("5.200"), 5200);
  assert.equal(app.num("12.300"), 12300);
  assert.equal(app.num("5.200,5"), 5200.5);
});
test("num: vacío o texto da null, y 0 es 0", () => {
  for (const v of ["", "   ", null, undefined, "sin dato"]) assert.equal(app.num(v), null);
  assert.equal(app.num("0"), 0);
});

test("wavg: pesa por hectárea", () => {
  assert.equal(app.wavg([{ rend: 1000, ha: 90 }, { rend: 2000, ha: 10 }]), 1100);
});
test("wavg: el rinde vacío no entra y el 0 sí", () => {
  assert.equal(app.wavg([{ rend: 3000, ha: 50 }, { rend: null, ha: 50 }]), 3000);
  assert.equal(app.wavg([{ rend: 3000, ha: 50 }, { rend: 0, ha: 50 }]), 1500);
  assert.equal(app.wavg([{ rend: null, ha: 50 }]), null);
});

test("hectareas: el doble cultivo cuenta una vez", () => {
  assert.equal(app.hectareas(cargar("1a,2023-2024,Cebada,5920,\"22,5\",", `1a,2023-2024,${SOJA2},2530,"22,5",`)), 22.5);
});
test("hectareas: sectores de distinta superficie se suman", () => {
  assert.equal(app.hectareas(cargar("21,2013-2014,Soja,2530,55,", "21,2013-2014,Maíz,9500,20,")), 75);
});
test("hectareas: dos sectores iguales necesitan nombres distintos", () => {
  assert.equal(app.hectareas(cargar("30a,2023-2024,Soja,3000,20,", "30b,2023-2024,Maíz,9000,20,")), 40);
  // Límite conocido: con el mismo nombre no se distinguen de un doble cultivo
  assert.equal(app.hectareas(cargar("30,2023-2024,Soja,3000,20,", "30,2023-2024,Maíz,9000,20,")), 20);
});

test("soja de 2ª: no se mezcla con la de 1ª", () => {
  for (const c of [SOJA2, "soja 2°", "Soja de 2ª", "Soja segunda"]) assert.equal(app.claseDe(c, app.cultivoBase(c)), "Soja de 2ª");
  assert.equal(app.claseDe("Soja (sobre avena de pastoreo)", "Soja"), "Soja");
  cargar("1,2023-2024,Soja,3000,10,", `2,2023-2024,${SOJA2},1000,10,`);
  assert.equal(app.ref["Soja"], 3000);
  assert.equal(app.ref["Soja de 2ª"], 1000);
});

test("antecesor: primero lo de la misma campaña", () => {
  const d = cargar("4a,2022-2023,Cebada,3990,71,", `4a,2023-2024,${AVENA},,71,`, `4a,2023-2024,${MAIZ_AV},9650,71,`);
  const maiz = buscar(d, "4a", "2023-2024", "Maíz");
  assert.equal(antes(maiz), "Avena + Vicia pastoreada");
  assert.equal(antes(maiz.antes), "Cebada");
});
test("antecesor: el último de la campaña anterior, no el primero", () => {
  const d = cargar(`5b,2022-2023,${AVENA},,50,`, "5b,2022-2023,Soja (sobre avena vicia de pastoreo),2840,50,", "5b,2023-2024,Maíz,11350,50,");
  assert.equal(antes(buscar(d, "5b", "2023-2024", "Maíz")), "Soja de 1ª");
});
test("antecesor: cada sector sigue su historia", () => {
  const d = cargar("21,2012-2013,Papa,,55,", "21,2012-2013,Cebada,4820,20,", "21,2013-2014,Soja,2530,55,", "21,2013-2014,Maíz,9500,20,");
  assert.equal(antes(buscar(d, "21", "2013-2014", "Soja")), "Papa");
  assert.equal(antes(buscar(d, "21", "2013-2014", "Maíz")), "Cebada");
});
test("antecesor: cambia la superficie y todo venía de lo mismo", () => {
  const d = cargar("1a,2024-2025,Maíz,7760,\"22,5\",", "1a,2025-2026,Soja,2427,33,");
  assert.equal(antes(buscar(d, "1a", "2025-2026", "Soja")), "Maíz");
});
test("antecesor: cambia la superficie y los sectores venían de cultivos distintos", () => {
  const d = cargar("19,2023-2024,Soja,3860,39,", `19,2023-2024,${SOJA2},1500,33,`, "19,2024-2025,Cebada,4314,72,");
  assert.equal(antes(buscar(d, "19", "2024-2025", "Cebada")), null);
});
test("antecesor: si falta una campaña no se inventa", () => {
  const d = cargar("7,2020-2021,Trigo,5000,30,", "8,2021-2022,Soja,3000,30,", "7,2022-2023,Maíz,9000,30,");
  assert.equal(antes(buscar(d, "7", "2022-2023", "Maíz")), null);
});

test("eventos: una fila sin cultivo pasa al cultivo cosechado", () => {
  const d = cargar(`29,2022-2023,${AVENA},,125,`, "29,2022-2023,Cebada,4850,125,", "29,2022-2023,,,125,Granizo");
  assert.equal(d.length, 2);
  assert.deepEqual([...buscar(d, "29", "2022-2023", "Cebada").ev], ["Granizo"]);
  assert.equal(buscar(d, "29", "2022-2023", "Avena").ev.length, 0);
});

test("avisos: rinde en toneladas, con su número de fila", () => {
  cargar("1a,2023-2024,Cebada,5920,20,", "", "1b,2023-2024,Cebada,\"5,2\",20,");
  assert.equal(app.avisos.length, 1);
  assert.equal(app.avisos[0].fila, 4);
  assert.match(app.avisos[0].texto, /toneladas/);
});
test("avisos: otros errores de carga", () => {
  const casos = [["1,2023-24,Soja,3000,20,", /campaña/], ["1,2023-2025,Soja,3000,20,", /campaña/], ["1,2023-2024,Soja,tres mil,20,", /no es un número/],
    ["1,2023-2024,Soja,30000,20,", /demasiado alto/], ["1,2023-2024,Soja,3000,,", /hectáreas/], ["1,2023-2024,Zoja,3000,20,", /no se reconoce/],
    ["1,2023-2024,Soja,3000,20,Graniso", /evento/]];
  for (const [fila, texto] of casos) { cargar(fila); assert.equal(app.avisos.length, 1, fila); assert.match(app.avisos[0].texto, texto); }
});
test("avisos: un cultivo perdido o sin cosecha no es un error", () => {
  cargar(`1b,2017-2018,${SOJA2},0,22,`, "9a,2020-2021,Pastura,,82,");
  assert.equal(app.avisos.length, 0);
});

// Números conocidos, calculados aparte desde el Excel original
test("datos reales: la copia guardada da los números conocidos", () => {
  const d = app.cargar(leer("data.csv"));
  const de = (f) => d.filter(f);
  assert.equal(app.avisos.length, 0);
  assert.equal(de((r) => r.rend != null).length, 524);
  cerca(app.wavg(de((r) => r.base === "Maíz" && r.campana === "2025-2026")), 8323);
  cerca(app.wavg(de((r) => r.base === "Maíz")), 9469);
  assert.equal(app.hectareas(de((r) => r.campana === "2025-2026" && r.lote === "19")), 72);
  assert.equal(de((r) => r.ev.includes("Granizo")).length, 19);
  const maices = de((r) => r.base === "Maíz" && r.rend != null);
  assert.equal(maices.length, 85);
  assert.equal(maices.filter((r) => antes(r) === "Avena + Vicia pastoreada").length, 14);
  assert.equal(maices.filter((r) => antes(r) === "Soja de 1ª").length, 32);
});
