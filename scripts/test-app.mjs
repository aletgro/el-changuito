#!/usr/bin/env node
/* Smoke test de la app (node scripts/test-app.mjs, corre tras `npm run build`).
   Patrón del proyecto: jsdom + localStorage sembrado con datos viejos +
   eval de app.js + asserts sobre el DOM. Verifica las migraciones (v6 Piñones,
   v9 historial de Huevo) sin pisar los datos guardados del usuario, y el flujo
   de compra con precio (askPrice). */

import assert from "node:assert/strict";
import fs from "node:fs";
import { JSDOM } from "jsdom";

const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {
  url: "https://el-changuito.test/",
  pretendToBeVisual: true,
  runScripts: "outside-only",
});

// Datos guardados con forma vieja (pre-v6/v7): sin Piñones, con Champiñones y la salsa en "Otros lugares"
dom.window.localStorage.setItem("el-changuito-v1", JSON.stringify({
  stores: [
    {
      id: "diet", name: "Dietética", emoji: "🌿", color: "#9A6A1F", note: "",
      sections: [
        {
          id: "sec1", name: "Perecederos",
          items: [
            { id: "i1", name: "Nueces 500 g", note: "nota del usuario", spec: "", have: false },
            { id: "i2", name: "Huevo", note: "", spec: "", have: false, price: 4200, priceNote: "cargado a mano", priceV: "manual@01/08/2026" },
            { id: "i9", name: "Fruta", type: "pick", options: ["Kiwi", "Banana"], picked: [], note: "", spec: "", have: true },
          ],
        },
        { id: "sec2", name: "Muy duraderos", items: [{ id: "i3", name: "Chía 500 g", note: "", spec: "", have: false }] },
      ],
    },
    {
      id: "otros", name: "Otros lugares", emoji: "📍", color: "#6C5CE7", note: "",
      sections: [
        { id: "o1", name: "Carmín (congelados)", items: [{ id: "c1", name: "Champiñones congelados", note: "vieja nota", spec: "", have: false }] },
        { id: "o2", name: "New Garden", items: [{ id: "n1", name: "Salsa de pescado", note: "", spec: "", have: true }] },
        { id: "o4", name: "Esquina de las Aceitunas", items: [{ id: "ac1", name: "Aceitunas", note: "", spec: "", have: false }] },
        { id: "o3", name: "BonVino", items: [{ id: "b1", name: "Aceto balsámico Millán", note: "nota aceto", spec: "", have: true, price: 8640, priceNote: "Aceto Balsamico Millan", priceD: 2400, priceV: "30/11/2026" }] },
        { id: "o5", name: "Tienda Nova", items: [{ id: "lk1", name: "Salsa de soja Lee Kum Kee premium", note: "nota soja", spec: "", have: false, price: 11600, priceNote: "Lee Kum Kee Salsa de Soja Premium 500ml", priceD: 1100, priceV: "04/12/2026" }] },
      ],
    },
    {
      id: "farma", name: "Farmacity", emoji: "💊", color: "#0E8C8C", note: "",
      sections: [{ id: "f1", name: "Higiene", items: [{ id: "h1", name: "Alcohol", note: "", spec: "", have: true }] }],
    },
    { // para la migración v12: Carnicería sin el pollo (todo en stock, no afecta Comprar)
      id: "coto", name: "COTO", emoji: "🥩", color: "#E4572E", note: "",
      sections: [{
        id: "co1", name: "Carnicería",
        items: [
          { id: "ca1", name: "Asado", note: "", spec: "", have: true },
          { id: "ca2", name: "Roast beef", note: "", spec: "", have: true },
        ],
      }],
    },
    { // para la migración v10 (renombres de DIA); queda colapsada en Listas, no afecta los toggles
      id: "dia", name: "DIA", emoji: "🛒", color: "#D7263D", note: "",
      sections: [{
        id: "d1", name: "Almacén",
        items: [
          { id: "v1", name: "Vinagre de manzana 1 L", note: "", spec: "", have: false },
          { id: "e1", name: "Esponja", note: "", spec: "", have: true },
          { id: "a1", name: "Aceite de girasol 1 L", note: "", spec: "", have: false },
          // para la migración v22: la lavandina única, por comprar y con precio (se parte en el lugar donde esté)
          { id: "l1", name: "Lavandina", note: "nota lavandina", spec: "", have: false, price: 894, priceNote: "Lavandina DIA Triple Acción 1 Lt.", priceV: "26/09/2026" },
          { id: "l2", name: "Limpia vidrios", note: "", spec: "", have: true },
        ],
      }],
    },
  ],
}));

// Sin red: el fetch de precios.json falla en silencio (la app tiene catch)
dom.window.fetch = () => Promise.reject(new Error("sin red en el test"));

/* Espera a que React pinte las listas: el render es asincrónico (recién después del eval el
   body está vacío, luego "Cargando tus listas…"); tope 5 s. Una espera fija no alcanza en
   máquinas lentas. */
const esperarPintado = async (win) => {
  const t0 = Date.now();
  const cargando = () => { const t = win.document.body.textContent.trim(); return !t || /Cargando tus listas/.test(t); };
  while (cargando() && Date.now() - t0 < 5000) await new Promise((r) => setTimeout(r, 50));
  await new Promise((r) => setTimeout(r, 80));
};

dom.window.eval(fs.readFileSync("app.js", "utf8"));
await esperarPintado(dom.window);

let pasan = 0;
const test = (nombre, fn) => { fn(); pasan++; console.log("✔ " + nombre); };

/* En Comprar hay UNA tarjeta y, dentro, UNA sección abiertas a la vez (07/12/2026): cada test abre
   la que necesita. Sin `secRe` queda la que la tarjeta tenga abierta (de entrada, la primera).
   Espera más que la animación (220 ms) para que lo que se cerró ya no esté en el DOM. */
const abrirEn = async (d, tiendaRe, secRe) => {
  const doc = d.window.document;
  const h = [...doc.querySelectorAll('header[role="button"]')].find((x) => tiendaRe.test(x.textContent));
  assert.ok(h, "no está la tarjeta " + tiendaRe);
  if (h.getAttribute("aria-expanded") !== "true") { h.click(); await new Promise((r) => setTimeout(r, 400)); }
  if (!secRe) return;
  const b = [...h.parentElement.querySelectorAll("button[aria-expanded]")].find((x) => secRe.test(x.textContent));
  assert.ok(b, "no está la sección " + secRe);
  if (b.getAttribute("aria-expanded") !== "true") { b.click(); await new Promise((r) => setTimeout(r, 400)); }
};

test("Comprar: con pendientes en varios comercios, las tarjetas arrancan compactadas (y no hay 'Expandir todo')", () => {
  const texto = dom.window.document.body.textContent;
  assert.doesNotMatch(texto, /Expandir todo|Compactar todo/);
  assert.doesNotMatch(texto, /Nueces 500 g/); // el contenido queda plegado
  assert.ok([...dom.window.document.querySelectorAll('header[role="button"]')].every((h) => h.getAttribute("aria-expanded") === "false"));
});

await abrirEn(dom, /Dietética/);

test("la app renderiza y muestra lo pendiente del usuario", () => {
  const texto = dom.window.document.body.textContent;
  assert.ok(texto.length > 100, "el DOM quedó vacío");
  assert.match(texto, /Nueces 500 g/);
  assert.match(texto, /nota del usuario/);
});

await abrirEn(dom, /Otros lugares/);

test("Comprar: Aceitunas lleva el link fijo a la Esquina de las Aceitunas aunque no tenga precio", () => {
  const a = [...dom.window.document.querySelectorAll("a")].find((x) => x.href === "https://www.laesquinadelasaceitunas.com/aceitunas");
  assert.ok(a, "falta el link de la Esquina");
  assert.match(a.textContent, /ver en la Esquina/);
});

test("Comprar: ya no existe el botón 'todo comprado' (se apretaba sin querer)", () => {
  assert.doesNotMatch(dom.window.document.body.textContent, /todo comprado/);
});

await abrirEn(dom, /COTO/);

test("v7 + v20: los hongos de Carmín (ex Champiñones congelados) salen y su pendiente pasa a Champiñones en lata de COTO", () => {
  const texto = dom.window.document.body.textContent;
  assert.doesNotMatch(texto, /Hongos para cocinar|Champiñones congelados|Carmín/);
  assert.doesNotMatch(texto, /vieja nota/);            // la nota era de otro producto: no se hereda
  assert.match(texto, /COTO.*Champiñones en lata/s);   // seguía por comprar → la lata nace por comprar
});

/* ---------- Compra con precio (askPrice, migración v9) ---------- */

await abrirEn(dom, /Dietética/);

test("v9: el Huevo pendiente muestra el historial sembrado desde su precio manual", () => {
  assert.match(dom.window.document.body.textContent, /Pagado antes: \$ 4\.200 \(01\/08\)/);
});

// Tocar el círculo de comprado abre el editor de precio en vez de comprar directo
const circuloHuevo = [...dom.window.document.querySelectorAll('button[aria-label="Marcar como comprado"]')]
  .find((b) => b.parentElement.textContent.includes("Huevo"));
circuloHuevo.click();
await new Promise((r) => setTimeout(r, 80));

test("askPrice: aparece el editor con la última vez como referencia", () => {
  assert.ok(dom.window.document.querySelector('input[placeholder="¿Cuánto pagaste?"]'), "falta el input de precio");
  assert.match(dom.window.document.body.textContent, /Última vez \$ 4\.200 \(01\/08\)/);
});

// Cargar 4600 y confirmar (setter nativo + evento input para que React se entere)
const inputPrecio = dom.window.document.querySelector('input[placeholder="¿Cuánto pagaste?"]');
Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, "value").set.call(inputPrecio, "4600");
inputPrecio.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
await new Promise((r) => setTimeout(r, 80));
[...dom.window.document.querySelectorAll("button")].find((b) => b.textContent === "OK").click();
await new Promise((r) => setTimeout(r, 500)); // debounce del guardado

const p2 = (n) => String(n).padStart(2, "0");
const d = new Date();
const HOY = `${p2(d.getDate())}/${p2(d.getMonth() + 1)}/${d.getFullYear()}`;

test("compra con precio: guarda el pago, la nota comparativa y el historial", () => {
  assert.doesNotMatch(dom.window.document.body.textContent, /Huevo/, "Huevo debería salir de pendientes");
  const data = JSON.parse(dom.window.localStorage.getItem("el-changuito-v1"));
  const huevo = data.stores.find((s) => s.id === "diet").sections[0].items.find((it) => it.name === "Huevo");
  assert.equal(huevo.have, true);
  assert.equal(huevo.price, 4600);
  assert.equal(huevo.priceV, "manual@08/08/2026"); // versión de la foto embebida (sin red)
  assert.equal(huevo.priceNote, `Pagado el ${HOY} · antes $ 4.200 (+10%)`);
  assert.deepEqual(huevo.priceHist, [{ p: 4200, t: "01/08/2026" }, { p: 4600, t: HOY }]);
});

// Piñones entra como "ya tenido" → se ve en la pestaña Listas (expandiendo la tienda)
const click = async (re) => {
  [...dom.window.document.querySelectorAll("button")].find((b) => re.test(b.textContent)).click();
  await new Promise((r) => setTimeout(r, 80));
};
await click(/^📋Listas$/);
await click(/Dietética.*por comprar/);

test("Listas: las secciones del comercio abierto arrancan compactadas", () => {
  assert.doesNotMatch(dom.window.document.body.textContent, /Piñones/);
});

test("Listas: ya no hay modo Editar (ni botón, ni agregar/borrar ítems)", () => {
  const botones = [...dom.window.document.querySelectorAll("button")].map((b) => b.textContent);
  assert.ok(!botones.some((t) => /^(Editar|Listo)$/.test(t)), "sobrevive el botón Editar");
  assert.ok(!botones.some((t) => /Agregar ítem/.test(t)));
});

await click(/^Perecederos/); // abrir la sección para seguir

test("migración v6: Piñones aparece en las listas aunque el guardado no lo tenía", () => {
  assert.match(dom.window.document.body.textContent, /Piñones/);
});

test("Listas: un pick muestra '2 opciones ▾' plegado, sin listar las opciones", () => {
  const texto = dom.window.document.body.textContent;
  assert.match(texto, /2 opciones ▾/);
  assert.doesNotMatch(texto, /Banana/);
});

[...dom.window.document.querySelectorAll("button")].find((b) => /2 opciones/.test(b.textContent)).click();
await new Promise((r) => setTimeout(r, 80));

test("Listas: desplegar las opciones no cambia el estado del ítem", () => {
  const texto = dom.window.document.body.textContent;
  assert.match(texto, /Banana/);
  assert.match(texto, /Kiwi/);
  assert.doesNotMatch(texto, /Fruta · por comprar/); // sigue en stock
});

// La app persiste recién en el próximo cambio de estado (con debounce): tocamos el ✓ de
// Piñones (primer "Marcar como faltante" en el orden Nueces → Piñones → Huevo) y esperamos.
[...dom.window.document.querySelectorAll('button[aria-label="Marcar como faltante"]')][0].click();
await new Promise((r) => setTimeout(r, 500));

test("v6 es idempotente sobre el guardado", () => {
  const data = JSON.parse(dom.window.localStorage.getItem("el-changuito-v1"));
  const perecederos = data.stores.find((s) => s.id === "diet").sections.find((x) => x.name === "Perecederos");
  const pinones = perecederos.items.filter((it) => it.name === "Piñones");
  assert.equal(pinones.length, 1, "Piñones debería estar exactamente una vez");
  const iNueces = perecederos.items.findIndex((it) => it.name === "Nueces 500 g");
  assert.equal(perecederos.items[iNueces + 1].name, "Piñones", "Piñones va después de Nueces");
});

test("v9 es idempotente: el historial de Huevo no se re-siembra tras nuevos guardados", () => {
  const data = JSON.parse(dom.window.localStorage.getItem("el-changuito-v1"));
  const huevo = data.stores.find((s) => s.id === "diet").sections[0].items.find((it) => it.name === "Huevo");
  assert.equal(huevo.priceHist.length, 2);
  assert.equal(huevo.price, 4600, "el precio pagado se conserva");
});

test("v10/v16: renombres de DIA conservando estado (vinagre, esponja, aceite)", () => {
  const data = JSON.parse(dom.window.localStorage.getItem("el-changuito-v1"));
  const almacen = data.stores.find((s) => s.id === "dia").sections[0];
  const nombres = almacen.items.map((it) => it.name).slice(0, 3); // después vienen las lavandinas (v22)
  assert.deepEqual(nombres, ["Vinagre de manzana 500 ml", "Esponja salvauñas", "Aceite de girasol"]);
  assert.equal(almacen.items[2].have, false, "el aceite seguía por comprar");
  assert.equal(almacen.items[0].have, false, "el vinagre seguía por comprar");
  assert.equal(almacen.items[1].have, true, "la esponja estaba en stock");
});

test("v14: film, aluminio y manteca entran a DIA/Otros (creando la sección si falta)", () => {
  const data = JSON.parse(dom.window.localStorage.getItem("el-changuito-v1"));
  const otros = data.stores.find((s) => s.id === "dia").sections.find((sec) => sec.name === "Otros");
  assert.ok(otros, "falta la sección Otros de DIA");
  assert.deepEqual(otros.items.map((i) => i.name), ["Film transparente", "Papel aluminio", "Papel manteca"]);
});

test("v15: COTO queda con Almacén (Extracto de tomate) separado de Harinas Chacabuco", () => {
  const data = JSON.parse(dom.window.localStorage.getItem("el-changuito-v1"));
  const coto = data.stores.find((s) => s.id === "coto");
  assert.equal(coto.sections[0].name, "Almacén");
  assert.ok(coto.sections[0].items.some((i) => i.name === "Extracto de tomate")); // (v20 le suma después Champiñones en lata)
  assert.ok(!coto.sections.some((sec) => sec.name === "Almacén · harinas Chacabuco"), "la sección mixta ya no existe");
});

test("v12 + v26 + v27: Pollo entero entra una sola vez; Roast beef y Asado (en stock) quedan absorbidos por el ítem Vaca, en orden alfabético", () => {
  const data = JSON.parse(dom.window.localStorage.getItem("el-changuito-v1"));
  const carne = data.stores.find((s) => s.id === "coto").sections.find((sec) => sec.name === "Carnicería");
  const pollos = carne.items.filter((it) => it.name === "Pollo entero");
  assert.equal(pollos.length, 1);
  assert.equal(pollos[0].note, "Refrigerado (no congelado)");
  assert.deepEqual(carne.items.map((it) => it.name), ["Pollo entero", "Vaca"]);
  const nueva = carne.items.find((it) => it.name === "Vaca");
  assert.ok(!nueva.sel || nueva.sel.length === 0, "el Asado estaba en stock: no queda nada elegido");
  assert.equal(nueva.have, true);
  assert.equal(nueva.dyn, "carne");
  assert.ok(!("priceNote" in nueva) || nueva.priceNote === "", "el precio de la recomendación es solo vista: no se guarda");
});

test("v17: comida y piedras sanitarias para gatos entran a Otros lugares/Tercero (creando la sección si falta), en stock", () => {
  const data = JSON.parse(dom.window.localStorage.getItem("el-changuito-v1"));
  const otros = data.stores.find((s) => s.id === "otros");
  const terceros = otros.sections.filter((sec) => sec.name === "Tercero");
  assert.equal(terceros.length, 1);
  assert.equal(otros.sections[0].name, "Tercero", "la sección nueva va primera, como en el seed");
  assert.deepEqual(terceros[0].items.map((i) => i.name), ["Comida para gatos", "Piedras sanitarias para gatos"]);
  assert.ok(terceros[0].items.every((i) => i.have && !i.price), "arrancan en stock y sin precio");
});

test("v18: Guantes grandes entra a DIA/Limpieza e higiene (creando la sección después de Almacén si falta)", () => {
  const data = JSON.parse(dom.window.localStorage.getItem("el-changuito-v1"));
  const dia = data.stores.find((s) => s.id === "dia");
  const limp = dia.sections.filter((sec) => sec.name === "Limpieza e higiene");
  assert.equal(limp.length, 1);
  assert.equal(dia.sections[dia.sections.findIndex((sec) => sec.name === "Almacén") + 1].name, "Limpieza e higiene");
  assert.deepEqual(limp[0].items.map((i) => i.name), ["Guantes grandes"]);
  assert.ok(limp[0].items[0].have, "arranca en stock");
});

test("v13: la sección Papelera entra a Otros lugares con sus 5 ítems, una sola vez", () => {
  const data = JSON.parse(dom.window.localStorage.getItem("el-changuito-v1"));
  const otros = data.stores.find((s) => s.id === "otros");
  const papeleras = otros.sections.filter((sec) => sec.name === "Papelera");
  assert.equal(papeleras.length, 1);
  assert.deepEqual(papeleras[0].items.map((i) => i.name),
    ["Bolsas arranque 10x15", "Bolsas basura 34x38", "16 contenedores n°1", "15 contenedores n°2", "4 contenedores n°3"]);
  assert.ok(papeleras[0].items.every((i) => i.have), "arrancan en stock");
});

test("v11: Frigorífico Pesce aparece con sus 3 productos, como ya tenidos", () => {
  const data = JSON.parse(dom.window.localStorage.getItem("el-changuito-v1"));
  const pesce = data.stores.find((s) => s.id === "pesce");
  assert.ok(pesce, "falta la tienda pesce");
  assert.deepEqual(pesce.sections[0].items.map((i) => i.name), ["Salmón", "Langostinos", "Mejillones"]);
  assert.ok(pesce.sections[0].items.every((i) => i.have), "arrancan en stock (nada pendiente)");
});

test("v8: Alcohol en gel entra a Farmacity/Higiene después de Alcohol, una sola vez", () => {
  const data = JSON.parse(dom.window.localStorage.getItem("el-changuito-v1"));
  const higiene = data.stores.find((s) => s.id === "farma").sections.find((sec) => sec.name === "Higiene");
  const geles = higiene.items.filter((it) => it.name === "Alcohol en gel");
  assert.equal(geles.length, 1);
  const iAlcohol = higiene.items.findIndex((it) => it.name === "Alcohol");
  assert.equal(higiene.items[iAlcohol + 1].name, "Alcohol en gel");
});

test("v20: Champiñones en lata queda en COTO/Almacén antes del Extracto, y Carmín ya no existe en Otros lugares", () => {
  const data = JSON.parse(dom.window.localStorage.getItem("el-changuito-v1"));
  const alm = data.stores.find((s) => s.id === "coto").sections.find((sec) => sec.name === "Almacén");
  assert.deepEqual(alm.items.map((it) => it.name), ["Caballa en lata", "Champiñones en lata", "Extracto de tomate"]); // v21 suma la caballa primera
  assert.equal(alm.items.find((it) => it.name === "Champiñones en lata").have, false);
  assert.equal(alm.items[0].have, true); // la caballa nace en stock
  const otros = data.stores.find((s) => s.id === "otros");
  assert.ok(!otros.sections.some((sec) => /carm[ií]n/i.test(sec.name)));
  assert.ok(!otros.sections.some((sec) => sec.items.some((it) => it.name === "Hongos para cocinar")));
});

test("v22: la Lavandina se parte en 'para cocina' + 'para limpieza', conservando estado, nota y id, una sola vez", () => {
  const data = JSON.parse(dom.window.localStorage.getItem("el-changuito-v1"));
  const dia = data.stores.find((s) => s.id === "dia");
  assert.equal(dia.sections.flatMap((sec) => sec.items).filter((it) => /^Lavandina/.test(it.name)).length, 2, "no se duplica en otra sección");
  const limp = dia.sections.find((sec) => sec.name === "Almacén");
  const nombres = limp.items.map((it) => it.name);
  assert.ok(!nombres.includes("Lavandina"), "el nombre viejo no queda");
  const iC = nombres.indexOf("Lavandina para cocina");
  assert.ok(iC >= 0 && nombres[iC + 1] === "Lavandina para limpieza" && nombres[iC + 2] === "Limpia vidrios");
  assert.equal(nombres.filter((n) => /^Lavandina/.test(n)).length, 2);
  const limpieza = limp.items[iC + 1];
  assert.equal(limpieza.id, "l1");
  assert.equal(limpieza.note, "nota lavandina");
  assert.equal(limpieza.have, false, "sigue por comprar");
  assert.equal(limp.items[iC].have, false, "la de cocina nace por comprar como la vieja");
});

test("v23: el aceto pasa de BonVino (250 ml) a Laur (bidón de 2 L), conservando id, nota y estado", () => {
  const data = JSON.parse(dom.window.localStorage.getItem("el-changuito-v1"));
  const otros = data.stores.find((s) => s.id === "otros");
  assert.ok(!otros.sections.some((sec) => sec.name === "BonVino"));
  const laur = otros.sections.filter((sec) => sec.name === "Laur");
  assert.equal(laur.length, 1);
  const aceto = laur[0].items.find((it) => it.name === "Aceto balsámico Millán 2 L");
  assert.ok(!laur[0].items.some((it) => it.name === "Aceto balsámico Millán"));
  assert.equal(aceto.id, "b1");
  assert.equal(aceto.note, "nota aceto");
  assert.equal(aceto.have, true);
  assert.notEqual(aceto.price, 8640, "el precio de la botella no queda pegado al bidón");
  assert.equal(aceto.priceD || 0, 0, "sin flecha por el cambio de envase");
});

test("v24: Laur suma el aceite de oliva (antes del aceto) y los tres vinagres (después), en stock y una sola vez", () => {
  const data = JSON.parse(dom.window.localStorage.getItem("el-changuito-v1"));
  const laur = data.stores.find((s) => s.id === "otros").sections.find((sec) => sec.name === "Laur");
  assert.deepEqual(laur.items.map((it) => it.name), [
    "Aceite de oliva Laur 500 ml", "Aceto balsámico Millán 2 L",
    "Vinagre de manzana Lucaévivo", "Vinagre de vino blanco Lucaévivo", "Vinagre de vino tinto Lucaévivo",
  ]);
  assert.ok(laur.items.every((it) => it.have), "nacen en stock (el aceto viene en stock en la semilla)");
  assert.equal(new Set(laur.items.map((it) => it.id)).size, 5, "ids únicos");
});

test("v7 + v30: la salsa de pescado (vieja, en Otros/New Garden) termina en Otros/Asia Oriental como la Squid; New Garden desapareció", () => {
  const data = JSON.parse(dom.window.localStorage.getItem("el-changuito-v1"));
  const todos = data.stores.flatMap((s) => s.sections.flatMap((sec) => sec.items));
  assert.ok(!todos.some((it) => it.name === "Salsa de pescado"), "el nombre viejo no queda en ningún lado");
  const md = data.stores.find((s) => s.id === "diet").sections.find((sec) => sec.name === "Muy duraderos");
  assert.ok(md, "Muy duraderos sigue (tiene la chía)");
  const otros = data.stores.find((s) => s.id === "otros");
  assert.ok(!otros.sections.some((sec) => sec.name === "New Garden"), "la sección New Garden vacía se elimina");
  const asia = otros.sections.find((sec) => sec.name === "Asia Oriental");
  const squid = asia.items.filter((it) => it.name === "Salsa de pescado Squid 300 ml");
  assert.equal(squid.length, 1);
  assert.equal(squid[0].id, "n1", "conserva el id");
  assert.equal(squid[0].have, true, "conserva su estado");
  assert.equal(squid[0].note, "", "la nota «La compramos en New Garden» ya no vale");
});

test("v30: la Lee Kum Kee de Tienda Nova pasa a Kikkoman 500 ml en Asia Oriental (mismo lugar), sin el precio viejo; Tienda Nova vacía se borra", () => {
  const data = JSON.parse(dom.window.localStorage.getItem("el-changuito-v1"));
  const otros = data.stores.find((s) => s.id === "otros");
  assert.ok(!otros.sections.some((sec) => sec.name === "Tienda Nova"));
  const nombres = otros.sections.map((sec) => sec.name);
  assert.equal(nombres[nombres.indexOf("Laur") + 1], "Asia Oriental", "queda donde estaba Tienda Nova (justo después de Laur en estos datos)");
  const asia = otros.sections.find((sec) => sec.name === "Asia Oriental");
  assert.deepEqual(asia.items.map((it) => it.name), ["Salsa de pescado Squid 300 ml", "Salsa de soja Kikkoman 500 ml"]);
  const soja = asia.items[1];
  assert.equal(soja.id, "lk1");
  assert.equal(soja.have, false, "sigue por comprar");
  assert.equal(soja.note, "nota soja");
  assert.equal(soja.price, 0, "el precio era de otra salsa");
  assert.ok(!soja.priceD, "sin flecha de variación heredada");
  assert.ok(!data.stores.flatMap((s) => s.sections.flatMap((sec) => sec.items)).some((it) => it.name === "Salsa de soja Lee Kum Kee premium"));
});

/* ---------- Listas: buscador ---------- */
await click(/^📋Listas$/);
const escribir = async (valor) => {
  const input = dom.window.document.querySelector('input[aria-label="Buscar producto"]');
  Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, "value").set.call(input, valor);
  input.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
  await new Promise((r) => setTimeout(r, 120));
};
await escribir("p");
test("Buscador: con una sola letra no busca (siguen las tarjetas)", () => {
  assert.match(dom.window.document.body.textContent, /Restaurar listas originales/);
});
await escribir("pinon");
test("Buscador: encuentra por nombre sin tildes, dentro de otras palabras, y muestra comercio y sección; las tarjetas se esconden", () => {
  const texto = dom.window.document.body.textContent;
  assert.match(texto, /2 resultados · tocá la fila para cambiar su estado/); // Piñones y Champiñones en lata
  assert.match(texto, /Dietética.*Piñones.*Perecederos/s);
  assert.match(texto, /COTO.*Champiñones en lata.*Almacén/s);
  assert.doesNotMatch(texto, /Restaurar listas originales/);
});
await escribir("kiwi");
test("Buscador: también encuentra por opción de un pick", () => {
  assert.match(dom.window.document.body.textContent, /Fruta.*opción Kiwi/s);
});
await escribir("xyzxyz");
test("Buscador: sin coincidencias lo dice", () => {
  assert.match(dom.window.document.body.textContent, /Nada que se llame «xyzxyz»/);
});
await escribir("alcohol");
const filaAlcohol = [...dom.window.document.querySelectorAll(".fila-toque")].find((d) => /^[^A-Za-z]*Alcohol[^e]/.test(d.textContent.trim()));
filaAlcohol.click();
await new Promise((r) => setTimeout(r, 500));
test("Buscador: tocar la fila cambia el estado (en stock → por comprar) sin salir de la búsqueda, y persiste", () => {
  const texto = dom.window.document.body.textContent;
  assert.match(texto, /resultados · tocá la fila/);         // Alcohol y Alcohol en gel
  assert.match(texto, /Alcohol· por comprar/); // los spans se pegan en textContent
  const data = JSON.parse(dom.window.localStorage.getItem("el-changuito-v1"));
  const alcohol = data.stores.find((s) => s.id === "farma").sections.flatMap((sec) => sec.items).find((it) => it.name === "Alcohol");
  assert.equal(alcohol.have, false);
});
dom.window.document.querySelector('button[aria-label="Borrar búsqueda"]').click();
await new Promise((r) => setTimeout(r, 120));
test("Buscador: la cruz borra la búsqueda y vuelven las tarjetas", () => {
  const texto = dom.window.document.body.textContent;
  assert.match(texto, /Restaurar listas originales/);
  assert.match(texto, /Farmacity.*1 por comprar/s);
});

/* ---------- Temporada: hoy por default + tira de meses ---------- */
await click(/^❄️Temporada$|Temporada$/);

test("Temporada: arranca en el mes actual y ofrece la tira de 12 meses", () => {
  const texto = dom.window.document.body.textContent;
  const mesActual = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"][new Date().getMonth()];
  assert.match(texto, new RegExp(mesActual.charAt(0).toUpperCase() + mesActual.slice(1) + " · "));
  assert.equal(dom.window.document.querySelectorAll('button[title="enero"]').length, 1);
  assert.doesNotMatch(texto, /volver a hoy/);
});

dom.window.document.querySelector('button[title="enero"]').click();
await new Promise((r) => setTimeout(r, 80));

test("Temporada: tocar un mes muestra su quinta y un atajo para volver a hoy", () => {
  const texto = dom.window.document.body.textContent;
  assert.match(texto, /Enero · verano/);
  assert.match(texto, /volver a hoy/);
});

/* ---------- Variación diaria (DeltaBadge, campo d de precios.json) ----------
   Instancia aparte: acá el fetch de precios.json SÍ responde, con una baja para
   Nueces y una suba para Chía, y la etiqueta ▼/▲ debe aparecer junto al precio. */
const dom2 = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {
  url: "https://el-changuito.test/",
  pretendToBeVisual: true,
  runScripts: "outside-only",
});
dom2.window.localStorage.setItem("el-changuito-v1", JSON.stringify({
  stores: [
    {
      id: "diet", name: "Dietética", emoji: "🌿", color: "#9A6A1F", note: "",
      sections: [{
        id: "sec1", name: "Perecederos",
        items: [
          { id: "i1", name: "Nueces 500 g", note: "", spec: "", have: false },
          { id: "i2", name: "Chía 500 g", note: "", spec: "", have: false },
          { id: "i3", name: "Girasol 250 g", note: "", spec: "", have: true },
          { id: "i4", name: "Porotos negros 1 kg", note: "", spec: "", have: true },
        ],
      }],
    },
    { // tienda sintética para probar exclusiones de promo (tipo COTO sin carnicería)
      id: "extra", name: "Extra", emoji: "🧪", color: "#888888", note: "",
      sections: [
        { id: "x1", name: "Carnicería", items: [{ id: "xc", name: "Corte X", note: "", spec: "", have: false }] },
        { id: "x2", name: "Harinas", items: [{ id: "xh", name: "Harina T", note: "", spec: "", have: false }] },
      ],
    },
    { // Verdulería: referencia con comercio de origen (DIA/COTO) → dtos por día del comercio de origen
      id: "verdu", name: "Verdulería", emoji: "🥬", color: "#3E8914", note: "",
      sections: [{ // migración v19: Contundentes sin Nabo (en stock, no afecta Comprar)
        id: "vd2", name: "Algo de cada categoría",
        items: [{ id: "vco", name: "Contundentes", type: "pick", options: ["Batata", "Calabaza", "Mandioca", "Remolacha"], picked: ["Batata"], note: "", spec: "", have: true }],
      }, {
        id: "vd1", name: "Siempre en stock",
        items: [
          { id: "vp", name: "Papa", note: "", spec: "", have: false },
          // precio viejo de un SKU fantasma de COTO: la foto nueva trae p: 0 y lo tiene que borrar
          { id: "vc", name: "Cúrcuma", note: "", spec: "", have: true, price: 1799, priceNote: "Cúrcuma · $1.799/kg · COTO", priceSrc: "coto", priceV: "04/09/2026" },
          { id: "vf", name: "Fruta", type: "pick", options: ["Banana", "Pomelo", "Papaya"], picked: [], note: "", spec: "", have: false },
          // migración v25: pasan a "A veces en stock" (última), conservando estado y precio (en stock: no tocan los totales de Comprar)
          { id: "vt", name: "Tomate", note: "nota tomate", spec: "", have: true, price: 2999, priceNote: "Tomate Redondo · $2.999/kg · DIA", priceSrc: "dia", priceV: "04/09/2026" },
          { id: "vl", name: "Limón", note: "", spec: "", have: true },
        ],
      }],
    },
    { // El Puente: pick con precios por opción + dto de mostrador en cualquier ítem
      id: "puente", name: "El Puente", emoji: "🧀", color: "#2E6FA3", note: "",
      sections: [
        {
          id: "q1", name: "Quesos",
          // priceV YA en la versión de la foto: reproduce el bug de "esta versión ya la tengo"
          // (el op debe entrar igual — la aplicación es idempotente)
          items: [{ id: "qp", name: "Queso para rayar", type: "pick", options: ["Sardo", "Reggianito", "Romano", "Provolone"], picked: [], note: "", spec: "", have: false, price: 8730, priceNote: "300 g de Sardo", priceV: "11/08/2026" }],
        },
        { id: "q2", name: "Lácteos", items: [{ id: "qc", name: "Crema", note: "", spec: "", have: false }] },
      ],
    },
  ],
}));
dom2.window.fetch = () => Promise.resolve({
  ok: true,
  json: () => Promise.resolve({
    version: "11/08/2026",
    // Config de descuentos DISTINTA a la embebida: prueba que el JSON manda (días/COMERCIOS
    // pueden cambiar) en los dos esquemas: día suelto y rango con tope
    descuentos: {
      diet: [
        { dia: "lunes", pct: 30 },
        { dias: ["lunes", "martes", "miércoles", "jueves", "viernes"], pct: 20, tope: 1000 },
      ],
      extra: { sin: { secciones: ["Carnicería"] }, promos: [{ dia: "lunes", pct: 10 }] },
      puente: [{ dia: "lunes", pct: 20 }], // para combinar con el dto de mostrador
      dia: [{ dia: "lunes", pct: 20 }],    // los de verdulería vía DIA/COTO usan el dto de SU comercio
      coto: [{ dia: "lunes", pct: 30 }],
    },
    prices: {
      "Nueces 500 g": { p: 9000, n: "precio de prueba", d: -1000, l: "11/08/2026" }, // leído hoy
      "Chía 500 g": { p: 5806, n: "precio de prueba · solo online", d: 277, online: true, l: "07/08/2026" }, // dto que solo vale por internet; el robot no lo lee hace 4 días
      "Girasol 250 g": { p: 3000, n: "precio de prueba", d: -300, dv: "09/08/2026" },       // bajó hace 1 día
      "Porotos negros 1 kg": { p: 2000, n: "precio de prueba", d: -500, dv: "01/08/2026" }, // baja VIEJA (9 días)
      "Corte X": { p: 1000, n: "precio de prueba", urls: [{ n: "falda", url: "https://www.coto.com.ar/productos/_/R-00000011-00000011-200" }, { n: "osobuco", url: "https://www.coto.com.ar/productos/_/R-00000012-00000012-200" }] },
      "Harina T": { p: 2000, n: "precio de prueba", l: "09/08/2026" }, // 2 días sin leerse: todavía no es viejo
      "Queso para rayar": { p: 8730, n: "300 g de Sardo", op: { "Sardo": 8730, "Reggianito": 8820, "Romano": 8790, "Provolone": 8877 } },
      "Crema": { p: 7520, n: "2× Pote x 330 cc · $11.394/L" },
      // mc = referencia MAYORISTA del Mercado Central (último día publicado); Papaya solo tiene mc (sin DIA/COTO)
      // url = página del producto en el sitio de origen (píldora "ver en DIA ↗" en la app)
      "Papa": { p: 2990, n: "Papa Negra · $2.990/kg · DIA", s: "dia", u: "kg", url: "https://diaonline.supermercadosdia.com.ar/papa-negra-x-kg-90170/p", mc: { p: 1134, f: "04/09/2026" } },
      "Cúrcuma": { p: 0, n: "hoy ni DIA ni COTO la venden fresca", mc: { p: 4500, f: "04/09/2026" } },
      "Fruta": { p: 799, n: "la más barata hoy: Pomelo ($799/kg, COTO) · 2/3 con precio", s: "coto", u: "kg", url: "https://www.coto.com.ar/productos/_/R-00000700-00000700-200",
        op: { "Banana": { p: 3990, s: "dia", u: "kg", url: "https://diaonline.supermercadosdia.com.ar/banana-x-kg-1/p", mc: { p: 1458, f: "04/09/2026" } }, "Pomelo": { p: 799, s: "coto", u: "kg", url: "https://www.coto.com.ar/productos/_/R-00000700-00000700-200", online: true }, "Papaya": { mc: { p: 3300, f: "04/09/2026", n: "Mamon" } } } },
    },
  }),
});
// Fecha fija: lunes 10/08/2026, así "hoy" es determinístico para los dtos del día
const RealDate = dom2.window.Date;
dom2.window.Date = class extends RealDate {
  constructor(...args) { if (args.length) { super(...args); } else { super(2026, 7, 10, 12, 0, 0); } }
  static now() { return new RealDate(2026, 7, 10, 12, 0, 0).getTime(); }
};

dom2.window.eval(fs.readFileSync("app.js", "utf8"));
await esperarPintado(dom2.window);

// También acá arranca compactado (varios comercios con pendientes): cada test abre la tarjeta que mira
await abrirEn(dom2, /Dietética/);

test("DeltaBadge: baja en verde y suba con su porcentaje contra el día anterior", () => {
  const texto = dom2.window.document.body.textContent;
  assert.match(texto, /▼ -10%/);  // Nueces: $10.000 → $9.000
  assert.match(texto, /▲ \+5%/); // Chía: $5.529 → $5.806
});

test("DeltaBadge: flechas solo para variaciones recientes", () => {
  // Nueces (fila + resumen) + Chía (fila + resumen) + título "▼ Bajaron" = 5.
  // Girasol (ya lo tenés) está plegado en la píldora, sin flecha a la vista.
  // Porotos negros NO suma: su baja tiene 9 días (ventana de aviso = 4).
  const flechas = (dom2.window.document.body.textContent.match(/[▲▼]/g) || []).length;
  assert.equal(flechas, 5);
});

test("Oportunidades: destaca lo pendiente que bajó y avisa sobreprecios; lo que ya tenés queda plegado con la cuenta", () => {
  const texto = dom2.window.document.body.textContent;
  assert.match(texto, /▼ Bajaron de precio · 1 que necesitás · 1 que ya tenés/);
  assert.match(texto, /¡Es el momento! Los necesitás y están más baratos:/); // Nueces
  assert.match(texto, /Ya los tenés y bajaron · 1 ▾/);                       // Girasol, plegado
  assert.doesNotMatch(texto, /\+ a Comprar/);                                // …sin filas ni botón hasta abrirlo
  assert.doesNotMatch(texto, /Girasol 250 g · 🌿/);
  assert.match(texto, /⚠ Con sobreprecio · 1/);                              // Chía subió y está pendiente
  assert.doesNotMatch(texto, /Porotos negros 1 kg · 🌿/);                    // baja vieja: fuera del resumen
});

[...dom2.window.document.querySelectorAll("button")].find((b) => /Ya los tenés y bajaron/.test(b.textContent)).click();
await new Promise((r) => setTimeout(r, 100));

test("Oportunidades: al abrir 'ya los tenés' aparecen las filas con su fecha y el botón '+ a Comprar'", () => {
  const texto = dom2.window.document.body.textContent;
  assert.match(texto, /Ya los tenés y bajaron · 1 ▴.*Por si querés aprovechar:/s);
  assert.match(texto, /Girasol 250 g · 🌿/);
  assert.match(texto, /hace 1d/);                                            // la baja de Girasol tiene fecha
  assert.match(texto, /\+ a Comprar/);
});

test("Descuentos por día: la config del JSON pisa la embebida y calcula ambos precios", () => {
  const texto = dom2.window.document.body.textContent;
  assert.match(texto, /Dto\. adicional: lunes -30%/);          // línea del comercio…
  assert.match(texto, /≈ \$ 10\.364/);                          // …con el subtotal con dto (14.806 × 0,7)
  assert.match(texto, /lun \$ 6\.300/);                         // Nueces $9.000 → $6.300 el lunes
  assert.match(texto, /lun \$ 4\.064/);                         // Chía $5.806 → $4.064 el lunes
});

test("Descuento con tope: subtotal recortado al máximo de devolución y aviso de compra óptima", () => {
  const texto = dom2.window.document.body.textContent;
  assert.match(texto, /lun a vie -20% \(tope \$ 1\.000\)/);     // la promo con rango y tope
  assert.match(texto, /≈ \$ 13\.806/);                          // 14.806 − min(2.961, 1.000)
  assert.match(texto, /⚠ Lo pendiente \(\$ 14\.806\) supera el tope/);
  assert.match(texto, /conviene comprar hasta \$ 5\.000/);      // 1.000 ÷ 20%
  assert.match(texto, /lun-vie \$ 7\.200/);                     // por ítem sigue el % pleno (el tope es por compra)
});

test("Total estimado con los dtos de HOY: aplica la mejor promo vigente de cada comercio", () => {
  const texto = dom2.window.document.body.textContent;
  // Lunes (fecha fija): dietética -30% ($4.442) + extra -10% sobre lo no excluido ($200) + puente -20% ($3.250)
  // + verdulería: Papa vía DIA -20% ($598) y Fruta vía COTO -30% ($240) → $8.730
  assert.match(texto, /Con los dtos de hoy · ahorrás \$ 8\.730/);
  assert.match(texto, /lunes -30% \(hoy\)/);                    // la promo de hoy queda resaltada
});

await abrirEn(dom2, /Extra/, /Carnicería/);

test("Exclusiones de promo: la carnicería no lleva dto y la tarjeta lo aclara", () => {
  const texto = dom2.window.document.body.textContent;
  assert.match(texto, /lunes -10% \(hoy\) ≈ \$ 2\.800/);        // 3.000 − 10% de los $2.000 con promo
  assert.match(texto, /no aplica a \$ 1\.000 de lo pendiente/); // el Corte X queda afuera
  assert.match(texto, /Corte X/);
  assert.doesNotMatch(texto, /lun \$ 900/);                      // Corte X no muestra línea de dto
});

await abrirEn(dom2, /Extra/, /Harinas/);

test("Exclusiones de promo: lo que no está excluido sí muestra su precio del día", () => {
  assert.match(dom2.window.document.body.textContent, /lun \$ 1\.800/); // Harina T
});

await abrirEn(dom2, /El Puente/);

test("Pick con precios por opción: cada queso muestra su precio con el dto de hoy incluido", () => {
  const texto = dom2.window.document.body.textContent;
  assert.match(texto, /Si alguno tiene promo en el local, tocá "dto"/);
  assert.match(texto, /Precios con el -20% de hoy incluido\./);
  assert.match(texto, /Sardo.*\$ 6\.984/s);      // 8.730 × 0,8 (lunes -20%)
  assert.match(texto, /Provolone.*\$ 7\.102/s);  // 8.877 × 0,8
});

// Cargarle -10% al Reggianito: mostrador -10% SOBRE el -20% de hoy
const chipsDto = [...dom2.window.document.querySelectorAll("button")].filter((b) => b.textContent === "dto");
chipsDto[1].click(); // el orden sigue las opciones (alfabético): Provolone, Reggianito, ...
await new Promise((r) => setTimeout(r, 100));

test("dto de mostrador: cicla 10/15/20/25 y combina con el dto del día", () => {
  const texto = dom2.window.document.body.textContent;
  assert.match(texto, /-10%/);
  assert.match(texto, /\$ 6\.350/);   // 8.820 × 0,9 × 0,8 — Reggianito pasa a ganarle al Sardo
  assert.doesNotMatch(texto, /\$ 8\.820(?!\d)/);
});

// El dto de mostrador vale para CUALQUIER ítem de El Puente: la Crema con -10%
await abrirEn(dom2, /El Puente/, /Lácteos/);
const chipCrema = [...dom2.window.document.querySelectorAll("button")].filter((b) => b.textContent === "dto").pop();
chipCrema.click();
await new Promise((r) => setTimeout(r, 100));

test("dto de mostrador en ítems comunes de El Puente: combina con el dto del día y lo aclara", () => {
  const texto = dom2.window.document.body.textContent;
  assert.match(texto, /Crema/);
  assert.match(texto, /\$ 5\.414/);            // 7.520 × 0,9 (mostrador) × 0,8 (lunes)
  assert.match(texto, /incluye -20% de hoy/);  // la aclaración bajo el precio efectivo
});

await abrirEn(dom2, /Verdulería/);

test("Verdulería: cada referencia usa el dto por día de SU comercio de origen", () => {
  const texto = dom2.window.document.body.textContent;
  assert.match(texto, /Papa Negra · \$2\.990\/kg · DIA/);
  assert.match(texto, /lun \$ 2\.392/);                                       // Papa: DIA lunes -20%
  assert.match(texto, /Referencia del más barato entre DIA y COTO/);            // pick sin chips de mostrador
  assert.match(texto, /Precios con el dto de hoy de cada comercio incluido/);  // mezcla DIA/COTO
  assert.match(texto, /Banana.*DIA.*\$ 3\.192\/kg/s);                          // 3.990 × 0,8
  assert.match(texto, /Pomelo.*COTO.*\$ 559\/kg/s);                            // 799 × 0,7
});

test("Mercado Central: la referencia mayorista acompaña al precio minorista sin reemplazarlo", () => {
  const texto = dom2.window.document.body.textContent;
  assert.match(texto, /Papa Negra · \$2\.990\/kg · DIA.*Mercado Central \(mayorista\): \$ 1\.134\/kg · 04\/09/s); // simple: línea aparte, con fecha
  const fila = (n) => [...dom2.window.document.querySelectorAll(".fila-toque")].find((d) => new RegExp("^[^A-Za-z]*" + n).test(d.textContent.trim()));
  assert.match(fila("Banana").textContent, /\$ 3\.192\/kg.*Central \$ 1\.458\/kg/s);  // opción: minorista con dto de hoy + mayorista
  assert.doesNotMatch(fila("Pomelo").textContent, /Central/);                       // sin cotización mayorista: nada
  assert.match(fila("Papaya").textContent, /Central \$ 3\.300\/kg/);               // solo mayorista (sin DIA/COTO) también se ve
  assert.doesNotMatch(fila("Papaya").textContent, /\$ 3\.300\/kg\s*\$/);           // ...y no inventa un precio minorista
});

test("Link al producto: píldora 'ver en DIA ↗' que abre la página en otra pestaña; una por corte en los compuestos", () => {
  const links = [...dom2.window.document.querySelectorAll("a")];
  const papa = links.find((a) => a.textContent === "ver en DIA ↗");
  assert.ok(papa, "falta la píldora de Papa");
  assert.equal(papa.href, "https://diaonline.supermercadosdia.com.ar/papa-negra-x-kg-90170/p");
  assert.equal(papa.target, "_blank");
  assert.match(papa.rel, /noopener/);
  // en la tarjeta abierta (Verdulería) solo Papa lleva píldora: la Fruta es un pick, con "↗" por opción
  assert.equal(links.filter((a) => /ver en/.test(a.textContent)).length, 1);
});

test("Solo online: chip junto al precio del ítem (fila y resumen) y aviso en la opción del pick; nada en los demás", () => {
  const chips = [...dom2.window.document.querySelectorAll("span")].filter((s) => s.textContent === "solo online");
  assert.equal(chips.length, 1, "Chía en '⚠ Con sobreprecio' (su fila está en Dietética, cerrada)");
  const fila = (n) => [...dom2.window.document.querySelectorAll(".fila-toque")].find((d) => new RegExp("^[^A-Za-z]*" + n).test(d.textContent.trim()));
  assert.match(fila("Pomelo").textContent, /Pomelo · COTO · solo online/);
  assert.doesNotMatch(fila("Banana").textContent, /solo online/);
});

test("Precio viejo: chip 'precio del dd/mm' cuando el robot no lo pudo leer hace 3 días o más (contra la foto), y la cuenta en el total", () => {
  const chips = () => [...dom2.window.document.querySelectorAll("span")].filter((s) => /^precio del /.test(s.textContent));
  // Chía, en '⚠ Con sobreprecio' (su fila está en Dietética, cerrada); Nueces (hoy) y Harina T (2 días), nada
  assert.deepEqual(chips().map((s) => s.textContent), ["precio del 07/08"]);
  assert.match(chips()[0].parentElement.textContent, /Chía 500 g/);
  assert.match(chips()[0].getAttribute("title"), /No se pudo leer el precio desde el 07\/08/);
  assert.match(dom2.window.document.body.textContent, /Precios al 11\/08\/2026[^·]*· 1 con precio viejo/);
});

test("Link al producto en las opciones de un pick: '↗' por opción con precio, nada en las que no tienen página", () => {
  const fila = (n) => [...dom2.window.document.querySelectorAll(".fila-toque")].find((d) => new RegExp("^[^A-Za-z]*" + n).test(d.textContent.trim()));
  const banana = fila("Banana").querySelector("a");
  assert.equal(banana.textContent, "↗");
  assert.equal(banana.getAttribute("aria-label"), "ver en DIA");
  assert.equal(banana.href, "https://diaonline.supermercadosdia.com.ar/banana-x-kg-1/p");
  assert.equal(fila("Pomelo").querySelector("a").getAttribute("aria-label"), "ver en COTO");
  assert.equal(fila("Papaya").querySelector("a"), null); // solo mayorista: no hay página
});

await abrirEn(dom2, /El Puente/, /Quesos/);

test("Link al producto: El Puente no tiene páginas por producto (ni píldora ni '↗' por opción)", () => {
  const fila = (n) => [...dom2.window.document.querySelectorAll(".fila-toque")].find((d) => new RegExp("^[^A-Za-z]*" + n).test(d.textContent.trim()));
  assert.equal(fila("Sardo").querySelector("a"), null);
  // el único link de la tarjeta es el de la página del comercio
  assert.deepEqual([...dom2.window.document.querySelectorAll("a")].filter((a) => /ver en/.test(a.textContent)).map((a) => [a.textContent, a.href, a.target]),
    [["ver en El Puente ↗", "https://ofertas.lacteoselpuente.com.ar/", "_blank"]]);
});

await abrirEn(dom2, /Extra/, /Carnicería/);

test("Link al producto: en los compuestos, una píldora por corte", () => {
  const cortes = [...dom2.window.document.querySelectorAll("a")].filter((a) => /^(falda|osobuco) ↗$/.test(a.textContent));
  assert.deepEqual(cortes.map((a) => a.href), ["https://www.coto.com.ar/productos/_/R-00000011-00000011-200", "https://www.coto.com.ar/productos/_/R-00000012-00000012-200"]);
  assert.equal(cortes[0].getAttribute("aria-label"), "ver falda en COTO");
});

await abrirEn(dom2, /Dietética/);

test("Solo online: Chía lleva el chip en su fila y en el resumen; Nueces no", () => {
  const chips = [...dom2.window.document.querySelectorAll("span")].filter((s) => s.textContent === "solo online");
  assert.equal(chips.length, 2);
});

// "+ a Comprar" desde la oportunidad: Girasol pasa a pendiente (al final, para no mover los totales de arriba)
[...dom2.window.document.querySelectorAll("button")].find((b) => b.textContent === "+ a Comprar").click();
await new Promise((r) => setTimeout(r, 600));

test("migraciones v19 + v31: Contundentes (sin Nabo) termina en Verduras de horno (con Nabo) y Almidones, conservando lo elegido y el estado", () => {
  const data = JSON.parse(dom2.window.localStorage.getItem("el-changuito-v1"));
  const items = data.stores.find((s) => s.id === "verdu").sections.flatMap((sec) => sec.items);
  assert.ok(!items.some((it) => it.name === "Contundentes"));
  const horno = items.find((it) => it.name === "Verduras de horno");
  const alm = items.find((it) => it.name === "Almidones");
  assert.deepEqual(horno.options, ["Calabaza", "Nabo", "Remolacha"]);
  assert.deepEqual(alm.options, ["Batata", "Choclo", "Mandioca", "Zapallo anco"]);
  assert.deepEqual(alm.picked, ["Batata"]);
  assert.deepEqual(horno.picked, []);
  assert.equal(alm.id, "vco");
  assert.equal(horno.have, true);
  assert.equal(alm.have, true);
});

test("'+ a Comprar' pasa el ítem rebajado a la lista de pendientes", () => {
  const data = JSON.parse(dom2.window.localStorage.getItem("el-changuito-v1"));
  const girasol = data.stores.find((s) => s.id === "diet").sections[0].items.find((it) => it.name === "Girasol 250 g");
  assert.equal(girasol.have, false);
});

// En Listas (DisplayRow) la píldora también está, y no hace falta que el ítem esté pendiente
const click2 = async (re) => {
  [...dom2.window.document.querySelectorAll("button")].find((b) => re.test(b.textContent)).click();
  await new Promise((r) => setTimeout(r, 80));
};
await click2(/^📋Listas$/);
await click2(/Verdulería/);
await click2(/^Siempre en stock/);

test("p: 0 en la foto = sin referencia real: se borra el precio viejo (SKU fantasma) y queda solo el mayorista", () => {
  const fila = [...dom2.window.document.querySelectorAll(".fila-toque")].find((d) => /Cúrcuma/.test(d.textContent));
  assert.ok(fila, "no se ve Cúrcuma en Listas");
  assert.doesNotMatch(fila.textContent, /1\.799|COTO/);
  assert.match(fila.textContent, /Mercado Central \(mayorista\): \$ 4\.500\/kg/);
  const data = JSON.parse(dom2.window.localStorage.getItem("el-changuito-v1"));
  const curcuma = data.stores.find((s) => s.id === "verdu").sections.flatMap((sec) => sec.items).find((it) => it.name === "Cúrcuma");
  assert.equal(curcuma.price, 0);
  assert.equal(curcuma.priceV, "11/08/2026");
});

test("Listas: la píldora 'ver en DIA ↗' acompaña la nota de precio también en las listas", () => {
  const papa = [...dom2.window.document.querySelectorAll("a")].find((a) => a.textContent === "ver en DIA ↗");
  assert.ok(papa, "falta la píldora en Listas");
  assert.equal(papa.href, "https://diaonline.supermercadosdia.com.ar/papa-negra-x-kg-90170/p");
  assert.ok([...dom2.window.document.querySelectorAll("a")].find((a) => a.textContent === "ver en COTO ↗"), "el pick Fruta lleva la página de la opción más barata");
});

test("v25: Limón y Tomate pasan a 'A veces en stock', última de Verdulería, con su estado, nota y precio; una sola vez", () => {
  const data = JSON.parse(dom2.window.localStorage.getItem("el-changuito-v1"));
  const verdu = data.stores.find((s) => s.id === "verdu");
  const ult = verdu.sections[verdu.sections.length - 1];
  assert.equal(ult.name, "A veces en stock");
  assert.equal(verdu.sections.filter((sec) => sec.name === "A veces en stock").length, 1);
  assert.deepEqual(ult.items.map((it) => it.name), ["Limón", "Tomate"]); // orden fijo: Limón, Palta, Tomate (Palta no estaba en la semilla)
  const tomate = ult.items[1];
  assert.equal(tomate.id, "vt");
  assert.equal(tomate.have, true);
  assert.equal(tomate.note, "nota tomate");
  assert.ok(tomate.price > 0, "conserva precio");
  const siempre = verdu.sections.find((sec) => sec.name === "Siempre en stock");
  assert.ok(!siempre.items.some((it) => ["Limón", "Palta", "Tomate"].includes(it.name)));
  assert.ok(siempre.items.some((it) => it.name === "Papa"), "lo demás se queda");
});

/* ---------- Descuentos por día configurables desde la app (Listas) ---------- */
const editor2 = () => [...dom2.window.document.querySelectorAll("button")].find((b) => /editar dtos ▾/.test(b.textContent));
const tarjeta2 = (nombre) => [...dom2.window.document.querySelectorAll("section")].find((sec) => new RegExp(nombre).test(sec.textContent));
await click2(/El Puente/);
await new Promise((r) => setTimeout(r, 400)); // que termine de cerrarse Verdulería

test("Listas: la tarjeta de El Puente lleva el link a su página; las de los demás comercios, no", () => {
  const links = [...dom2.window.document.querySelectorAll("a")].filter((a) => a.textContent === "ver en El Puente ↗");
  assert.deepEqual(links.map((a) => a.href), ["https://ofertas.lacteoselpuente.com.ar/"]);
  assert.match(links[0].closest("section").textContent, /El Puente/);
});

await click2(/El Puente/); await click2(/Verdulería/);
await click2(/^Siempre en stock/); await click2(/Verdulería/); // cerramos Verdulería para quedarnos con un solo editor
await click2(/Dietética/);

test("Descuentos: cada comercio muestra en Listas el resumen de sus dtos por día y ofrece editarlos", () => {
  const texto = tarjeta2("Dietética").textContent;
  assert.match(texto, /Dto\. adicional: lun -30% · lun-vie -20% \(tope \$ 1\.000\)/); // el de precios.json: el tope es de ESE dto
  assert.ok(editor2(), "falta la píldora para editar");
});

editor2().click();
await new Promise((r) => setTimeout(r, 100));
const campoDia = (dia) => dom2.window.document.querySelector(`input[aria-label="% de descuento los ${dia}"]`);
const campoTope2 = (dia) => dom2.window.document.querySelector(`input[aria-label="Tope de descuento los ${dia}, en pesos"]`);
const escribirCampo = async (input, valor) => {
  Object.getOwnPropertyDescriptor(dom2.window.HTMLInputElement.prototype, "value").set.call(input, valor);
  input.dispatchEvent(new dom2.window.Event("input", { bubbles: true }));
  await new Promise((r) => setTimeout(r, 60));
};

test("Descuentos: el editor abre con los días de la semana cargados con lo vigente y marca el de hoy", () => {
  assert.equal(campoDia("lunes").value, "30");      // gana el % más alto del lunes
  assert.equal(campoDia("martes").value, "20");
  assert.equal(campoDia("domingo").value, "");
  // el tope es de cada día: el lunes gana el -30% (sin tope); de martes a viernes vale el lun-vie, con su tope
  assert.equal(campoTope2("lunes").value, "");
  assert.equal(campoTope2("martes").value, "1000");
  assert.equal(campoTope2("viernes").value, "1000");
  assert.equal(campoTope2("domingo"), null, "sin descuento ese día no hay mínimo ni tope para cargar");
  assert.match(tarjeta2("Dietética").textContent, /Lunes · hoy/);  // la fecha del test es lunes
});

await escribirCampo(campoDia("lunes"), "35");
await escribirCampo(campoDia("martes"), "0");
await escribirCampo(campoTope2("miércoles"), "0"); // se le saca el tope solo al miércoles
[...dom2.window.document.querySelectorAll("button")].find((b) => b.textContent === "Guardar").click();
await new Promise((r) => setTimeout(r, 120));

test("Descuentos: lo editado pisa a precios.json, se marca como tuyo y queda guardado aparte de las listas", () => {
  const texto = tarjeta2("Dietética").textContent;
  assert.match(texto, /Dto\. adicional: lun -35% · mié -20% · jue -20% \(tope \$ 1\.000\) · vie -20% \(tope \$ 1\.000\)/); // el lun-vie del JSON quedó día por día, cada uno con su tope
  assert.doesNotMatch(texto, /mar -20%/);                            // el martes quedó en 0
  assert.match(texto, /· tuyo/);
  assert.deepEqual(JSON.parse(dom2.window.localStorage.getItem("el-changuito-dtos-v1")),
    { diet: [{ dia: "lunes", pct: 35 }, { dia: "miércoles", pct: 20 }, { dia: "jueves", pct: 20, tope: 1000 }, { dia: "viernes", pct: 20, tope: 1000 }] });
});

await click2(/^🧺Comprar$|^🧺.*Comprar$/);
await abrirEn(dom2, /Dietética/); // en Comprar las tarjetas arrancan compactadas

test("Descuentos: Comprar usa el dto configurado a mano (precio del día y total con el dto de hoy)", () => {
  const texto = dom2.window.document.body.textContent;
  assert.match(texto, /Dto\. adicional: lunes -35% \(hoy\)/);
  assert.doesNotMatch(texto, /lunes -30%/);
  assert.match(texto, /lun \$ 5\.850/); // Nueces $9.000 con -35%
});

await click2(/^📋Listas$/);
await click2(/Dietética/);
editor2().click();
await new Promise((r) => setTimeout(r, 100));
[...dom2.window.document.querySelectorAll("button")].find((b) => b.textContent === "Volver al de la app").click();
await new Promise((r) => setTimeout(r, 120));

test("Descuentos: 'Volver al de la app' borra lo propio y vuelve el de precios.json", () => {
  const texto = tarjeta2("Dietética").textContent;
  assert.match(texto, /Dto\. adicional: lun -30% · lun-vie -20% \(tope \$ 1\.000\)/);
  assert.doesNotMatch(texto, /· tuyo/);
  assert.deepEqual(JSON.parse(dom2.window.localStorage.getItem("el-changuito-dtos-v1")), {});
});

/* ---------- dom3: tope de filas en las tarjetas de precios (5 pendientes que bajaron, 4 que subieron) ---------- */
const dom3 = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { url: "https://el-changuito.test/", pretendToBeVisual: true, runScripts: "outside-only" });
const nombres3 = ["A1", "A2", "A3", "A4", "A5", "S1", "S2", "S3", "S4"];
dom3.window.localStorage.setItem("el-changuito-v1", JSON.stringify({ stores: [{ id: "diet", name: "Dietética", emoji: "🌿", color: "#9A6A1F", note: "",
  sections: [{ id: "s", name: "Perecederos", items: nombres3.map((n) => ({ id: n, name: n, note: "", spec: "", have: false })) }] }] }));
dom3.window.fetch = () => Promise.resolve({ ok: true, json: () => Promise.resolve({ version: "11/08/2026", prices: Object.fromEntries(nombres3.map((n) => [n, { p: 1000, n: "x", d: n[0] === "A" ? -100 : 100 }])) }) });
const RealDate3 = dom3.window.Date;
dom3.window.Date = class extends RealDate3 { constructor(...a) { if (a.length) { super(...a); } else { super(2026, 7, 11, 12, 0, 0); } } static now() { return new RealDate3(2026, 7, 11, 12, 0, 0).getTime(); } };
dom3.window.eval(fs.readFileSync("app.js", "utf8"));
await esperarPintado(dom3.window);

test("Oportunidades: a la vista hasta 3 filas por lista y una píldora 'ver las N' para el resto", () => {
  const texto = dom3.window.document.body.textContent;
  assert.match(texto, /▼ Bajaron de precio · 5 que necesitás/);
  assert.match(texto, /⚠ Con sobreprecio · 4/);
  assert.match(texto, /ver las 5 ▾/);
  assert.match(texto, /ver las 4 ▾/);
  const enResumen = (n) => (texto.match(new RegExp(n + " · 🌿", "g")) || []).length;
  assert.equal(["A1", "A2", "A3"].every((n) => enResumen(n) === 1) && enResumen("A4") === 0 && enResumen("A5") === 0, true);
  assert.equal(enResumen("S4"), 0);
});

[...dom3.window.document.querySelectorAll("button")].find((b) => b.textContent === "ver las 5 ▾").click();
await new Promise((r) => setTimeout(r, 100));

test("Oportunidades: 'ver las N' despliega todas las filas y pasa a 'ver menos'", () => {
  const texto = dom3.window.document.body.textContent;
  assert.match(texto, /A5 · 🌿/);
  assert.match(texto, /ver menos ▴/);
  assert.match(texto, /ver las 4 ▾/); // la otra lista sigue plegada
});

/* ---------- dom4: pick con muchas opciones con precio (Fruta): compacto y desplegable a pedido ---------- */
const dom4 = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { url: "https://el-changuito.test/", pretendToBeVisual: true, runScripts: "outside-only" });
const frutas4 = ["Ananá", "Banana", "Cereza", "Durazno", "Frutilla", "Kiwi", "Mandarina", "Manzana", "Naranja", "Pera", "Pomelo", "Uva"];
dom4.window.localStorage.setItem("el-changuito-v1", JSON.stringify({ stores: [{ id: "verdu", name: "Verdulería", emoji: "🥬", color: "#3E8914", note: "",
  sections: [{ id: "vd", name: "Algo de cada categoría", items: [{ id: "vf4", name: "Fruta", type: "pick", options: frutas4, picked: [], note: "", spec: "", have: false }] }] }] }));
dom4.window.fetch = () => Promise.resolve({ ok: true, json: () => Promise.resolve({ version: "11/08/2026",
  prices: { "Fruta": { p: 999, n: "la más barata hoy", s: "coto", u: "kg", op: Object.fromEntries(frutas4.map((f, i) => [f, { p: 1000 + i * 100, s: "coto", u: "kg" }])) } } }) });
dom4.window.eval(fs.readFileSync("app.js", "utf8"));
await esperarPintado(dom4.window);
const filas4 = () => dom4.window.document.querySelectorAll(".fila-toque").length;
const boton4 = (re) => [...dom4.window.document.querySelectorAll("button")].find((b) => re.test(b.textContent));

test("Pick con más de 10 opciones con precio: arranca compacto (8) con la píldora 'ver las 12'", () => {
  assert.equal(filas4(), 8);
  assert.ok(boton4(/^ver las 12 ▾$/), "falta la píldora para desplegar");
});
boton4(/^ver las 12 ▾$/).click();
await new Promise((r) => setTimeout(r, 100));
test("Pick: 'ver las 12' despliega todas las opciones y pasa a 'ver menos'", () => {
  assert.equal(filas4(), 12);
  assert.ok(boton4(/^ver menos ▴$/));
});
[...dom4.window.document.querySelectorAll(".fila-toque")].pop().click(); // elige una de las que estaban ocultas
await new Promise((r) => setTimeout(r, 80));
boton4(/^ver menos ▴$/).click();
await new Promise((r) => setTimeout(r, 100));
test("Pick: al compactar de nuevo, lo que elegiste sigue a la vista aunque esté fuera de las 8", () => {
  assert.equal(filas4(), 9);
  assert.ok(boton4(/^ver las 12 ▾$/));
  assert.match(boton4(/^Comprado/).textContent, /\(1\)/);
});


/* ---------- Migración v31: categorías de verdulería por lugar en el plato (11/12/2026) ----------
   Datos guardados con las categorías viejas, con estados, última compra y precios por opción mezclados.
   precios.json trae SOLO "Almidones" (con el nombre nuevo): tiene que llegarle; los demás quedan sin precio
   de pick (se borra: era de la categoría vieja) y con sus precios por opción repartidos. */
const verduVieja = () => ({ stores: [{ id: "verdu", name: "Verdulería", emoji: "🥬", color: "#3E8914", note: "", sections: [
  { id: "vs", name: "Siempre en stock", items: [{ id: "va", name: "Ajo", note: "", spec: "", have: true }] },
  { id: "vc", name: "Algo de cada categoría", items: [
    { id: "f", name: "Fruta", type: "pick", options: ["Banana"], picked: [], note: "", spec: "", have: true },
    { id: "se", name: "Solo ensalada", type: "pick", options: ["Apio", "Berro", "Lechuga", "Rabanitos", "Radicheta", "Rúcula"], picked: ["Apio"], note: "", spec: "", have: true,
      price: 2464, priceNote: "la más barata hoy: Lechuga", priceV: "10/12/2026", priceOp: { "Apio": { p: 5790, s: "dia", u: "kg" }, "Lechuga": { p: 2464, s: "coto", u: "kg" } } },
    { id: "es", name: "Estructurales", type: "pick", options: ["Berenjena", "Brócoli", "Hakusay", "Hinojo", "Repollo", "Zapallito", "Zucchini"], picked: ["Brócoli"], note: "Flexibles", spec: "", have: false,
      priceOp: { "Brócoli": { p: 3000, s: "dia", u: "kg" } } },
    { id: "ap", name: "Apoyo", type: "pick", options: ["Acelga", "Chaucha", "Espinaca", "Kale"], picked: ["Chaucha", "Espinaca"], note: "Flexibles", spec: "", have: true,
      price: 2000, priceNote: "la más barata hoy: Acelga", priceOp: { "Acelga": { p: 2000, s: "dia", u: "kg" }, "Chaucha": { p: 4000, s: "coto", u: "kg" } } },
    { id: "co", name: "Contundentes", type: "pick", options: ["Batata", "Calabaza", "Choclo", "Coliflor", "Mandioca", "Remolacha", "Zapallo anco"], picked: ["Batata", "Calabaza", "Coliflor"], note: "", spec: "", have: false,
      price: 2500, priceNote: "la más barata hoy: Calabaza", priceOp: { "Calabaza": { p: 2500, s: "dia", u: "kg" }, "Batata": { p: 3000, s: "coto", u: "kg" }, "Coliflor": { p: 3500, s: "dia", u: "kg" } } },
    { id: "hi", name: "Hierbas de terminación", type: "pick", options: ["Albahaca", "Cilantro", "Perejil"], picked: [], note: "", spec: "", have: true },
    { id: "ar", name: "Aromáticos de cocción", type: "pick", options: ["Puerro (frío)", "Verdeo (calor)"], picked: ["Verdeo (calor)"], note: "nota aromáticos", spec: "", have: false,
      priceOp: { "Verdeo (calor)": { p: 6000, s: "coto", u: "kg" } } },
  ] },
] }] });
const domV31 = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { url: "https://el-changuito.test/", pretendToBeVisual: true, runScripts: "outside-only" });
domV31.window.localStorage.setItem("el-changuito-v1", JSON.stringify(verduVieja()));
domV31.window.fetch = () => Promise.resolve({ ok: true, json: () => Promise.resolve({ version: "11/12/2026",
  prices: { "Almidones": { p: 2490, n: "la más barata hoy: Zapallo anco ($2.490/kg, DIA) · 3/4 con precio", s: "dia", u: "kg", op: { "Zapallo anco": { p: 2490, s: "dia", u: "kg" } } } } }) });
domV31.window.eval(fs.readFileSync("app.js", "utf8"));
await esperarPintado(domV31.window);
await new Promise((r) => setTimeout(r, 300));
const verduV31 = () => JSON.parse(domV31.window.localStorage.getItem("el-changuito-v1")).stores.find((s) => s.id === "verdu");
const pickV31 = (n) => verduV31().sections.flatMap((sec) => sec.items).find((it) => it.name === n);

test("migración v31: las categorías nuevas quedan en el lugar de las viejas, en orden, y no queda ninguna vieja", () => {
  const cat = verduV31().sections.find((sec) => sec.name === "Algo de cada categoría");
  assert.deepEqual(cat.items.map((it) => it.name), ["Fruta", "Crudos de ensalada", "Verduras de sartén", "Hojas de cocción", "Verduras de horno", "Almidones", "Hierbas de terminación", "Aromáticos"]);
  assert.deepEqual(cat.items.map((it) => it.id), ["f", "se", "es", "ap", "mig-verdu-horno", "co", "hi", "ar"]);
});

test("migración v31: opciones de cada categoría (Chaucha y Coliflor pasan a sartén, el anco a almidones)", () => {
  assert.deepEqual(pickV31("Crudos de ensalada").options, ["Achicoria", "Berro", "Escarola", "Lechuga", "Rabanitos", "Radicchio", "Radicheta", "Rúcula"]);
  assert.deepEqual(pickV31("Verduras de sartén").options, ["Alcaucil", "Berenjena", "Brócoli", "Chaucha", "Coliflor", "Espárragos", "Hakusay", "Hinojo", "Pak choi", "Repollitos de Bruselas", "Repollo", "Zapallito", "Zucchini"]);
  assert.deepEqual(pickV31("Hojas de cocción").options, ["Acelga", "Espinaca", "Kale"]);
  assert.deepEqual(pickV31("Verduras de horno").options, ["Calabaza", "Nabo", "Remolacha"]);
  assert.deepEqual(pickV31("Almidones").options, ["Batata", "Choclo", "Mandioca", "Zapallo anco"]);
});

test("migración v31: la última compra sigue a cada opción a su categoría nueva", () => {
  assert.deepEqual(pickV31("Crudos de ensalada").picked, []);
  assert.deepEqual(pickV31("Verduras de sartén").picked, ["Brócoli", "Chaucha", "Coliflor"]);
  assert.deepEqual(pickV31("Hojas de cocción").picked, ["Espinaca"]);
  assert.deepEqual(pickV31("Verduras de horno").picked, ["Calabaza"]);
  assert.deepEqual(pickV31("Almidones").picked, ["Batata"]);
});

test("migración v31: estado y nota de la categoría que renombra; horno nace con el estado de Contundentes", () => {
  assert.equal(pickV31("Crudos de ensalada").have, true);
  assert.equal(pickV31("Verduras de sartén").have, false);
  assert.equal(pickV31("Hojas de cocción").have, true);
  assert.equal(pickV31("Verduras de horno").have, false);
  assert.equal(pickV31("Almidones").have, false);
  assert.equal(pickV31("Verduras de sartén").note, "Flexibles");
  assert.equal(pickV31("Hojas de cocción").note, "Flexibles");
  assert.equal(pickV31("Verduras de horno").note, "");
});

test("migración v31: los precios por opción siguen a cada opción y el del pick viejo se borra", () => {
  assert.deepEqual(Object.keys(pickV31("Verduras de sartén").priceOp).sort(), ["Brócoli", "Chaucha", "Coliflor"]);
  assert.deepEqual(Object.keys(pickV31("Hojas de cocción").priceOp), ["Acelga"]);
  assert.deepEqual(Object.keys(pickV31("Verduras de horno").priceOp), ["Calabaza"]);
  assert.equal(pickV31("Hojas de cocción").price, 0); // era Acelga, la más barata de Apoyo: lo vuelve a traer precios.json
  assert.equal(pickV31("Verduras de horno").price, 0);
  assert.equal(pickV31("Crudos de ensalada").price, 0);
});

test("migración v32: el Apio pasa de Crudos de ensalada a Aromáticos (primero), con su última compra y su precio", () => {
  const aro = pickV31("Aromáticos");
  assert.deepEqual(aro.options, ["Apio", "Puerro (frío)", "Verdeo (calor)"]);
  assert.deepEqual(aro.picked, ["Apio", "Verdeo (calor)"]);
  assert.deepEqual(Object.keys(aro.priceOp).sort(), ["Apio", "Verdeo (calor)"]);
  assert.deepEqual(Object.keys(pickV31("Crudos de ensalada").priceOp), ["Lechuga"]);
});

test("migración v32: Aromáticos conserva id, nota y estado de Aromáticos de cocción", () => {
  const aro = pickV31("Aromáticos");
  assert.equal(aro.id, "ar");
  assert.equal(aro.note, "nota aromáticos");
  assert.equal(aro.have, false);
});

test("migración v31: precios.json con los nombres nuevos le llega a la categoría nueva", () => {
  const alm = pickV31("Almidones");
  assert.equal(alm.price, 2490);
  assert.match(alm.priceNote, /Zapallo anco/);
  assert.deepEqual(Object.keys(alm.priceOp), ["Zapallo anco"]);
});

{ // idempotente: lo ya migrado, al volver a abrir, no cambia
  const d = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { url: "https://el-changuito.test/", pretendToBeVisual: true, runScripts: "outside-only" });
  const guardado = domV31.window.localStorage.getItem("el-changuito-v1");
  d.window.localStorage.setItem("el-changuito-v1", guardado);
  d.window.fetch = domV31.window.fetch;
  d.window.eval(fs.readFileSync("app.js", "utf8"));
  await esperarPintado(d.window);
  await new Promise((r) => setTimeout(r, 300));
  test("migración v31: idempotente (abrir de nuevo no cambia nada)", () => {
    const sec = (raw) => JSON.parse(raw).stores.find((s) => s.id === "verdu").sections;
    assert.deepEqual(sec(d.window.localStorage.getItem("el-changuito-v1")), sec(guardado));
  });
}

{ // v32 sobre datos ya migrados a v31: apio a Aromáticos, sartén suma Pak choi y Repollitos de Bruselas en orden
  const d = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { url: "https://el-changuito.test/", pretendToBeVisual: true, runScripts: "outside-only" });
  d.window.localStorage.setItem("el-changuito-v1", JSON.stringify({ stores: [{ id: "verdu", name: "Verdulería", emoji: "🥬", color: "#3E8914", note: "", sections: [
    { id: "vc", name: "Algo de cada categoría", items: [
      { id: "se", name: "Crudos de ensalada", type: "pick", options: ["Apio", "Berro", "Lechuga"], picked: ["Lechuga"], note: "", spec: "", have: false },
      { id: "es", name: "Verduras de sartén", type: "pick", options: ["Hakusay", "Hinojo", "Repollo", "Zapallito"], picked: ["Repollo"], note: "Flexibles", spec: "", have: true },
      { id: "ar", name: "Aromáticos de cocción", type: "pick", options: ["Puerro (frío)", "Verdeo (calor)"], picked: [], note: "", spec: "", have: true },
    ] },
  ] }] }));
  // precios.json vacío: aplicar la foto dispara el guardado (el primer pintado no guarda)
  d.window.fetch = () => Promise.resolve({ ok: true, json: () => Promise.resolve({ version: "11/12/2026", prices: {} }) });
  d.window.eval(fs.readFileSync("app.js", "utf8"));
  await esperarPintado(d.window);
  await new Promise((r) => setTimeout(r, 600));
  const pick = (n) => JSON.parse(d.window.localStorage.getItem("el-changuito-v1")).stores[0].sections[0].items.find((it) => it.name === n);
  test("migración v32 desde v31: sartén suma Pak choi y Repollitos de Bruselas en orden alfabético, conservando lo elegido", () => {
    assert.deepEqual(pick("Verduras de sartén").options, ["Hakusay", "Hinojo", "Pak choi", "Repollitos de Bruselas", "Repollo", "Zapallito"]);
    assert.deepEqual(pick("Verduras de sartén").picked, ["Repollo"]);
    assert.equal(pick("Verduras de sartén").have, true);
  });
  test("migración v33: Crudos de ensalada suma Achicoria, Escarola y Radicchio en orden alfabético, sin tocar lo elegido", () => {
    assert.deepEqual(pick("Crudos de ensalada").picked, ["Lechuga"]);
    assert.equal(pick("Crudos de ensalada").id, "se");
  });
  test("migración v32 desde v31: el Apio sin comprar pasa a Aromáticos sin marcarse; Crudos conserva su estado", () => {
    assert.deepEqual(pick("Crudos de ensalada").options, ["Achicoria", "Berro", "Escarola", "Lechuga", "Radicchio"]); // + v33
    assert.deepEqual(pick("Crudos de ensalada").picked, ["Lechuga"]);
    assert.equal(pick("Crudos de ensalada").have, false);
    assert.deepEqual(pick("Aromáticos").options, ["Apio", "Puerro (frío)", "Verdeo (calor)"]);
    assert.deepEqual(pick("Aromáticos").picked, []);
    assert.ok(!pick("Aromáticos de cocción"));
  });
}

/* ---------- "A veces en stock" → "Siempre en stock" en plena temporada (01/12/2026) ----------
   App con la FECHA FIJA (el resultado no depende del mes en que corra el test): en enero el Tomate
   está en pico y Limón/Palta no; en julio, al revés. Es solo vista: lo guardado no se mueve. */
const appEnFecha = async (anio, mes, sections) => {
  const d = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { url: "https://el-changuito.test/", pretendToBeVisual: true, runScripts: "outside-only" });
  d.window.eval(`(() => { const R = Date; const FIJO = new R(${anio}, ${mes - 1}, 15, 12).getTime();
    class F extends R { constructor(...a) { super(...(a.length ? a : [FIJO])); } static now() { return FIJO; } }
    window.Date = F; })()`);
  d.window.localStorage.setItem("el-changuito-v1", JSON.stringify({ stores: [{ id: "verdu", name: "Verdulería", emoji: "🥬", color: "#3E8914", note: "", sections }] }));
  d.window.fetch = () => Promise.reject(new Error("sin red en el test"));
  d.window.eval(fs.readFileSync("app.js", "utf8"));
  await esperarPintado(d.window);
  return d;
};
const it5 = (id, name, have) => ({ id, name, note: "", spec: "", have });
// Bloque de una sección en Comprar: el span del título → su botón → el div de la sección
const bloque = (d, nombre) => {
  const span = [...d.window.document.querySelectorAll("span")].find((x) => x.textContent === nombre);
  return span ? span.parentElement.parentElement : null;
};

const dom5 = await appEnFecha(2027, 1, [
  { id: "s1", name: "Siempre en stock", items: [it5("a", "Ajo", false), it5("z", "Zanahoria", false)] },
  { id: "s2", name: "A veces en stock", items: [it5("l", "Limón", false), it5("p", "Palta", false), it5("t", "Tomate", false)] },
]);

test("Temporada (enero): el Tomate en plena temporada se ve en 'Siempre en stock', en orden; Limón y Palta siguen en 'A veces'", () => {
  const siempre = bloque(dom5, "Siempre en stock"), aVeces = bloque(dom5, "A veces en stock");
  assert.ok(siempre && aVeces, "faltan las secciones en Comprar");
  assert.match(siempre.textContent, /Ajo[\s\S]*Tomate[\s\S]*Zanahoria/);
  const data = JSON.parse(dom5.window.localStorage.getItem("el-changuito-v1"));
  assert.deepEqual(data.stores[0].sections[1].items.map((i) => i.name), ["Limón", "Palta", "Tomate"], "lo guardado no se mueve");
});

await abrirEn(dom5, /Verdulería/, /A veces en stock/); // una sección a la vez: se abre la otra

test("Temporada (enero): en 'A veces en stock' quedan Limón y Palta, sin el Tomate", () => {
  const aVeces = bloque(dom5, "A veces en stock");
  assert.match(aVeces.textContent, /Limón[\s\S]*Palta/);
  assert.doesNotMatch(aVeces.textContent, /Tomate/);
});

await abrirEn(dom5, /Verdulería/, /Siempre en stock/);

[...bloque(dom5, "Siempre en stock").querySelectorAll('button[aria-label="Marcar como comprado"]')]
  .find((b) => b.parentElement.textContent.includes("Tomate")).click();
await new Promise((r) => setTimeout(r, 450)); // la app guarda con 300 ms de demora

test("Temporada (enero): comprar el Tomate desde 'Siempre en stock' lo marca en su sección real ('A veces en stock')", () => {
  const data = JSON.parse(dom5.window.localStorage.getItem("el-changuito-v1"));
  const [siempre, aVeces] = data.stores[0].sections;
  assert.equal(aVeces.items.find((i) => i.name === "Tomate").have, true);
  assert.ok(!siempre.items.some((i) => i.name === "Tomate"), "no se duplica en Siempre");
  assert.equal(aVeces.items.find((i) => i.name === "Palta").have, false, "lo demás no se toca");
});

const dom6 = await appEnFecha(2027, 7, [
  { id: "s1", name: "Siempre en stock", items: [it5("a", "Ajo", false), it5("z", "Zanahoria", true)] },
  { id: "s2", name: "A veces en stock", items: [it5("l", "Limón", false), it5("p", "Palta", false)] },
]);

test("Temporada (julio): Limón y Palta en plena temporada pasan a 'Siempre en stock' y 'A veces' vacía no se muestra", () => {
  const siempre = bloque(dom6, "Siempre en stock");
  assert.match(siempre.textContent, /Ajo[\s\S]*Limón[\s\S]*Palta/);
  assert.equal(bloque(dom6, "A veces en stock"), null);
});

[...dom6.window.document.querySelectorAll("button")].find((b) => /^📋Listas$/.test(b.textContent)).click();
await new Promise((r) => setTimeout(r, 80));
[...dom6.window.document.querySelectorAll("button")].find((b) => /Verdulería/.test(b.textContent)).click();
await new Promise((r) => setTimeout(r, 80));

test("Temporada (julio): en Listas tampoco aparece la sección 'A veces' vacía; 'Siempre en stock' cuenta los 4", () => {
  const texto = dom6.window.document.body.textContent;
  assert.match(texto, /Siempre en stock/);
  assert.doesNotMatch(texto, /A veces en stock/);
  assert.match(texto, /4 ítems|3 por comprar/);
});

/* ---------- Carnicería: recomendación por comida (05/12/2026) ----------
   App con la fecha fija y solo COTO/Carnicería. Sin red usa los precios normales embebidos
   (src/carnes.js); con `carnes` en precios.json usa los del día, rebajas incluidas. */
const appCarne = async (anio, mes, items, carnes, prices = {}) => {
  const d = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { url: "https://el-changuito.test/", pretendToBeVisual: true, runScripts: "outside-only" });
  d.window.eval(`(() => { const R = Date; const FIJO = new R(${anio}, ${mes - 1}, 15, 12).getTime();
    class F extends R { constructor(...a) { super(...(a.length ? a : [FIJO])); } static now() { return FIJO; } }
    window.Date = F; })()`);
  d.window.localStorage.setItem("el-changuito-v1", JSON.stringify({ stores: [{ id: "coto", name: "COTO", emoji: "🥩", color: "#E4572E", note: "",
    sections: [{ id: "ca", name: "Carnicería", banner: "carne", items }] }] }));
  d.window.fetch = carnes
    ? () => Promise.resolve({ ok: true, json: () => Promise.resolve({ version: "05/12/2026", prices, carnes }) })
    : () => Promise.reject(new Error("sin red en el test"));
  d.window.eval(fs.readFileSync("app.js", "utf8"));
  await esperarPintado(d.window);
  await new Promise((r) => setTimeout(r, 150)); // el fetch de precios.json y su repintado
  return d;
};
const botonDe = (d, re) => [...d.window.document.querySelectorAll("button")].find((b) => re.test(b.textContent));

// Julio (frío), sin red, con el esquema viejo guardado: el Combo por comprar y el Roast beef en stock
const dom7 = await appCarne(2027, 7, [
  { id: "c1", name: "Asado", note: "", spec: "", have: true },
  { id: "c2", name: "Combo de temporada", note: "", spec: "", have: false, dyn: "combo", price: 16898, priceNote: "falda $6.999/kg + osobuco $9.899/kg · estimo 1 kg de c/u", priceV: "30/11/2026" },
  { id: "c3", name: "Roast beef", note: "", spec: "", have: true, dyn: "roast", price: 14999, priceNote: "Roast Beef Estancias Coto · $14.999/kg", priceV: "30/11/2026" },
]);

test("v26 + v27: el Combo por comprar y el Roast beef pasan a ser el ítem 'Vaca', por comprar y sin los cortes fijos", () => {
  const texto = dom7.window.document.body.textContent;
  assert.match(texto, /VacaPara lo de estación/);
  assert.doesNotMatch(texto, /Combo de temporada|Carne de temporada|Cortes vacunos|Roast beef Estancias|falda \$6\.999|Vacío o tapa de asado/);
  assert.match(texto, /Temporada de frío/);
  assert.match(texto, /Para lo de estación \(braseados, estofados y guisos\) · el corte lo elige el precio de hoy/);
  assert.ok(botonDe(dom7, /^✓ Lo recomendado$/) && botonDe(dom7, /^\+ una comida en particular ▾$/));
});

const tocar = async (d, re) => { botonDe(d, re).click(); await new Promise((r) => setTimeout(r, 100)); };

test("Carne (julio, sin rebajas): a la vista solo las 8 comidas de frío, una fila cada una, con su mejor compra y el costo por porción", () => {
  const texto = dom7.window.document.body.textContent;
  assert.match(texto, /Primero lo de olla y horno[\s\S]*hoy sin rebajas, todo a precio normal/);
  assert.match(texto, /BraseadosAzotillo\$ 2\.440▾EstofadosAzotillo\$ 2\.440▾GuisosAzotillo\$ 1\.830▾/);
  assert.match(texto, /Carne al hornoMarucha\$ 2\.950▾/);
  assert.doesNotMatch(texto, /Salteados|Milanesas|Vitel toné|Carne cruda/); // el resto, detrás de las píldoras
  assert.ok(botonDe(dom7, /^Todo el año · 4 ▾$/) && botonDe(dom7, /^De calor · 2 ▾$/) && botonDe(dom7, /^Poco frecuentes · 2 ▾$/));
  assert.doesNotMatch(texto, /freezer|Para subir/);
});

test("Vaca: el precio es 1 kg de la mejor compra y 1 kg del corte para subir, entra en el total y la nota dice de cuándo es", () => {
  const texto = dom7.window.document.body.textContent;
  assert.match(texto, /→ al 04\/12 convenía azotillo \$10\.999\/kg \+ osobuco \$9\.899\/kg · estimo 1 kg de c\/u/); // sin red: los precios embebidos
  assert.match(texto, /Total estimado\$ 20\.898/);
});

await tocar(dom7, /^BraseadosAzotillo/);
await tocar(dom7, /^ver los \d+ cortes ▾$/);

test("Carne: tocar una comida despliega el detalle (precio por kilo, para subir) y 'ver los N cortes' el ranking", () => {
  const texto = dom7.window.document.body.textContent;
  assert.match(texto, /\$ 10\.999\/kg · la porción de 200 g/);
  assert.match(texto, /Para subir: osobuco, \$ 390 más \(nota 10,0 contra 8,7\)/);
  assert.match(texto, /Azotillonota 8,7\$ 10\.999\/kg\$ 2\.440Falda/); // ordenado de mejor a peor compra
  assert.match(texto, /De mejor a peor compra/);
});

await tocar(dom7, /^Todo el año · 4 ▾$/);
await tocar(dom7, /^HamburguesasAzotillo/);
await tocar(dom7, /^ver los \d+ cortes ▾$/);

test("Hamburguesas: la falda (con hueso) no se recomienda aunque rinda más; queda en el ranking con el motivo", () => {
  const texto = dom7.window.document.body.textContent;
  assert.match(texto, /MilanesasMarucha\$ 2\.220▾HamburguesasAzotillo\$ 1\.830▴/);
  assert.match(texto, /Faldanota [\d,]+\$ 6\.999\/kg\$ 1\.750No la recomiendo: viene con hueso: deshuesarla en crudo para picarla es muy engorroso\./);
  assert.match(texto, /EmpanadasFalda\$ 6\.360▾/); // en empanadas se cocina con el hueso: sigue primera
});

await tocar(dom7, /^Poco frecuentes · 2 ▾$/);
await tocar(dom7, /^Carne cruda/);

test("Poco frecuentes: vitel toné y carne cruda van en su grupo, la cruda última y con la advertencia; abrir un grupo cierra el otro", () => {
  const texto = dom7.window.document.body.textContent;
  assert.match(texto, /Vitel tonéPalomita\$ 1\.650▾Carne crudaCuadril\$ 2\.180▴/);
  assert.match(texto, /⚠ Solo de consulta: la carne de mostrador no tiene controles bromatológicos suficientes para comerse cruda\./);
  assert.doesNotMatch(texto, /Milanesas|Hamburguesas/);
  assert.ok(botonDe(dom7, /^Poco frecuentes · 2 ▴$/) && botonDe(dom7, /^Todo el año · 4 ▾$/));
});

// Diciembre (calor) con rebajas publicadas por el robot HOY; la carne está en stock y no hay nada pendiente
const carnes8 = { f: "15/12/2026", cortes: {
  "Marucha": { p: 11599, pn: 12999, n: "Marucha", url: "https://www.coto.com.ar/productos/marucha-x-kg-/_/R-00043060-00043060-200" },
  "Arañita": { p: 17899, n: "Arañita" }, "Bife ancho con hueso": { p: 14999, n: "Bife Ancho" }, "Ojo de bife": { p: 22999, n: "Ojo De Bife Coto" },
  "Bife de chorizo": { p: 15990, pn: 21999, n: "Bife De Chorizo Coto" }, "Cuadril": { p: 18499, n: "Cuadril Selección" }, "Palomita": { p: 15699, n: "Palomita" },
  "Falda": { p: 6999, n: "Falda" }, "Azotillo": { p: 10999, n: "Azotillo" }, "Osobuco": { p: 7900, pn: 9899, n: "Osobuco De Garron" },
  "Roast beef": { p: 14999, n: "Roast Beef Estancias Coto" }, "Peceto": { p: 20999, n: "Peceto Estancias Coto" },
  // solo para «Caldo y fondo»: no entran en ninguna comida ni en los avisos de rebaja
  "Espinazo": { p: 3499, pn: 3990, n: "Espinazo" }, "Hueso": { p: 3999, pn: 4499, n: "Hueso" }, "Chiquizuela": { p: 6499, n: "Chiquizuela" },
} };
const dom8 = await appCarne(2026, 12, [
  { id: "c1", name: "Asado", note: "", spec: "", have: true },
  { id: "c2", name: "Carne de temporada", note: "", spec: "", have: true, dyn: "carne" }, // nombre anterior: v27 lo renombra
], carnes8);

test("Carne en stock y rebajas hoy: Comprar avisa qué cortes convienen, para qué, y cuáles van al freezer (sin nombrar la carne cruda)", () => {
  const texto = dom8.window.document.body.textContent;
  assert.match(texto, /Nada pendiente/);
  assert.match(texto, /🥩 Carnicería rebajada hoy · 3 que convienen/);
  assert.ok(botonDe(dom8, /^\+ a Comprar$/));
  assert.match(texto, /Bife de chorizo-27% · normal \$ 21\.999\$ 15\.990\/kgPara bifes/);
  assert.match(texto, /Marucha-11% · normal \$ 12\.999\$ 11\.599\/kgPara bifes, salteados/);
  assert.match(texto, /Osobuco-20% · normal \$ 9\.899\$ 7\.900\/kg[\s\S]*🧊 Para el freezer: braseados, estofados/);
  assert.match(texto, /En el freezer la carne aguanta 6 meses: lo que compres hoy llega hasta junio/);
  assert.doesNotMatch(texto, /cruda|vitel/i);
});

botonDe(dom8, /^\+ a Comprar$/).click();
await new Promise((r) => setTimeout(r, 450)); // la app guarda con 300 ms de demora

test("Carne (diciembre, con rebajas): '+ a Comprar' la pasa a pendiente; a la vista bifes y salteados con la marucha rebajada", () => {
  const data = JSON.parse(dom8.window.localStorage.getItem("el-changuito-v1"));
  const item = data.stores.find((s) => s.id === "coto").sections.find((sec) => sec.name === "Carnicería").items.find((i) => i.name === "Vaca");
  assert.equal(item.have, false);
  assert.equal(item.price || 0, 0, "el precio de la recomendación no se guarda");
  const texto = dom8.window.document.body.textContent;
  assert.doesNotMatch(texto, /Carnicería rebajada hoy/); // con la carne pendiente, la recomendación va en su fila
  assert.match(texto, /Temporada de calor/);
  assert.match(texto, /Primero lo de plancha, que se hace rápido\. Precios de COTO del 15\/12\/2026\./);
  assert.match(texto, /BifesMarucha · rebajada -11%\$ 3\.300▾SalteadosMarucha · rebajada -11%\$ 1\.980▾/);
  assert.ok(botonDe(dom8, /^Todo el año · 4 ▾$/) && botonDe(dom8, /^De frío · \d ▾$/) && botonDe(dom8, /^Poco frecuentes · 2 ▾$/) && botonDe(dom8, /^🧊 Para el freezer · \d ▾$/));
  // la estimación sigue a la rebaja: para salteados, el segundo corte ya no es la arañita sino el bife de chorizo rebajado
  assert.match(texto, /→ hoy conviene marucha \$11\.599\/kg \(rebajada -11%, normal \$12\.999\) \+ bife de chorizo \$15\.990\/kg \(rebajada -27%, normal \$21\.999\) · estimo 1 kg de c\/u/);
  assert.match(texto, /Total estimado\$ 27\.589/);
});

await tocar(dom8, /^BifesMarucha/);
await tocar(dom8, /^🧊 Para el freezer · \d ▾$/);

test("Carne (diciembre, con rebajas): el detalle de bifes muestra la rebaja y el bife de chorizo para subir; el freezer, lo rebajado que sirve para el frío", () => {
  const texto = dom8.window.document.body.textContent;
  assert.match(texto, /\$ 11\.599\/kg · la porción de 250 grebajada -11% · normal \$ 12\.999/);
  assert.match(texto, /Para subir: bife de chorizo, \$ 1\.050 más \(nota 8,8 contra 7,5\) · rebajada -27%/);
  assert.match(texto, /Rebajados hoy que sirven para el frío: en el freezer aguantan 6 meses, hasta junio[\s\S]*Osobuco-20%/);
  const link = [...dom8.window.document.querySelectorAll("a")].find((a) => /marucha-x-kg/.test(a.href));
  assert.ok(link, "falta el link a la página del corte en COTO");
});

await tocar(dom8, /Temporada$/);

test("Temporada: arranca en la quinta, como siempre; la carnicería está a un toque en el selector de arriba", () => {
  const texto = dom8.window.document.body.textContent;
  assert.match(texto, /Frutas en temporada/);
  assert.doesNotMatch(texto, /Carnicería COTO · qué conviene|BifesMarucha/);
  assert.ok(botonDe(dom8, /^🥬 Quinta$/) && botonDe(dom8, /^🥩 Carnicería$/));
});

await tocar(dom8, /^🥩 Carnicería$/);

test("Temporada · Carnicería: entra en una pantalla: las comidas de la estación y las de todo el año en filas, el resto en píldoras", () => {
  const texto = dom8.window.document.body.textContent;
  assert.match(texto, /Carnicería COTO · qué conviene/);
  assert.match(texto, /Temporada de calor/);
  assert.match(texto, /BifesMarucha · rebajada -11%\$ 3\.300▾SalteadosMarucha · rebajada -11%\$ 1\.980▾/);
  assert.match(texto, /Milanesas[\s\S]*Hamburguesas[\s\S]*Empanadas[\s\S]*Asado a la parrilla/); // "Todo el año" arranca abierto
  assert.doesNotMatch(texto, /Frutas en temporada|Braseados|Carne cruda|Combo:|Roast beef:/);
  assert.ok(botonDe(dom8, /^Todo el año · 4 ▴$/) && botonDe(dom8, /^De frío · \d ▾$/) && botonDe(dom8, /^Poco frecuentes · 2 ▾$/));
});

await tocar(dom8, /^J$/); // la tira de meses: junio y julio empiezan con J; el primero es junio (frío)

test("Temporada, mirando un mes de frío: cambia el orden (olla primero) y no ofrece freezer (las rebajas son de hoy)", () => {
  const texto = dom8.window.document.body.textContent;
  assert.match(texto, /Temporada de frío/);
  assert.match(texto, /Primero lo de olla y horno/);
  assert.match(texto, /Braseados/);
  assert.ok(botonDe(dom8, /^De calor · 2 ▾$/));
  assert.equal(botonDe(dom8, /Para el freezer/), undefined);
});

test("Puchero y caldo ya no van juntos: la comida es «Puchero» y el caldo tiene su píldora, antes de «Poco frecuentes»", () => {
  const texto = dom8.window.document.body.textContent;
  assert.match(texto, /PucheroOsobuco/);
  assert.doesNotMatch(texto, /Puchero y caldo/);
  const pildoras = [...dom8.window.document.querySelectorAll("button")].map((b) => b.textContent).filter((t) => /^(Todo el año|De calor|Achuras|Caldo y fondo|Poco frecuentes) · \d/.test(t)).map((t) => t.split(" · ")[0]);
  assert.deepEqual(pildoras, ["Todo el año", "De calor", "Caldo y fondo", "Poco frecuentes"]);
  assert.doesNotMatch(texto, /Espinazo|Chiquizuela/); // plegado: solo de consulta
});

await tocar(dom8, /^Caldo y fondo · 7 ▾$/);

test("Caldo y fondo: por litro (medio kilo), con hueso, espinazo y chiquizuela; de mejor a peor compra, con la rebaja del día", () => {
  const texto = dom8.window.document.body.textContent;
  assert.match(texto, /Para el caldo solo: acá la carne no se cuenta \(si te la vas a comer, es un puchero\)\. Se combinan: uno que dé sabor y, para el cuerpo, chiquizuela\. Estimo medio kilo por litro\./);
  assert.match(texto, /De mejor a peor compra hoy \(nota por peso gastado\)\. A la derecha, lo que cuesta el litro de caldo\./);
  assert.match(texto, /Espinazo\$ 3\.499\/kg\$ 1\.750rebajada -12% · normal \$ 3\.990Nota 7,9[\s\S]*Hueso\$ 3\.999\/kg\$ 2\.000rebajada -11% · normal \$ 4\.499Nota 7,2[\s\S]*Osobuco\$ 7\.900\/kg\$ 3\.950rebajada -20% · normal \$ 9\.899Nota 9,5[\s\S]*Falda\$ 6\.999\/kg\$ 3\.500Nota 8,2[\s\S]*Chiquizuela\$ 6\.499\/kg\$ 3\.250Nota 7,3 · Cartílago de la rodilla[\s\S]*Azotillo[\s\S]*Roast beef\$ 14\.999\/kg\$ 7\.500Nota 6,8/);
});

/* ---------- Qué voy a comprar: lo recomendado y/o comidas puntuales (05/12/2026) ----------
   Datos viejos con el Asado POR COMPRAR y la carne en stock. Diciembre, sin red (precios normales
   embebidos). El Asado sale sin dejar el asado elegido: se elige a mano, también desde Listas. */
const dom9 = await appCarne(2026, 12, [
  { id: "c1", name: "Asado", note: "Vacío o tapa de asado + tira de asado", spec: "", have: false, price: 26498, priceNote: "tapa de asado $13.499/kg + tira $12.999/kg · estimo 1 kg de c/u", priceV: "30/11/2026" },
  { id: "c2", name: "Carne de temporada", note: "", spec: "", have: true, dyn: "carne" },
]);
const itemCarne9 = () => JSON.parse(dom9.window.localStorage.getItem("el-changuito-v1")).stores.find((s) => s.id === "coto")
  .sections.find((sec) => sec.name === "Carnicería").items.find((i) => i.dyn === "carne");

test("v27: el Asado que estaba por comprar sale sin dejar el asado elegido por default; 'Vaca' sigue en stock", () => {
  const texto = dom9.window.document.body.textContent;
  assert.match(texto, /Nada pendiente/);
  assert.doesNotMatch(texto, /Asado a la parrilla|Vacío o tapa de asado/);
});

// Desde LISTAS: marcar "Vaca" por comprar y elegir ahí mismo qué (sin pasar por Comprar)
await tocar(dom9, /^📋Listas$/);
await tocar(dom9, /COTO/);
await tocar(dom9, /^Carnicería/);

test("Listas: 'Vaca' en stock no muestra el selector; la sección quedó en orden alfabético", () => {
  const texto = dom9.window.document.body.textContent;
  assert.match(texto, /Pollo entero[\s\S]*Vaca/);
  assert.doesNotMatch(texto, /Qué voy a comprar|Asado a la parrilla/);
});

[...dom9.window.document.querySelectorAll(".fila-toque")].find((d) => /Vaca/.test(d.textContent)).click();
await new Promise((r) => setTimeout(r, 120));

test("Listas: al marcarla por comprar aparece ahí mismo 'Qué voy a comprar', con lo recomendado ya marcado", () => {
  const texto = dom9.window.document.body.textContent;
  assert.match(texto, /Vaca· por comprar/);
  assert.match(texto, /Qué voy a comprar/);
  assert.ok(botonDe(dom9, /^✓ Lo recomendado$/) && botonDe(dom9, /^\+ una comida en particular ▾$/));
  assert.equal(botonDe(dom9, /Asado a la parrilla/), undefined, "el asado no viene elegido");
});

await tocar(dom9, /^\+ una comida en particular ▾$/);
await tocar(dom9, /^Asado a la parrilla$/);
await new Promise((r) => setTimeout(r, 400)); // la app guarda con 300 ms de demora

test("Listas: elegir una comida no cambia el estado del ítem (sigue por comprar) y la selección queda guardada", () => {
  const it = itemCarne9();
  assert.equal(it.have, false);
  assert.equal(it.name, "Vaca");
  assert.deepEqual(it.sel, ["reco", "parrilla"]);
  const texto = dom9.window.document.body.textContent;
  assert.ok(botonDe(dom9, /^✓ Asado a la parrilla$/));
  assert.match(texto, /Para lo de estación \(bifes y salteados\) \+ asado a la parrilla · el corte lo elige el precio de hoy/);
  assert.match(texto, /al 04\/12 convenía marucha \$12\.999\/kg \+ bife ancho con hueso \$14\.999\/kg \+ falda \$6\.999\/kg \+ tapa de asado \$13\.499\/kg · estimo 1 kg de c\/u/);
});

await tocar(dom9, /Comprar$/);

test("Comprar: lo elegido en Listas ya está: lo recomendado + el asado (con hueso + estilo vacío), primero y marcado", () => {
  const texto = dom9.window.document.body.textContent;
  assert.match(texto, /VacaPara lo de estación \(bifes y salteados\) \+ asado a la parrilla/);
  assert.match(texto, /Total estimado\$ 48\.496/);
  assert.ok(botonDe(dom9, /^✓ Lo recomendado$/) && botonDe(dom9, /^✓ Asado a la parrilla$/));
  assert.match(texto, /🛒 Asado a la parrillaFalda \+ tapa de asado\$ 3\.580▾BifesMarucha\$ 3\.690▾/);
});

await tocar(dom9, /^🛒 Asado a la parrilla/);

test("Asado: el detalle muestra un corte de cada tipo, mitad y mitad, con las alternativas (la tira, el vacío…)", () => {
  const texto = dom9.window.document.body.textContent;
  assert.match(texto, /Un corte de cada tipo, mitad y mitad/);
  assert.match(texto, /Con hueso: falda · \$ 6\.999\/kg · \$ 1\.590 los 125 g/);
  assert.match(texto, /O si no: asado de tira \$ 12\.999\/kg \(\$ 2\.320, nota 9,0\) — nota de falda: 7,5/);
  assert.match(texto, /Estilo vacío: tapa de asado · \$ 13\.499\/kg · \$ 1\.990 los 125 g/);
  assert.match(texto, /O si no: matambre[\s\S]*vacío \$ 18\.499\/kg[\s\S]*tapa de cuadril \(picaña\)/);
});

await tocar(dom9, /^\+ una comida en particular ▾$/);
await tocar(dom9, /^Empanadas$/);
await new Promise((r) => setTimeout(r, 400));

test("Selección múltiple: lo recomendado + asado + empanadas; cada una suma su corte y el que se repite junta kilos", () => {
  const texto = dom9.window.document.body.textContent;
  assert.deepEqual(itemCarne9().sel, ["reco", "parrilla", "empanadas"]);
  assert.match(texto, /Para lo de estación \(bifes y salteados\) \+ asado a la parrilla \+ empanadas · el corte lo elige el precio de hoy/);
  assert.match(texto, /→ al 04\/12 convenía marucha \$12\.999\/kg \+ bife ancho con hueso \$14\.999\/kg \+ falda ×2 \$6\.999\/kg \+ tapa de asado \$13\.499\/kg · estimo 1 kg por cada uso/);
  assert.match(texto, /Total estimado\$ 55\.495/);
  assert.ok(botonDe(dom9, /^✓ Lo recomendado$/) && botonDe(dom9, /^✓ Empanadas$/) && botonDe(dom9, /^✓ Asado a la parrilla$/));
  assert.ok(botonDe(dom9, /^Hamburguesas$/) && botonDe(dom9, /^Carne cruda$/), "con el selector abierto se ven todas las comidas");
  assert.match(texto, /🛒 EmpanadasFalda\$ 6\.360▾🛒 Asado a la parrilla[\s\S]*BifesMarucha\$ 3\.690▾SalteadosMarucha\$ 2\.220▾Todo el año · 2 ▾/); // elegidas primero, después la estación
});

await tocar(dom9, /^✓ Empanadas$/);
await tocar(dom9, /^✓ Asado a la parrilla$/);
await tocar(dom9, /^✓ Lo recomendado$/);
await new Promise((r) => setTimeout(r, 400));

test("Selección: nunca queda vacía; al destildar lo último vuelve 'Lo recomendado' (ya sin arañita: mejor compra + para subir)", () => {
  assert.deepEqual(itemCarne9().sel, ["reco"]);
  assert.ok(botonDe(dom9, /^✓ Lo recomendado$/));
  const texto = dom9.window.document.body.textContent;
  assert.match(texto, /→ al 04\/12 convenía marucha \$12\.999\/kg \+ bife ancho con hueso \$14\.999\/kg · estimo 1 kg de c\/u/);
  assert.match(texto, /Total estimado\$ 27\.998/);
});

await tocar(dom9, /^Hamburguesas$/);
[...dom9.window.document.querySelectorAll('button[aria-label="Marcar como comprado"]')][0].click();
await new Promise((r) => setTimeout(r, 450));

test("Al comprarla, la selección se limpia: la próxima vez arranca de nuevo en lo recomendado", () => {
  const it = itemCarne9();
  assert.equal(it.have, true);
  assert.deepEqual(it.sel, []);
  assert.equal(it.name, "Vaca");
});

// v28: datos de un build intermedio, con el nombre anterior y el asado marcado por default
const dom10 = await appCarne(2026, 12, [
  { id: "c2", name: "Cortes vacunos recomendados", note: "", spec: "", have: false, dyn: "carne", sel: ["parrilla"] },
  { id: "c3", name: "Pollo entero", note: "Refrigerado (no congelado)", spec: "", have: true },
]);

test("v28: 'Cortes vacunos recomendados' pasa a 'Vaca', después de Pollo entero, y el asado preelegido se limpia (queda lo recomendado)", () => {
  const texto = dom10.window.document.body.textContent;
  assert.match(texto, /VacaPara lo de estación \(bifes y salteados\) · el corte lo elige el precio de hoy/);
  assert.doesNotMatch(texto, /Cortes vacunos recomendados|🛒|✓ Asado a la parrilla/);
  assert.ok(botonDe(dom10, /^✓ Lo recomendado$/));
});

/* ---------- Stock por sucursal (aviso corto) y achuras (05/12/2026) ----------
   El robot publica `suc` (posiciones de la lista de sucursales con stock; [] = ninguna) y
   `carnes.achuras`. El stock NO cambia la recomendación: solo se avisa. */
const carnes11 = { f: "15/12/2026", sucursales: 2, cortes: {
  "Marucha": { p: 11599, pn: 12999, n: "Marucha", suc: [] },
  "Arañita": { p: 17899, n: "Arañita", suc: [1, 2] }, "Bife ancho con hueso": { p: 14999, n: "Bife Ancho", suc: [2] },
  "Bife de chorizo": { p: 21999, n: "Bife De Chorizo Coto", suc: [1] }, "Falda": { p: 6999, n: "Falda", suc: [] }, "Azotillo": { p: 10999, n: "Azotillo", suc: [1] },
}, achuras: {
  "Molleja": { p: 25000, n: "Molleja", suc: [1] }, "Chinchulín": { p: 6500, n: "Chinchulin", suc: [] }, "Riñón": { p: 4800, n: "Riñón", suc: [1, 2] },
  "Chorizo": { p: 8999, pn: 10800, n: "Chorizo De Cerdo CIUDAD DEL LAGO", suc: [2], url: "https://www.coto.com.ar/productos/chorizo-de-cerdo/_/R-1" },
  "Lengua": { p: 10000, n: "Lengua", suc: [1] }, "Morcilla": { p: 8300, n: "Morcilla Vasca CIUDAD DEL LAGO", suc: [1] },
} };
const dom11 = await appCarne(2026, 12, [
  { id: "a1", name: "Achura", type: "pick", options: ["Molleja", "Chinchulín", "Riñón", "Chorizo", "Lengua", "Morcilla"], picked: ["Molleja"], note: "", spec: "", have: true },
  { id: "p1", name: "Pollo entero", note: "Refrigerado (no congelado)", spec: "", have: false },
  { id: "c2", name: "Vaca", note: "", spec: "", have: false, dyn: "carne" },
], carnes11, { "Pollo entero": { p: 13197, n: "Pollo Entero Fresco X Uni (4 Kg) Refrigerado · $3.299/kg", suc: [] } });

test("Stock: la marucha no está en ninguna sucursal y se recomienda igual, con el aviso vacío; el resto, con su número", () => {
  const texto = dom11.window.document.body.textContent;
  assert.match(texto, /BifesMarucha \(suc\. —\) · rebajada -11%\$ 3\.300▾/);
  // con la marucha rebajada no queda ningún corte «para subir» a tiro: la misma para bifes y salteados
  assert.match(texto, /→ hoy conviene marucha ×2 \$11\.599\/kg \(rebajada -11%, normal \$12\.999\) \(suc\. —\) · estimo 1 kg por cada uso/);
  assert.doesNotMatch(texto, /SIN STOCK|Sin stock|Solo en tu sucursal/);
});

test("Stock: los ítems comunes de COTO llevan el mismo aviso junto al precio (acá, el pollo: en ninguna)", () => {
  const texto = dom11.window.document.body.textContent;
  assert.match(texto, /Pollo entero[\s\S]*\$ 13\.197suc\. —/);
});

await tocar(dom11, /^BifesMarucha/);
await tocar(dom11, /^ver los \d+ cortes ▾$/);

test("Stock: el detalle y el ranking muestran el aviso de cada corte", () => {
  const texto = dom11.window.document.body.textContent;
  assert.match(texto, /\$ 11\.599\/kg · la porción de 250 grebajada -11% · normal \$ 12\.999suc\. —/);
  assert.match(texto, /Marucha · -11% · suc\. —nota 7,5/);
  assert.match(texto, /Bife ancho con hueso · suc\. 2nota 9,2/);
});

test("Achuras en stock y el chorizo rebajado: la tarjeta de rebajas lo avisa aparte, con su botón", () => {
  const texto = dom11.window.document.body.textContent;
  assert.match(texto, /🥩 Carnicería rebajada hoy · 1 que conviene/); // la vaca está pendiente: su rebaja ya se ve en su fila
  assert.match(texto, /Achuras\+ achuras a ComprarChorizosuc\. 2-17% · normal \$ 10\.800\$ 8\.999\/kg/);
  assert.equal(botonDe(dom11, /^\+ a Comprar$/), undefined);
});

await tocar(dom11, /^Achuras · 6 ▾$/);

test("Achuras: la píldora de la recomendación las ordena de mejor a peor compra, con rebaja, stock y los 100 g", () => {
  const texto = dom11.window.document.body.textContent;
  assert.match(texto, /De mejor a peor compra hoy \(nota por peso gastado\)\. A la derecha, lo que cuestan 100 g limpios\./);
  assert.match(texto, /Riñón\$ 4\.800\/kg\$ 600suc\. 1·2Nota 7,2[\s\S]*Chinchulín\$ 6\.500\/kg\$ 720suc\. —Nota 8,1[\s\S]*Chorizo U\$ 8\.999\/kg\$ 900rebajada -17% · normal \$ 10\.800suc\. 2↗Nota 8,5[\s\S]*Molleja\$ 25\.000\/kg\$ 3\.330suc\. 1Nota 9,8/);
  assert.ok(botonDe(dom11, /^Poco frecuentes · \d ▾$/));
  const pildoras = [...dom11.window.document.querySelectorAll("button")].map((b) => b.textContent).filter((t) => /^(Todo el año|De frío|Achuras|Poco frecuentes) · \d/.test(t)).map((t) => t.split(" · ")[0]);
  assert.deepEqual(pildoras, ["Todo el año", "De frío", "Achuras", "Poco frecuentes"]); // poco frecuentes sigue última
});

await tocar(dom11, /^\+ achuras a Comprar$/);
await new Promise((r) => setTimeout(r, 400));

test("Achuras: '+ achuras a Comprar' deja el ítem por comprar y debajo aparece el mismo ranking para decidir", () => {
  const data = JSON.parse(dom11.window.localStorage.getItem("el-changuito-v1"));
  const achura = data.stores.find((s) => s.id === "coto").sections.find((sec) => sec.name === "Carnicería").items.find((i) => i.name === "Achura");
  assert.equal(achura.have, false);
  assert.deepEqual(achura.picked, ["Molleja"], "la última compra se conserva");
  // v29: el celular tenía las 6 opciones de antes; hígado y mondongo se suman al final, una sola vez
  assert.deepEqual(achura.options, ["Molleja", "Chinchulín", "Riñón", "Chorizo", "Lengua", "Morcilla", "Hígado", "Mondongo"]);
  assert.equal(achura.price || 0, 0, "las achuras siguen sin precio en el total");
  const texto = dom11.window.document.body.textContent;
  assert.doesNotMatch(texto, /Carnicería rebajada hoy/);
  assert.match(texto, /Achuraelegí al menos 1[\s\S]*Última vez: Molleja[\s\S]*De mejor a peor compra hoy[\s\S]*Riñón[\s\S]*Chinchulín[\s\S]*Chorizo U\$ 8\.999\/kg\$ 900rebajada -17%/);
});

/* ---------- Descuentos: mínimo de gasto y tope, de CADA día (12/2026) ----------
   Martes 15/12/2026. Dietética con $12.000 pendientes y dos promos en precios.json: martes -20% con
   mínimo de gasto $15.000 y tope $1.000, y jueves -10% sin condiciones. Después se edita desde Listas. */
const dom12 = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { url: "https://el-changuito.test/", pretendToBeVisual: true, runScripts: "outside-only" });
dom12.window.eval(`(() => { const R = Date; const FIJO = new R(2026, 11, 15, 12).getTime();
  class F extends R { constructor(...a) { super(...(a.length ? a : [FIJO])); } static now() { return FIJO; } }
  window.Date = F; })()`);
dom12.window.localStorage.setItem("el-changuito-v1", JSON.stringify({ stores: [{ id: "diet", name: "Dietética", emoji: "🌿", color: "#9A6A1F", note: "",
  sections: [{ id: "s", name: "Perecederos", items: [
    { id: "n", name: "Nueces 500 g", note: "", spec: "", have: false },
    { id: "c", name: "Chía 500 g", note: "", spec: "", have: false },
  ] }] }] }));
dom12.window.fetch = () => Promise.resolve({ ok: true, json: () => Promise.resolve({ version: "15/12/2026",
  prices: { "Nueces 500 g": { p: 9000, n: "ref" }, "Chía 500 g": { p: 3000, n: "ref" } },
  descuentos: { diet: [{ dia: "martes", pct: 20, min: 15000, tope: 1000 }, { dia: "jueves", pct: 10 }] } }) });
dom12.window.eval(fs.readFileSync("app.js", "utf8"));
await esperarPintado(dom12.window);
await new Promise((r) => setTimeout(r, 150));
const campo12 = (etiqueta) => dom12.window.document.querySelector(`input[aria-label="${etiqueta}"]`);
const minimo12 = (dia) => campo12(`Mínimo de gasto los ${dia}, en pesos`);
const tope12 = (dia) => campo12(`Tope de descuento los ${dia}, en pesos`);
const escribir12 = async (input, valor) => {
  Object.getOwnPropertyDescriptor(dom12.window.HTMLInputElement.prototype, "value").set.call(input, valor);
  input.dispatchEvent(new dom12.window.Event("input", { bubbles: true }));
  await new Promise((r) => setTimeout(r, 60));
};
const abrirEditor12 = async () => {
  await tocar(dom12, /^📋Listas$/);
  if (!botonDe(dom12, /editar dtos ▾/)) await tocar(dom12, /Dietética/);
  await tocar(dom12, /editar dtos ▾/);
};
const guardarDtos12 = async () => { await tocar(dom12, /^Guardar$/); await new Promise((r) => setTimeout(r, 80)); await tocar(dom12, /Comprar$/); };
const dtos12 = () => JSON.parse(dom12.window.localStorage.getItem("el-changuito-dtos-v1"));

test("Mínimo de gasto: el del martes no se alcanza (no cuenta, sin precio por día, avisa cuánto falta); el jueves, sin mínimo, sí aplica", () => {
  const texto = dom12.window.document.body.textContent;
  assert.match(texto, /Total estimado\$ 12\.000Precios al/);          // hoy es martes y su dto no aplica: sin "con los dtos de hoy"
  assert.match(texto, /Dto\. adicional: martes -20% \(mínimo \$ 15\.000 · tope \$ 1\.000\) \(hoy\) · no llega al mínimo · jueves -10% ≈ \$ 10\.800/);
  assert.match(texto, /⚠ Lo pendiente \(\$ 12\.000\) no llega al mínimo de \$ 15\.000 del dto del martes: faltan \$ 3\.000/);
  assert.match(texto, /jue \$ 8\.100/);                                 // Nueces con el -10% del jueves
  assert.doesNotMatch(texto, /mar \$ 7\.200|ahorrás|supera el tope/);
});

await abrirEditor12();

test("Editor de dtos: cada día con descuento tiene SU mínimo y SU tope; los días sin descuento no los muestran", () => {
  assert.equal(minimo12("martes").value, "15000");
  assert.equal(tope12("martes").value, "1000");
  assert.equal(minimo12("jueves").value, "");          // el jueves no tiene condiciones
  assert.equal(tope12("jueves").value, "");
  assert.equal(minimo12("jueves").placeholder, "no hay");
  assert.equal(minimo12("lunes"), null);
  assert.equal(tope12("lunes"), null);
  const texto = dom12.window.document.body.textContent;
  assert.match(texto, /Dto\. adicional: mar -20% \(mínimo \$ 15\.000 · tope \$ 1\.000\) · jue -10%/);
  assert.match(texto, /Cada día con descuento tiene su mínimo de gasto y su tope; vacíos = no hay\./);
});

await escribir12(minimo12("martes"), "10000");
await escribir12(tope12("martes"), "");
await escribir12(minimo12("jueves"), "20000");
await guardarDtos12();

test("Cada día guarda lo suyo: el martes llega a su mínimo y vuelve a contar; el jueves ahora tiene uno que no se alcanza", () => {
  assert.deepEqual(dtos12(), { diet: [{ dia: "martes", pct: 20, min: 10000 }, { dia: "jueves", pct: 10, min: 20000 }] });
  const texto = dom12.window.document.body.textContent;
  assert.match(texto, /Dto\. adicional: martes -20% \(mínimo \$ 10\.000\) \(hoy\) ≈ \$ 9\.600 · jueves -10% \(mínimo \$ 20\.000\) · no llega al mínimo/);
  assert.match(texto, /Con los dtos de hoy · ahorrás \$ 2\.400≈ \$ 9\.600/);
  assert.match(texto, /mar \$ 7\.200/);
  assert.doesNotMatch(texto, /jue \$ 8\.100/);
  assert.match(texto, /no llega al mínimo de \$ 20\.000 del dto del jueves: faltan \$ 8\.000/);
});

await abrirEditor12();
await escribir12(tope12("martes"), "1000");
await escribir12(campo12("% de descuento los sábado"), "15"); // al ponerle un % a un día aparecen sus campos
await escribir12(tope12("sábado"), "500");
await guardarDtos12();

test("Mínimo y tope del mismo día: el dto se recorta a SU tope y el consejo no contradice a SU mínimo", () => {
  assert.deepEqual(dtos12(), { diet: [{ dia: "martes", pct: 20, min: 10000, tope: 1000 }, { dia: "jueves", pct: 10, min: 20000 }, { dia: "sábado", pct: 15, tope: 500 }] });
  const texto = dom12.window.document.body.textContent;
  assert.match(texto, /martes -20% \(mínimo \$ 10\.000 · tope \$ 1\.000\) \(hoy\) ≈ \$ 11\.000/);
  assert.match(texto, /sábado -15% \(tope \$ 500\) ≈ \$ 11\.500/);
  assert.match(texto, /ahorrás \$ 1\.000/);
  assert.match(texto, /devuelve \$ 1\.000 como máximo — con el mínimo de \$ 10\.000 ya se llega al tope/);
  assert.match(texto, /devuelve \$ 500 como máximo — conviene comprar hasta \$ 3\.333 por vez/);
});

await abrirEditor12();
await escribir12(minimo12("martes"), "");
await escribir12(tope12("martes"), "");
await escribir12(campo12("% de descuento los jueves"), "");
await escribir12(campo12("% de descuento los sábado"), "0");
await guardarDtos12();

test("Mínimo y tope vacíos: ese día no tiene ninguno de los dos y el dto aplica a cualquier compra", () => {
  assert.deepEqual(dtos12(), { diet: [{ dia: "martes", pct: 20 }] });
  const texto = dom12.window.document.body.textContent;
  assert.match(texto, /Dto\. adicional: martes -20% \(hoy\) ≈ \$ 9\.600/);
  assert.doesNotMatch(texto, /mínimo|tope/);
});

/* ---------- Listas: una tienda y una categoría abiertas a la vez (07/12/2026) ----------
   La categoría abierta se recuerda por tienda: cerrar la tienda y volver a abrirla la deja como estaba.
   Lo que se cierra queda montado mientras dura la animación: se espera antes de mirar el texto. */
{
  const d7 = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { url: "https://el-changuito.test/", pretendToBeVisual: true, runScripts: "outside-only" });
  const itx = (id, name) => ({ id, name, note: "", spec: "", have: true });
  d7.window.localStorage.setItem("el-changuito-v1", JSON.stringify({ stores: [
    { id: "t1", name: "Tienda Uno", emoji: "🅰️", color: "#3E8914", note: "", sections: [
      { id: "a", name: "Seccion Alfa", items: [itx("a1", "Producto Alfa"), itx("a2", "Producto Alfa Dos")] },
      { id: "b", name: "Seccion Beta", items: [itx("b1", "Producto Beta")] },
    ] },
    { id: "t2", name: "Tienda Dos", emoji: "🅱️", color: "#D7263D", note: "", sections: [
      { id: "g", name: "Seccion Gama", items: [itx("g1", "Producto Gama")] },
    ] },
  ] }));
  d7.window.fetch = () => Promise.reject(new Error("sin red en el test"));
  d7.window.eval(fs.readFileSync("app.js", "utf8"));
  await esperarPintado(d7.window);
  const doc = d7.window.document;
  const boton = (re) => [...doc.querySelectorAll("button")].find((b) => re.test(b.textContent));
  const abierto = (re) => boton(re)?.getAttribute("aria-expanded") === "true";
  const tocar = async (re) => { boton(re).click(); await new Promise((r) => setTimeout(r, 400)); }; // > animación (220 ms)
  const texto = () => doc.body.textContent;

  await tocar(/^📋Listas$/);
  await tocar(/Tienda Uno/);
  await tocar(/Seccion Alfa/);
  test("Listas: abrir una tienda y una categoría muestra sus ítems", () => {
    assert.ok(abierto(/Tienda Uno/) && abierto(/Seccion Alfa/));
    assert.match(texto(), /Producto Alfa/);
  });

  await tocar(/Seccion Beta/);
  test("Listas: abrir otra categoría de la misma tienda cierra la anterior", () => {
    assert.ok(abierto(/Seccion Beta/));
    assert.ok(!abierto(/Seccion Alfa/));
    assert.match(texto(), /Producto Beta/);
    assert.doesNotMatch(texto(), /Producto Alfa/);
  });

  await tocar(/Tienda Dos/);
  test("Listas: abrir otra tienda cierra la anterior (con sus categorías)", () => {
    assert.ok(abierto(/Tienda Dos/));
    assert.ok(!abierto(/Tienda Uno/));
    assert.doesNotMatch(texto(), /Seccion Beta|Producto Beta/);
    assert.match(texto(), /Seccion Gama/);
  });

  await tocar(/Tienda Uno/);
  test("Listas: al volver a abrir una tienda sigue abierta la categoría que tenía", () => {
    assert.ok(abierto(/Tienda Uno/) && !abierto(/Tienda Dos/));
    assert.ok(abierto(/Seccion Beta/) && !abierto(/Seccion Alfa/));
    assert.match(texto(), /Producto Beta/);
  });

  await tocar(/Seccion Beta/);
  await tocar(/Tienda Uno/);
  test("Listas: tocar lo abierto lo cierra (tienda y categoría)", () => {
    assert.ok(!abierto(/Tienda Uno/) && !abierto(/Tienda Dos/));
    assert.doesNotMatch(texto(), /Seccion Alfa|Seccion Beta|Seccion Gama/);
  });
}

/* ---------- Comprar: una tarjeta y una sección abiertas a la vez (07/12/2026) ----------
   Igual que Listas, salvo que al abrir una tarjeta arranca abierta su PRIMERA sección (en Comprar
   se va a comprar: un toque menos), y si se cierra la tarjeta se recuerda la sección elegida. */
{
  const d9 = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { url: "https://el-changuito.test/", pretendToBeVisual: true, runScripts: "outside-only" });
  const pend = (id, name) => ({ id, name, note: "", spec: "", have: false });
  d9.window.localStorage.setItem("el-changuito-v1", JSON.stringify({ stores: [
    { id: "t1", name: "Tienda Uno", emoji: "🅰️", color: "#3E8914", note: "", sections: [
      { id: "a", name: "Seccion Alfa", items: [pend("a1", "Producto Alfa"), pend("a2", "Producto Alfa Dos")] },
      { id: "b", name: "Seccion Beta", items: [pend("b1", "Producto Beta")] },
    ] },
    { id: "t2", name: "Tienda Dos", emoji: "🅱️", color: "#D7263D", note: "", sections: [
      { id: "g", name: "Seccion Gama", items: [pend("g1", "Producto Gama")] },
    ] },
  ] }));
  d9.window.fetch = () => Promise.reject(new Error("sin red en el test"));
  d9.window.eval(fs.readFileSync("app.js", "utf8"));
  await esperarPintado(d9.window);
  const doc = d9.window.document;
  const expandido = (re) => {
    const el = [...doc.querySelectorAll("[aria-expanded]")].find((x) => re.test(x.textContent));
    return el ? el.getAttribute("aria-expanded") === "true" : null;
  };
  const texto = () => doc.body.textContent;

  test("Comprar: con dos comercios pendientes arranca todo compactado", () => {
    assert.equal(expandido(/Tienda Uno/), false);
    assert.equal(expandido(/Tienda Dos/), false);
    assert.doesNotMatch(texto(), /Producto/);
  });

  await abrirEn(d9, /Tienda Uno/);
  test("Comprar: al abrir una tarjeta arranca abierta su primera sección (y solo esa)", () => {
    assert.equal(expandido(/Seccion Alfa/), true);
    assert.equal(expandido(/Seccion Beta/), false);
    assert.match(texto(), /Producto Alfa/);
    assert.doesNotMatch(texto(), /Producto Beta/);
  });

  await abrirEn(d9, /Tienda Uno/, /Seccion Beta/);
  test("Comprar: abrir otra sección cierra la anterior", () => {
    assert.equal(expandido(/Seccion Alfa/), false);
    assert.match(texto(), /Producto Beta/);
    assert.doesNotMatch(texto(), /Producto Alfa/);
  });

  await abrirEn(d9, /Tienda Dos/);
  test("Comprar: abrir otra tarjeta cierra la anterior", () => {
    assert.equal(expandido(/Tienda Dos/), true);
    assert.equal(expandido(/Tienda Uno/), false);
    assert.match(texto(), /Producto Gama/);
    assert.doesNotMatch(texto(), /Producto Beta/);
  });

  await abrirEn(d9, /Tienda Uno/);
  test("Comprar: al volver a una tarjeta sigue abierta la sección que tenía", () => {
    assert.equal(expandido(/Seccion Beta/), true);
    assert.equal(expandido(/Seccion Alfa/), false);
    assert.equal(expandido(/Tienda Dos/), false);
  });
}

/* ---------- Categorías que se abren solas (11/12/2026), en Listas y en Comprar ----------
   Una sola categoría: siempre abierta y sin botón. Dos con un solo ítem cada una: arrancan abiertas las dos y se
   cierran por separado. El resto, una a la vez (los bloques de arriba). */
{
  const d11 = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { url: "https://el-changuito.test/", pretendToBeVisual: true, runScripts: "outside-only" });
  const it = (id, name, have = false) => ({ id, name, note: "", spec: "", have });
  d11.window.localStorage.setItem("el-changuito-v1", JSON.stringify({ stores: [
    { id: "t1", name: "Tienda Par", emoji: "🅰️", color: "#3E8914", note: "", sections: [
      { id: "a", name: "Seccion Alfa", items: [it("a1", "Producto Alfa")] },
      { id: "b", name: "Seccion Beta", items: [it("b1", "Producto Beta")] },
    ] },
    { id: "t2", name: "Tienda Sola", emoji: "🅱️", color: "#D7263D", note: "", sections: [
      { id: "g", name: "Seccion Gama", items: [it("g1", "Producto Gama"), it("g2", "Producto Gama Dos")] },
    ] },
    { id: "t3", name: "Tienda Mixta", emoji: "🆎", color: "#2E6FA3", note: "", sections: [
      { id: "d", name: "Seccion Delta", items: [it("d1", "Producto Delta"), it("d2", "Producto Delta Dos")] },
      { id: "e", name: "Seccion Epsilon", items: [it("e1", "Producto Epsilon"), it("e2", "Producto Guardado", true)] },
    ] },
  ] }));
  d11.window.fetch = () => Promise.reject(new Error("sin red en el test"));
  d11.window.eval(fs.readFileSync("app.js", "utf8"));
  await esperarPintado(d11.window);
  const doc = d11.window.document;
  const texto = () => doc.body.textContent;
  const plegables = () => [...doc.querySelectorAll("button[aria-expanded]")];
  const boton = (re) => plegables().find((b) => re.test(b.textContent));
  const abierto = (re) => boton(re)?.getAttribute("aria-expanded") === "true";
  const tocar = async (re) => { [...doc.querySelectorAll("button")].find((b) => re.test(b.textContent)).click(); await new Promise((r) => setTimeout(r, 400)); };

  await abrirEn(d11, /Tienda Sola/);
  test("Comprar: un comercio con una sola categoría la muestra abierta y no deja cerrarla", () => {
    assert.match(texto(), /Seccion Gama/);
    assert.match(texto(), /Producto Gama/);
    assert.equal(boton(/Seccion Gama/), undefined, "el título no es un botón");
  });

  await abrirEn(d11, /Tienda Par/);
  test("Comprar: dos categorías con un solo producto cada una arrancan abiertas las dos", () => {
    assert.ok(abierto(/Seccion Alfa/) && abierto(/Seccion Beta/));
    assert.match(texto(), /Producto Alfa[\s\S]*Producto Beta/);
  });

  await tocar(/Seccion Alfa/);
  test("Comprar: esas dos se cierran por separado, y la cerrada se recuerda al volver", () => {
    assert.ok(!abierto(/Seccion Alfa/) && abierto(/Seccion Beta/));
    assert.doesNotMatch(texto(), /Producto Alfa/);
  });
  await abrirEn(d11, /Tienda Sola/);
  await abrirEn(d11, /Tienda Par/);
  test("Comprar: al reabrir la tarjeta sigue cerrada solo la que se cerró; tocarla la abre sin cerrar la otra", () => {
    assert.ok(!abierto(/Seccion Alfa/) && abierto(/Seccion Beta/));
  });
  await tocar(/Seccion Alfa/);
  test("Comprar: abrir una de las dos no cierra la otra", () => {
    assert.ok(abierto(/Seccion Alfa/) && abierto(/Seccion Beta/));
  });

  await abrirEn(d11, /Tienda Mixta/);
  test("Comprar: con dos categorías pero más de un producto en alguna, sigue abriéndose una a la vez", () => {
    assert.ok(abierto(/Seccion Delta/) && !abierto(/Seccion Epsilon/));
  });

  doc.querySelector('button[aria-label="Marcar como comprado"]').click();
  await new Promise((r) => setTimeout(r, 400));
  test("Comprar: cuentan los pendientes — al comprar hasta quedar uno y uno, se abren las dos", () => {
    assert.ok(abierto(/Seccion Delta/) && abierto(/Seccion Epsilon/));
  });
  doc.querySelector('button[aria-label="Marcar como comprado"]').click();
  await new Promise((r) => setTimeout(r, 400));
  test("Comprar: …y al quedar una sola categoría con pendientes, queda fija y abierta", () => {
    assert.doesNotMatch(texto(), /Seccion Delta/);
    assert.equal(boton(/Seccion Epsilon/), undefined);
    assert.match(texto(), /Producto Epsilon/);
  });

  await tocar(/^📋Listas$/);
  await tocar(/Tienda Sola/);
  test("Listas: un comercio con una sola categoría la muestra abierta y no deja cerrarla", () => {
    assert.match(texto(), /Seccion Gama/);
    assert.match(texto(), /Producto Gama/);
    assert.equal(boton(/Seccion Gama/), undefined);
  });
  await tocar(/Tienda Par/);
  test("Listas: dos categorías con un solo producto cada una arrancan abiertas las dos", () => {
    assert.ok(abierto(/Seccion Alfa/) && abierto(/Seccion Beta/));
  });
  await tocar(/Seccion Beta/);
  test("Listas: …y se cierran por separado", () => {
    assert.ok(abierto(/Seccion Alfa/) && !abierto(/Seccion Beta/));
    assert.doesNotMatch(texto(), /Producto Beta/);
  });
  await tocar(/Tienda Mixta/);
  test("Listas: con más de un producto en alguna, arrancan cerradas como siempre", () => {
    assert.ok(boton(/Seccion Delta/) && !abierto(/Seccion Delta/) && !abierto(/Seccion Epsilon/));
  });
}

/* ---------- Grado de procesamiento (NOVA, 09/12/2026) ----------
   "P"/"U" en un círculo chico junto al nombre; lo natural y los ingredientes culinarios, sin marca.
   En la Achura solo se marcan el chorizo y la morcilla (opción por opción). */
{
  const d10 = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { url: "https://el-changuito.test/", pretendToBeVisual: true, runScripts: "outside-only" });
  const it = (id, name, have) => ({ id, name, note: "", spec: "", have });
  d10.window.localStorage.setItem("el-changuito-v1", JSON.stringify({ stores: [
    { id: "t1", name: "Tienda Uno", emoji: "🅰️", color: "#3E8914", note: "", sections: [
      { id: "a", name: "Seccion Alfa", items: [
        it("a1", "Caldo en cubos", false), it("a2", "Lentejas 1 kg", false), it("a3", "Atún", false), it("a4", "Sal fina 500 g", false),
        { ...it("a5", "Achura", false), type: "pick", options: ["Molleja", "Chorizo", "Morcilla"], picked: [] },
      ] },
      { id: "b", name: "Seccion Beta", items: [it("b1", "Aceitunas", true), it("b2", "Crema", true)] },
    ] },
  ] }));
  d10.window.fetch = () => Promise.reject(new Error("sin red en el test"));
  d10.window.eval(fs.readFileSync("app.js", "utf8"));
  await esperarPintado(d10.window);
  const doc = d10.window.document;
  // la marca que sigue al nombre en su misma línea (o null)
  const marcaDe = (nombre) => {
    const el = [...doc.querySelectorAll("span")].find((x) => x.textContent === nombre && !x.closest(".nova"));
    const m = el?.parentElement?.querySelector(".nova");
    return el ? (m ? m.textContent : null) : undefined;
  };
  await abrirEn(d10, /Tienda Uno/); // una sola sección con pendientes: va abierta y sin botón
  test("NOVA en Comprar: ultra y proc junto al nombre; lo natural y la sal, sin marca", () => {
    assert.equal(marcaDe("Caldo en cubos"), "U");
    assert.equal(marcaDe("Atún"), "P");
    assert.equal(marcaDe("Lentejas 1 kg"), null);
    assert.equal(marcaDe("Sal fina 500 g"), null);
    const caldo = [...doc.querySelectorAll(".nova")].find((x) => x.textContent === "U");
    assert.equal(caldo.getAttribute("aria-label"), "ultraprocesado");
  });
  test("NOVA en Comprar: en la Achura solo el chorizo y la morcilla llevan la U", () => {
    const chips = [...doc.querySelectorAll("button")].filter((b) => /^(Molleja|Chorizo|Morcilla)/.test(b.textContent));
    const de = (n) => chips.find((b) => b.textContent.startsWith(n));
    assert.equal(de("Chorizo").querySelector(".nova")?.textContent, "U");
    assert.equal(de("Morcilla").querySelector(".nova")?.textContent, "U");
    assert.equal(de("Molleja").querySelector(".nova"), null);
    assert.equal(marcaDe("Achura"), null); // el pick en sí no se marca
  });
  [...doc.querySelectorAll("button")].find((b) => /^📋Listas$/.test(b.textContent)).click();
  await new Promise((r) => setTimeout(r, 400));
  const tocar = async (re) => { [...doc.querySelectorAll("button")].find((b) => re.test(b.textContent)).click(); await new Promise((r) => setTimeout(r, 400)); };
  if (![...doc.querySelectorAll("button[aria-expanded=true]")].some((b) => /Tienda Uno/.test(b.textContent))) await tocar(/Tienda Uno/);
  await tocar(/Seccion Beta/);
  test("NOVA en Listas: Aceitunas con P y la crema (natural) sin marca", () => {
    assert.equal(marcaDe("Aceitunas"), "P");
    assert.equal(marcaDe("Crema"), null);
  });
}

/* ---------- v30 idempotente: recargar la app con lo ya migrado no duplica nada ---------- */
{
  const guardado = dom.window.localStorage.getItem("el-changuito-v1");
  const dr = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { url: "https://el-changuito.test/", pretendToBeVisual: true, runScripts: "outside-only" });
  dr.window.localStorage.setItem("el-changuito-v1", guardado);
  dr.window.fetch = () => Promise.reject(new Error("sin red en el test"));
  dr.window.eval(fs.readFileSync("app.js", "utf8"));
  await esperarPintado(dr.window);
  await new Promise((r) => setTimeout(r, 300));
  test("v30 es idempotente: al recargar, Asia Oriental sigue con sus dos salsas una sola vez", () => {
    const otros = JSON.parse(dr.window.localStorage.getItem("el-changuito-v1")).stores.find((s) => s.id === "otros");
    assert.equal(otros.sections.filter((sec) => sec.name === "Asia Oriental").length, 1);
    const asia = otros.sections.find((sec) => sec.name === "Asia Oriental");
    assert.deepEqual(asia.items.map((it) => it.id), ["n1", "lk1"]);
  });
}

/* ---------- La que sigue en precio (alt, 11/12/2026): tocar la nota alterna entre las dos ---------- */
{
  const da = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { url: "https://el-changuito.test/", pretendToBeVisual: true, runScripts: "outside-only" });
  const it = (id, name, have = false) => ({ id, name, note: "", spec: "", have });
  da.window.localStorage.setItem("el-changuito-v1", JSON.stringify({ stores: [
    { id: "tx", name: "Tienda Equis", emoji: "🛒", color: "#D7263D", note: "", sections: [
      { id: "alm", name: "Almacén", items: [it("ac", "Aceite de girasol"), it("ye", "Yerba")] },
    ] },
  ] }));
  const U = (n) => `https://diaonline.supermercadosdia.com.ar/${n}/p`;
  da.window.fetch = () => Promise.resolve({ ok: true, json: () => Promise.resolve({ version: "11/12/2026", prices: {
    "Aceite de girasol": { p: 1800, n: "Aceite de Girasol Cocinero 1,5 Lt · 2x1 llevando 2 · $1.200/L", url: U("cocinero"), suc: [1],
      alt: { p: 1620, n: "Aceite de Girasol Natura 900 Ml · $1.800/L", url: U("natura"), dif: 50, suc: [] } },
    "Yerba": { p: 4000, n: "Yerba Mate Taragui 1 Kg", url: U("taragui") },
  } }) });
  da.window.eval(fs.readFileSync("app.js", "utf8"));
  await esperarPintado(da.window);
  await new Promise((r) => setTimeout(r, 300));
  const doc = da.window.document;
  const notaAlt = () => doc.querySelector('button[aria-pressed]');
  const filaDe = (re) => [...doc.querySelectorAll(".py-2")].find((x) => re.test(x.textContent));
  const tocarNota = async () => { notaAlt().click(); await new Promise((r) => setTimeout(r, 100)); };
  await abrirEn(da, /Tienda Equis/);
  test("Comprar: con segunda opción, la nota del precio es un botón con ●○; sin segunda, texto común", () => {
    assert.equal(doc.querySelectorAll('button[aria-pressed]').length, 1);
    assert.equal(notaAlt().getAttribute("aria-pressed"), "false");
    assert.match(notaAlt().textContent, /^→ Aceite de Girasol Cocinero.*●○$/);
    assert.match(filaDe(/Aceite de girasol/).textContent, /\$\s?1\.800/);
    assert.match(filaDe(/Aceite de girasol/).textContent, /suc\. 1/);
  });
  await tocarNota();
  test("Comprar: al tocarla muestra la que sigue, con su precio, su diferencia, su link y su stock", () => {
    const fila = filaDe(/Aceite de girasol/);
    assert.equal(notaAlt().getAttribute("aria-pressed"), "true");
    assert.match(notaAlt().textContent, /^la que sigue \(\+50%\): Aceite de Girasol Natura 900 Ml · \$1\.800\/L○●$/);
    assert.match(fila.textContent, /\$\s?1\.620/);
    assert.ok([...fila.querySelectorAll("a")].some((a) => a.href === U("natura")));
    assert.ok(![...fila.querySelectorAll("a")].some((a) => a.href === U("cocinero")));
    assert.match(fila.textContent, /suc\. —/);
    assert.equal(JSON.parse(da.window.localStorage.getItem("el-changuito-v1")).stores.find((x) => x.id === "tx").sections[0].items[0].have, false); // no la marcó comprada
    assert.match(doc.body.textContent, /\$\s?5\.800/); // el total sigue con la más barata (1.800 + 4.000)
  });
  await tocarNota();
  test("Comprar: tocarla otra vez vuelve a la más barata", () => {
    assert.equal(notaAlt().getAttribute("aria-pressed"), "false");
    assert.match(filaDe(/Aceite de girasol/).textContent, /\$\s?1\.800/);
  });
  [...doc.querySelectorAll("button")].find((b) => /^📋Listas$/.test(b.textContent)).click();
  await new Promise((r) => setTimeout(r, 300));
  [...doc.querySelectorAll("button")].find((b) => /Tienda Equis.*por comprar/.test(b.textContent)).click();
  await new Promise((r) => setTimeout(r, 400));
  test("Listas: también está la nota alternable", () => {
    assert.ok(notaAlt(), "no está la nota alternable en Listas: " + doc.querySelector("main").textContent.slice(0, 600));
    assert.equal(notaAlt().getAttribute("aria-pressed"), "false");
  });
  await tocarNota();
  test("Listas: …muestra la que sigue y el ítem sigue por comprar", () => {
    assert.match(notaAlt().textContent, /^la que sigue \(\+50%\)/);
    assert.equal(JSON.parse(da.window.localStorage.getItem("el-changuito-v1")).stores.find((x) => x.id === "tx").sections[0].items[0].have, false);
  });
}

console.log(`\n${pasan} tests de app OK`);
