import { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import { COMIDAS, CARNES_SNAPSHOT, FREEZER_MESES, AVISOS, RECO, esInvernal, recomendar, compra, comidasDe, mesFreezer, txtSuc } from "./carnes.js";

/* ============================================================
   EL CHANGUITO — organizador de compras por comercio
   Datos persistentes con window.storage (clave única).
   ============================================================ */

const KEY = "el-changuito-v1";
const KEY_DTOS = "el-changuito-dtos-v1"; // descuentos por día configurados a mano en la app

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const ALLM = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

/* ---------- Temporadas (Argentina, zona pampeana) ----------
   k: f=fruta, v=verdura · m: meses en temporada · p: pico    */
const SEASON = {
  "Ananá": { k: "f", m: [11, 12, 1, 2, 3], p: [12, 1, 2] },
  "Arándanos": { k: "f", m: [9, 10, 11, 12, 1], p: [10, 11] },
  "Banana": { k: "f", m: ALLM, p: [] },
  "Caqui": { k: "f", m: [3, 4, 5, 6], p: [4, 5] },
  "Cereza": { k: "f", m: [11, 12, 1], p: [12] },
  "Ciruela": { k: "f", m: [12, 1, 2, 3], p: [1, 2] },
  "Durazno": { k: "f", m: [11, 12, 1, 2, 3], p: [12, 1, 2] },
  "Frambuesa": { k: "f", m: [12, 1, 2, 3], p: [1, 2] },
  "Frutilla": { k: "f", m: [8, 9, 10, 11, 12, 1], p: [9, 10, 11] },
  "Granada": { k: "f", m: [3, 4, 5], p: [4] },
  "Higo": { k: "f", m: [12, 1, 2, 3], p: [2] },
  "Kiwi": { k: "f", m: [4, 5, 6, 7, 8, 9, 10], p: [5, 6, 7] },
  "Mandarina": { k: "f", m: [3, 4, 5, 6, 7, 8, 9], p: [5, 6, 7] },
  "Mango": { k: "f", m: [12, 1, 2], p: [1] },
  "Manzana": { k: "f", m: [2, 3, 4, 5, 6, 7, 8, 9], p: [3, 4, 5] },
  "Maracuya": { k: "f", m: [2, 3, 4, 5, 6, 7], p: [3, 4, 5] },
  "Melón": { k: "f", m: [12, 1, 2, 3], p: [1, 2] },
  "Membrillo": { k: "f", m: [2, 3, 4], p: [3] },
  "Mora": { k: "f", m: [12, 1, 2], p: [1] },
  "Naranja": { k: "f", m: [5, 6, 7, 8, 9, 10, 11], p: [6, 7, 8] },
  "Papaya": { k: "f", m: [2, 3, 4, 5, 6], p: [3, 4] },
  "Pera": { k: "f", m: [1, 2, 3, 4, 5, 6], p: [2, 3, 4] },
  "Pitahaya": { k: "f", m: [12, 1, 2, 3, 4], p: [1, 2, 3] },
  "Pomelo": { k: "f", m: [5, 6, 7, 8, 9], p: [6, 7, 8] },
  "Sandía": { k: "f", m: [12, 1, 2, 3], p: [1, 2] },
  "Uva": { k: "f", m: [1, 2, 3, 4], p: [2, 3] },
  "Limón": { k: "f", m: ALLM, p: [5, 6, 7, 8] },
  "Palta": { k: "f", m: [3, 4, 5, 6, 7, 8, 9, 10], p: [4, 5, 6, 7] },
  "Apio": { k: "v", m: ALLM, p: [5, 6, 7, 8] },
  "Alcaucil": { k: "v", m: [3, 4, 8, 9, 10, 11], p: [9, 10, 11] },
  "Espárragos": { k: "v", m: [9, 10, 11, 12], p: [10, 11] },
  "Berro": { k: "v", m: [5, 6, 7, 8, 9, 10, 11], p: [7, 8, 9] },
  "Achicoria": { k: "v", m: [3, 4, 5, 6, 7, 8, 9, 10, 11], p: [5, 6, 7, 8] },
  "Escarola": { k: "v", m: [4, 5, 6, 7, 8, 9], p: [6, 7, 8] },
  "Radicchio": { k: "v", m: [4, 5, 6, 7, 8, 9], p: [6, 7, 8] },
  "Lechuga": { k: "v", m: ALLM, p: [9, 10, 11] },
  "Rabanitos": { k: "v", m: ALLM, p: [9, 10, 11] },
  "Radicheta": { k: "v", m: ALLM, p: [4, 5, 6, 7, 8] },
  "Rúcula": { k: "v", m: ALLM, p: [3, 4, 5, 9, 10, 11] },
  "Berenjena": { k: "v", m: [11, 12, 1, 2, 3, 4], p: [1, 2, 3] },
  "Brócoli": { k: "v", m: [4, 5, 6, 7, 8, 9, 10], p: [6, 7, 8] },
  "Hakusay": { k: "v", m: [4, 5, 6, 7, 8, 9], p: [6, 7] },
  "Pak choi": { k: "v", m: [4, 5, 6, 7, 8, 9, 10], p: [6, 7, 8] },
  "Repollitos de Bruselas": { k: "v", m: [5, 6, 7, 8, 9], p: [6, 7, 8] },
  "Hinojo": { k: "v", m: [5, 6, 7, 8, 9, 10], p: [6, 7, 8] },
  "Repollo": { k: "v", m: ALLM, p: [5, 6, 7, 8] },
  "Zapallito": { k: "v", m: [10, 11, 12, 1, 2, 3, 4], p: [12, 1, 2] },
  "Zucchini": { k: "v", m: [10, 11, 12, 1, 2, 3, 4], p: [12, 1, 2] },
  "Acelga": { k: "v", m: ALLM, p: [5, 6, 7, 8, 9] },
  "Chaucha": { k: "v", m: [11, 12, 1, 2, 3, 4], p: [12, 1, 2] },
  "Espinaca": { k: "v", m: [4, 5, 6, 7, 8, 9, 10], p: [6, 7, 8] },
  "Kale": { k: "v", m: [4, 5, 6, 7, 8, 9, 10], p: [6, 7, 8] },
  "Batata": { k: "v", m: [2, 3, 4, 5, 6, 7, 8], p: [3, 4, 5] },
  "Calabaza": { k: "v", m: ALLM, p: [3, 4, 5, 6] },
  "Choclo": { k: "v", m: [11, 12, 1, 2, 3, 4], p: [12, 1, 2] },
  "Coliflor": { k: "v", m: [4, 5, 6, 7, 8, 9, 10], p: [6, 7, 8] },
  "Mandioca": { k: "v", m: [3, 4, 5, 6, 7, 8, 9], p: [4, 5, 6] },
  "Nabo": { k: "v", m: [4, 5, 6, 7, 8, 9, 10], p: [6, 7, 8] },
  "Remolacha": { k: "v", m: ALLM, p: [10, 11, 12] },
  "Zapallo anco": { k: "v", m: ALLM, p: [4, 5, 6, 7] },
  "Albahaca": { k: "v", m: [11, 12, 1, 2, 3, 4], p: [12, 1, 2] },
  "Cilantro": { k: "v", m: ALLM, p: [4, 5, 6, 7, 8, 9] },
  "Perejil": { k: "v", m: ALLM, p: [] },
  "Puerro": { k: "v", m: [4, 5, 6, 7, 8, 9, 10], p: [6, 7, 8] },
  "Verdeo": { k: "v", m: ALLM, p: [] },
  "Tomate": { k: "v", m: [11, 12, 1, 2, 3, 4], p: [12, 1, 2, 3] },
  "Morrón": { k: "v", m: [12, 1, 2, 3, 4, 5], p: [2, 3, 4] },
};

function seasonOf(name, month) {
  const base = name.split(" (")[0];
  const d = SEASON[base];
  if (!d) return null;
  if (d.p.includes(month)) return "peak";
  if (d.m.includes(month)) return "in";
  return "out";
}

/* "A veces en stock" → "Siempre en stock" mientras está en PLENA temporada (pedido 01/12/2026).
   Es solo VISTA: lo guardado no cambia, así que al terminar el pico vuelve solo a su sección.
   Entra en orden alfabético; si la sección "A veces" queda vacía, no se muestra. Tocar el ítem
   funciona igual: patchItem lo encuentra por id aunque la vista lo muestre en otra sección. */
function conTemporada(stores, month) {
  return stores.map((s) => {
    if (s.id !== "verdu") return s;
    const iAv = s.sections.findIndex((sec) => sec.name === "A veces en stock");
    const iSiempre = s.sections.findIndex((sec) => sec.name === "Siempre en stock");
    if (iAv < 0 || iSiempre < 0) return s;
    const enPico = s.sections[iAv].items.filter((it) => seasonOf(it.name, month) === "peak");
    if (!enPico.length) return s;
    const siempre = [...s.sections[iSiempre].items];
    for (const it of enPico) {
      const j = siempre.findIndex((x) => x.name.localeCompare(it.name, "es") > 0);
      siempre.splice(j < 0 ? siempre.length : j, 0, it);
    }
    return {
      ...s,
      sections: s.sections
        .map((sec, i) => (i === iSiempre ? { ...sec, items: siempre } : i === iAv ? { ...sec, items: sec.items.filter((it) => !enPico.includes(it)) } : sec))
        .filter((sec, i) => i !== iAv || sec.items.length > 0),
    };
  });
}

function estacionDe(month) {
  if ([12, 1, 2].includes(month)) return { name: "verano", emoji: "☀️" };
  if ([3, 4, 5].includes(month)) return { name: "otoño", emoji: "🍂" };
  if ([6, 7, 8].includes(month)) return { name: "invierno", emoji: "❄️" };
  return { name: "primavera", emoji: "🌸" };
}

/* Ítem de carnicería (dyn "carne"): no tiene cortes fijos. `sel` guarda qué quiere comprar el
   usuario: RECO (lo recomendado para la estación) y/o comidas puntuales; vacío = solo RECO. */
const CARNE_ITEM = "Vaca";
const selCarne = (it) => (Array.isArray(it.sel) && it.sel.length ? it.sel : [RECO]);

/* Notas que cambian con la estación (frío = abril a septiembre, `esInvernal` de src/carnes.js) y,
   en el ítem de carnicería, con lo que el usuario eligió comprar. */
function dynNote(code, month, it = {}) {
  if (code !== "carne") return "";
  const sel = selCarne(it);
  const partes = sel.includes(RECO) ? [`lo de estación (${esInvernal(month) ? "braseados, estofados y guisos" : "bifes y salteados"})`] : [];
  sel.filter((id) => id !== RECO).forEach((id) => { const c = COMIDAS.find((x) => x.id === id); if (c) partes.push(c.t.toLowerCase()); });
  return `Para ${partes.join(" + ")} · el corte lo elige el precio de hoy`;
}

/* El ítem de carnicería toma precio, nota y links de la recomendación del día para lo que el
   usuario eligió comprar (1 kg por cada uso). Es solo VISTA: nada de eso se guarda, mañana puede
   ser otro corte. La nota aclara de cuándo es ("hoy conviene…" / "al dd/mm convenía…"). */
function conCarne(stores, carnes, month) {
  const reco = recomendar((carnes || {}).cortes, month);
  const f = (carnes || {}).f || "";
  const cuando = f === hoyStr() ? "hoy conviene" : `al ${f.slice(0, 5)} convenía`;
  return stores.map((s) => (!s.sections.some((sec) => sec.items.some((it) => it.dyn === "carne")) ? s : {
    ...s,
    sections: s.sections.map((sec) => ({
      ...sec,
      items: sec.items.map((it) => {
        if (it.dyn !== "carne") return it;
        const c = compra(reco, selCarne(it));
        return c
          ? { ...it, price: c.p, priceNote: `${cuando} ${c.n}`, priceLinks: c.links.length ? c.links : null, priceOnline: c.online, priceD: 0, priceSuc: null } // el stock va por corte, en la nota
          : { ...it, price: 0, priceNote: "", priceLinks: null, priceOnline: false, priceD: 0 };
      }),
    })),
  }));
}

function CarneBanner({ month }) {
  const inv = esInvernal(month);
  return (
    <div className="mt-1 mb-1">
      <span className="rounded-full text-xs font-semibold" style={{
        background: inv ? "#E8F0F8" : "#FFF3DE",
        color: inv ? "#2E5E8C" : "#A05A00",
        padding: "2px 10px",
      }}>
        {inv ? "❄️ Temporada de frío" : "☀️ Temporada de calor"}
      </span>
    </div>
  );
}

/* ---------- Datos iniciales (tus listas) ---------- */
let _c = 0;
const nid = () => "x" + _c++;
const I = (name, note = "", extra = {}) => ({ id: nid(), name, note, have: true, spec: "", ...extra });
const P = (name, options, note = "") => I(name, note, { type: "pick", options, picked: [] });
const G = (name) => I(name, "", { askSpec: true });

/* Verdulería · "Algo de cada categoría" (v31, pedido 11/12/2026): una categoría por lugar en el plato y forma
   de cocinarla, para tener en stock con qué armar platos distintos y balanceados. Las opciones de una misma
   categoría se reemplazan entre sí según la temporada. Almidones = el cuarto de hidratos del plato (alterna
   con la papa): el anco va ahí (~12 g de hidratos cada 100 g, dos tercios de la papa); la calabaza (~6,5 g)
   queda en horno. v32: el apio pasa a "Aromáticos" (sin "de cocción": el apio y lo verde del verdeo también
   se comen crudos) y Verduras de sartén suma Pak choi y Repollitos de Bruselas. */
const VERDU_CATS = [
  ["Crudos de ensalada", ["Achicoria", "Berro", "Escarola", "Lechuga", "Rabanitos", "Radicchio", "Radicheta", "Rúcula"], ""],
  ["Verduras de sartén", ["Alcaucil", "Berenjena", "Brócoli", "Chaucha", "Coliflor", "Espárragos", "Hakusay", "Hinojo", "Pak choi", "Repollitos de Bruselas", "Repollo", "Zapallito", "Zucchini"], "Flexibles"],
  ["Hojas de cocción", ["Acelga", "Espinaca", "Kale"], "Flexibles"],
  ["Verduras de horno", ["Calabaza", "Nabo", "Remolacha"], ""],
  ["Almidones", ["Batata", "Choclo", "Mandioca", "Zapallo anco"], ""],
];
const AROMATICOS = ["Apio", "Puerro (frío)", "Verdeo (calor)"];
const SARTEN_NUEVAS = ["Pak choi", "Repollitos de Bruselas"]; // v32
const CRUDOS_NUEVAS = ["Achicoria", "Escarola", "Radicchio"]; // v33: las achicorias de hoja amarga, como la radicheta
/* Las categorías como las dejó v31 (congeladas: v32 y v33 parten de acá) */
const VERDU_CATS_V31 = [
  ["Crudos de ensalada", ["Apio", "Berro", "Lechuga", "Rabanitos", "Radicheta", "Rúcula"]],
  ["Verduras de sartén", ["Alcaucil", "Berenjena", "Brócoli", "Chaucha", "Coliflor", "Espárragos", "Hakusay", "Hinojo", "Repollo", "Zapallito", "Zucchini"]],
  ["Hojas de cocción", ["Acelga", "Espinaca", "Kale"]],
  ["Verduras de horno", ["Calabaza", "Nabo", "Remolacha"]],
  ["Almidones", ["Batata", "Choclo", "Mandioca", "Zapallo anco"]],
];
/* Suma a `opts` las que falten, cada una en su lugar alfabético (sin reordenar lo que ya estaba) */
const sumarEnOrden = (opts, nuevas) => {
  const out = [...opts];
  for (const n of nuevas) {
    if (out.includes(n)) continue;
    const i = out.findIndex((o) => o.localeCompare(n, "es") > 0);
    out.splice(i < 0 ? out.length : i, 0, n);
  }
  return out;
};

const FRUTAS = ["Ananá", "Arándanos", "Banana", "Caqui", "Cereza", "Ciruela", "Durazno", "Frambuesa", "Frutilla", "Granada", "Higo", "Kiwi", "Mandarina", "Mango", "Manzana", "Maracuya (fruta de la pasión)", "Melón", "Membrillo", "Mora", "Naranja", "Papaya", "Pera", "Pitahaya (fruta del dragón)", "Pomelo", "Sandía", "Uva"];

function seedStores() {
  _c = 0;
  return [
    {
      id: "dia", name: "DIA", emoji: "🛒", color: "#D7263D",
      note: "Supermercado general: todo lo que no tiene un lugar mejor.",
      sections: [
        { id: nid(), name: "Almacén", items: [I("Aceite de girasol"), I("Agua mineral bidón"), I("Arroz integral 1 kg"), I("Atún"), I("Azúcar 500 g"), I("Grasa bovina 1 kg"), I("Harina de maíz 1 kg"), I("Leche larga vida"), I("Maicena 500 g"), I("Papas fritas"), I("Polenta 1 kg"), I("Sal entrefina 500 g"), I("Sal fina 500 g"), I("Sal gruesa 500 g"), I("Vinagre de alcohol 1 L"), I("Vinagre de manzana 500 ml"), I("Yerba 1 kg")] },
        { id: nid(), name: "Limpieza e higiene", items: [I("Aerosol de ambiente"), I("Bolsa de basura baño"), I("Cif crema"), I("Desinfectante de piso"), I("Desinfectante de superficies"), I("Detergente líquido"), I("Esponja salvauñas"), I("Guantes grandes"), I("Jabón Dove"), I("Jabón líquido manos"), I("Jabón líquido ropa"), I("Lavandina para cocina"), I("Lavandina para limpieza"), I("Limpia vidrios"), I("Papel higiénico"), I("Pastilla inodoro"), I("Rollo de cocina"), I("Suavizante"), I("Trapo de piso"), I("Trapo rejilla"), I("Trapo amarillo"), I("Virulana")] },
        { id: nid(), name: "Almacén (compra secundaria)", items: [I("Arvejas en lata"), I("Caldo en cubos"), I("Choclo en lata"), I("Jardinera en lata"), I("Jugo de tomate en sachet"), I("Levadura"), I("Pan rallado")] },
        { id: nid(), name: "Electricidad", items: [I("4 pilas AAA", "Control + balanza")] },
        { id: nid(), name: "Otros", items: [I("Escarbadientes"), I("Film transparente"), I("Papel aluminio"), I("Papel manteca")] },
      ],
    },
    {
      id: "coto", name: "COTO", emoji: "🥩", color: "#E4572E",
      note: "Harinas Chacabuco y carnicería.",
      sections: [
        { id: nid(), name: "Almacén", items: [I("Caballa en lata"), I("Champiñones en lata"), I("Extracto de tomate")] },
        { id: nid(), name: "Harinas Chacabuco", items: [I("Harina 000"), I("Harina 000 de fuerza", "Chacabuco W300 · 13 g proteína"), I("Harina 0000"), I("Harina 0000 de fuerza", "Chacabuco Napolitana W330"), I("Harina integral"), I("Sémola"), I("Semolín")] },
        {
          id: nid(), name: "Carnicería", banner: "carne", items: [
            P("Achura", ["Molleja", "Chinchulín", "Riñón", "Chorizo", "Lengua", "Morcilla", "Hígado", "Mondongo"]),
            I("Pollo entero", "Refrigerado (no congelado)"),
            I(CARNE_ITEM, "", { dyn: "carne" }),
          ]
        },
      ],
    },
    {
      id: "puente", name: "El Puente", emoji: "🧀", color: "#2E6FA3",
      note: "Lácteos y quesos: encadenando ofertas queda buen precio.",
      sections: [
        {
          id: nid(), name: "Quesos", items: [
            I("Fundente", "Cremoso o Por Salud · ~600 g por mes"),
            P("Queso para picada", ["Fontina", "Gouda", "Gruyere", "Mar del Plata", "Queso duro"]),
            I("Pizza", "300–400 g de mozzarella o cremoso hilado · rinde 2 pizzas"),
            I("Provoletta"),
            P("Queso para rayar", ["Sardo", "Reggianito", "Romano", "Provolone"]),
          ]
        },
        {
          id: nid(), name: "Lácteos", items: [
            I("Crema", "2 potes de 220 cc por recarga de manteca (~270 g, dura ~3 semanas)"),
            I("Leche", "~2 por semana + 3 por mes para ricotta"),
          ]
        },
      ],
    },
    {
      id: "verdu", name: "Verdulería", emoji: "🥬", color: "#3E8914",
      note: "Comprar por temporada. Súper solo si hay mega oferta.",
      sections: [
        { id: nid(), name: "Siempre en stock", items: [I("Ajo"), I("Cebolla"), I("Cúrcuma"), I("Jengibre"), I("Morrón"), I("Papa"), I("Zanahoria")] },
        {
          id: nid(), name: "Algo de cada categoría", items: [
            P("Fruta", FRUTAS),
            ...VERDU_CATS.map(([nombre, opciones, nota]) => P(nombre, opciones, nota)),
            P("Hierbas de terminación", ["Albahaca", "Cilantro", "Perejil"]),
            P("Aromáticos", AROMATICOS),
          ]
        },
        { id: nid(), name: "A veces en stock", items: [I("Limón"), I("Palta"), I("Tomate")] },
      ],
    },
    {
      id: "diet", name: "Dietética", emoji: "🌿", color: "#9A6A1F",
      note: "Más barato directo en dietética. Mantener frescura de especias.",
      sections: [
        { id: nid(), name: "Especias · stock permanente", items: [I("Ají molido / pimentón picante 100 g"), I("Amapola 25 g"), I("Canela 15 g"), I("Clavos de olor 10 g"), I("Comino 100 g"), I("Coriandro 25 g"), I("Hinojo 50 g"), I("Laurel 15 hojas"), I("Mostaza rubia 25 g"), I("Nuez moscada 5 unidades"), I("Orégano 50 g"), I("Pimentón 100 g"), I("Pimienta blanca 50 g"), I("Pimienta negra 50 g + 50 g"), I("Romero 25 g"), I("Tomillo 50 g")] },
        { id: nid(), name: "Perecederos", items: [I("Almendras 500 g"), I("Cacao 500 g"), I("Castañas de cajú 500 g"), I("Girasol 250 g"), I("Huevo"), I("Lino 250 g"), I("Maní 2 kg"), I("Nueces 500 g"), I("Piñones"), I("Sésamo integral 500 g")] },
        { id: nid(), name: "Duraderos", items: [I("Avena 500 g"), I("Bicarbonato de sodio 200 g"), I("Copos de maíz 500 g"), I("Polvo para hornear 100 g")] },
        { id: nid(), name: "Muy duraderos", items: [I("Arvejas 1 kg"), I("Chía 500 g"), I("Garbanzos 1 kg"), I("Lentejas 1 kg"), I("Porotos negros 1 kg"), I("Porotos de soja 1 kg"), I("Quínoa 1 kg")] },
        { id: nid(), name: "Té", items: [I("Té negro"), I("Té verde"), I("Té de boldo"), G("Té a elección")] },
        { id: nid(), name: "Especias · compra puntual", items: [I("Achiote 10 g", "Solo cuando se necesita"), I("Anís 20 g", "Solo cuando se necesita"), I("Cardamomo 20 g", "Solo cuando se necesita"), I("Eneldo 10 g", "Solo cuando se necesita"), I("Estragón 10 g", "Solo cuando se necesita"), I("Fenogreco 15 g", "Solo cuando se necesita"), I("Vainilla", "Solo cuando se necesita")] },
      ],
    },
    {
      id: "farma", name: "Farmacity", emoji: "💊", color: "#0E8C8C",
      note: "Para no pensar demasiado, todo esto acá (suele haber mejor oferta que en DIA).",
      sections: [
        { id: nid(), name: "Higiene", items: [I("Alcohol"), I("Alcohol en gel"), I("Algodón"), I("Cepillo de dientes"), I("Curitas"), I("Desodorante"), I("Enjuague bucal"), I("Hilo dental"), I("Máquina de afeitar"), I("Pasta dental"), I("Preservativos"), I("Repelente")] },
        { id: nid(), name: "Belleza", items: [I("Crema humectante"), I("Gel de limpieza"), I("Protector solar corporal"), I("Protector solar facial")] },
      ],
    },
    {
      id: "otros", name: "Otros lugares", emoji: "📍", color: "#6C5CE7",
      note: "Cada producto tiene su lugar identificado.",
      sections: [
        { id: nid(), name: "Tercero", items: [G("Café"), I("Aceite de oliva"), I("Miel"), I("Comida para gatos"), I("Piedras sanitarias para gatos")] },
        { id: nid(), name: "Laur", items: [I("Aceite de oliva Laur 500 ml"), I("Aceto balsámico Millán 2 L"), I("Vinagre de manzana Lucaévivo"), I("Vinagre de vino blanco Lucaévivo"), I("Vinagre de vino tinto Lucaévivo")] },
        { id: nid(), name: "Asia Oriental", items: [I(ASIA_PESCADO), I(ASIA_SOJA)] },
        { id: nid(), name: "Esquina de las Aceitunas", items: [I("Aceitunas")] },
        { id: nid(), name: "Papelera", items: [I("Bolsas arranque 10x15"), I("Bolsas basura 34x38"), I("16 contenedores n°1"), I("15 contenedores n°2"), I("4 contenedores n°3")] },
        { id: nid(), name: "Buscar lugar", items: [G("Crema rosácea"), G("Proteína"), I("Shampoo sólido"), I("1 pila LR44"), I("2 pilas LR43"), I("Bombillas techo"), I("Bombillas escritorio")] },
      ],
    },
    {
      id: "pesce", name: "Frigorífico Pesce", emoji: "🦐", color: "#1B7A8C",
      note: "Pescados y mariscos congelados (tiendapesce.com.ar).",
      sections: [
        { id: nid(), name: "Congelados", items: [I("Salmón"), I("Langostinos"), I("Mejillones")] },
      ],
    },
    {
      id: "gustitos", name: "Gustitos", emoji: "✨", color: "#C2185B",
      note: "Al activarlos, anotá qué buscar exactamente esta vez.",
      sections: [
        { id: nid(), name: "Gustitos", items: [G("Queso premium"), G("Fiambre")] },
      ],
    },
  ];
}

/* Ítems que piden especificar qué buscar al activarse */
const SPEC_ITEMS = ["Café", "Crema rosácea", "Proteína", "Queso premium", "Fiambre", "Té a elección"];

/* Ítems que piden el precio pagado al marcarlos comprados (queda historial para comparar) */
const ASK_PRICE_ITEMS = ["Huevo"];

/* ---------- Foto de precios DIA (criterio: más barato normalizado por kg/L en tamaño similar) ---------- */
const PRICE_SNAPSHOT_V = "08/08/2026";

/* Descuentos adicionales por comercio (ej. DIA martes -20%; El Puente lun–vie -20%
   con tope de $6.000 de dto). La fuente de verdad es el campo `descuentos` de
   precios.json (se edita en el robot, puede cambiar de días, porcentajes, topes o
   comercios); esto es solo el respaldo sin red. */
const DESCUENTOS_SNAPSHOT = {
  dia: [{ dia: "martes", pct: 20 }, { dia: "miércoles", pct: 10 }, { dia: "jueves", pct: 15 }],
  puente: [{ dias: ["lunes", "martes", "miércoles", "jueves", "viernes"], pct: 20, tope: 6000 }],
  coto: {
    sin: { secciones: ["Carnicería"], items: ["Harina 000", "Harina 0000"] },
    promos: [{ dia: "martes", pct: 20 }, { dia: "miércoles", pct: 15 }, { dia: "jueves", pct: 30 }, { dia: "viernes", pct: 25 }],
  },
};
const DIAS_SEMANA = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];
const IDX_DIA_SEMANA = { domingo: 0, lunes: 1, martes: 2, miercoles: 3, "miércoles": 3, jueves: 4, viernes: 5, sabado: 6, "sábado": 6 };
const esHoyDia = (nombre) => new Date().getDay() === IDX_DIA_SEMANA[String(nombre).toLowerCase()];
const diasDe = (d) => d.dias || (d.dia ? [d.dia] : []);
const esHoyDto = (d) => diasDe(d).some(esHoyDia);
const nombreDto = (d) => { const ds = diasDe(d); return ds.length === 1 ? String(ds[0]) : `${String(ds[0]).slice(0, 3)} a ${String(ds[ds.length - 1]).slice(0, 3)}`; };
const abrevDto = (d) => { const ds = diasDe(d); return ds.length === 1 ? String(ds[0]).slice(0, 3) : `${String(ds[0]).slice(0, 3)}-${String(ds[ds.length - 1]).slice(0, 3)}`; };
const conDto = (precio, pct) => Math.round(precio * (1 - pct / 100));
const topeCompra = (d) => Math.round((d.tope * 100) / d.pct); // compra a partir de la cual el dto ya no crece
/* La config de un comercio puede ser una lista de promos, o { sin: {secciones, items}, promos: [...] }
   cuando la promo excluye partes del comercio (ej. COTO sin carnicería ni harinas comunes) */
const promosDe = (cfg) => (Array.isArray(cfg) ? cfg : (cfg && cfg.promos) || []);
const excluidoDeDto = (cfg, secName, it) => {
  const sin = cfg && !Array.isArray(cfg) ? cfg.sin : null;
  if (!sin) return false;
  return ((sin.secciones || []).includes(secName)) || ((sin.items || []).includes(it.name));
};
/* Mínimo de gasto de una promo (`min`, pedido 12/2026): el descuento aplica solo si lo que se gasta
   en el comercio llega a ese monto. Sin `min` (vacío en el editor) no hay mínimo. */
const llegaAlMinimo = (d, gasto) => !(d.min > 0) || gasto >= d.min;
/* Lo que devuelve una promo: % sobre la base que entra en la promo, recortado al tope si lo hay;
   nada si el gasto en el comercio no llega al mínimo. `gasto` = todo lo pendiente del comercio
   (también lo excluido de la promo: es lo que se paga en la caja). */
const ahorroDe = (base, d, gasto = base) => (llegaAlMinimo(d, gasto) ? Math.min((base * d.pct) / 100, d.tope > 0 ? d.tope : Infinity) : 0);
const condicionesDto = (d) => {
  const c = [d.min > 0 ? `mínimo ${fmt(d.min)}` : "", d.tope > 0 ? `tope ${fmt(d.tope)}` : ""].filter(Boolean);
  return c.length ? ` (${c.join(" · ")})` : "";
};
/* Opciones de un pick con precio: número (quesos) o { p, s: comercio de origen, u: kg|un } (verdulería) */
const opPrecio = (v) => (v && typeof v === "object" ? v.p : v);
const opSrc = (v) => (v && typeof v === "object" ? v.s || "" : "");
const opUnidad = (v) => (v && typeof v === "object" ? v.u || "" : "");
const opOnline = (v) => !!(v && typeof v === "object" && v.online);
/* Descuento o promo que solo vale comprando por internet (campo `online` de precios.json →
   `priceOnline`; pedido 09/09/2026): chip junto al precio, además del "· solo online" de la nota */
const OnlineChip = () => (
  <span className="text-xs font-semibold rounded-full" style={{ background: "#E3EDF7", color: "#1F4E79", padding: "2px 7px", whiteSpace: "nowrap" }}>solo online</span>
);
/* Precio que el robot no pudo volver a leer (pedido 10/12/2026): `l` de precios.json → `priceL` = fecha de
   la última lectura buena. Si quedó DIAS_VIEJO días o más detrás de la foto de precios (no de hoy: si la
   foto entera es vieja ya lo dice "Precios al…"), chip gris "precio del dd/mm" junto al precio. */
const DIAS_VIEJO = 3;
const diaDe = (f) => {
  const m = String(f || "").match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  return m ? Date.UTC(+m[3], +m[2] - 1, +m[1]) / 86400000 : null;
};
const precioViejo = (it) => {
  const l = diaDe(it.priceL), v = diaDe(it.priceV);
  return it.price > 0 && l !== null && v !== null && v - l >= DIAS_VIEJO ? it.priceL.slice(0, 5) : "";
};
const ViejoChip = ({ it }) => {
  const f = precioViejo(it);
  if (!f) return null;
  return (
    <span className="text-xs rounded-full" title={`No se pudo leer el precio desde el ${f}: puede haber cambiado`}
      style={{ background: "#EFEBE2", color: "#8A8170", padding: "2px 7px", whiteSpace: "nowrap" }}>precio del {f}</span>
  );
};
const ETIQUETA_SRC = { dia: "DIA", coto: "COTO" };
/* Página del producto en el sitio de origen (precios.json: `url`, o `urls: [{ n, url }]` en los
   compuestos de carnicería). En el ítem queda `priceLinks: [{ url, n? }]`; la pinta LinkChips. */
const TIENDA_URL = [["supermercadosdia", "DIA"], ["coto.com", "COTO"], ["frutosare", "Frutos del Are"], ["newgarden", "New Garden"], ["farmacity", "Farmacity"], ["carmin", "Carmín"], ["laurbuenosaires", "Laur"], ["laesquinadelasaceitunas", "la Esquina"], ["tiendanova", "Tienda Nova"], ["tiendapesce", "Pesce"], ["asiabaires", "Asia Oriental"], ["lacteoselpuente", "El Puente"]];
const tiendaDeUrl = (url) => {
  let host = "";
  try { host = new URL(url).hostname; } catch (e) { return ""; }
  const t = TIENDA_URL.find(([k]) => host.includes(k));
  return t ? t[1] : host.replace(/^www\./, "");
};
/* Links fijos para ítems SIN precio del robot (la página es de categoría, no de un producto):
   se muestran igual que los de precios.json. Pedido 01/12/2026: la Esquina de las Aceitunas. */
const LINK_FIJO = {
  "Aceitunas": [{ url: "https://www.laesquinadelasaceitunas.com/aceitunas" }],
};
/* Página del comercio, para entrar a mano desde su tarjeta en Listas y en Comprar (pedido 11/12/2026) */
const LINK_COMERCIO = { puente: "https://ofertas.lacteoselpuente.com.ar/" };
const linksDeItem = (it) => (it.price > 0 && it.priceLinks) || LINK_FIJO[it.name] || null;
/* Grado de procesamiento según NOVA (pedido 09/12/2026), marcado muy sutil junto al nombre:
   "proc" = procesado (alimento + sal/aceite/vinagre, conservado: latas, quesos, aceitunas) ·
   "ultra" = ultraprocesado (aditivos cosméticos, resaltadores, formulaciones industriales).
   Lo natural y los ingredientes culinarios (sal, azúcar, aceites, vinagres, harinas) van SIN
   marca, igual que lo fuera de temporada. Es vista: sale del nombre, no se guarda ni migra.
   Decisiones del usuario: copos de maíz = los Granix (azúcar, malta, lecitina) · crema de El
   Puente = natural (solo crema estandarizada y pasteurizada) · aceto Millán = natural · salsas de
   pescado (Squid) y de soja (Kikkoman) = proc (la He Shun Yuan, con INS 621, era ultra) · proteína en polvo = ultra por las dudas · fiambre
   sin marca (cambia cada vez) · en la Achura solo chorizo y morcilla. Se pinta "P" / "U". */
const NOVA = {
  "Papas fritas": "ultra", "Caldo en cubos": "ultra", "Pan rallado": "ultra", "Copos de maíz 500 g": "ultra",
  "Proteína": "ultra",
  "Atún": "proc", "Caballa en lata": "proc", "Champiñones en lata": "proc", "Arvejas en lata": "proc",
  "Choclo en lata": "proc", "Jardinera en lata": "proc", "Extracto de tomate": "proc", "Jugo de tomate en sachet": "proc",
  "Aceitunas": "proc", "Salsa de pescado Squid 300 ml": "proc", "Salsa de soja Kikkoman 500 ml": "proc",
  "Fundente": "proc", "Pizza": "proc", "Provoletta": "proc", "Queso para picada": "proc", "Queso para rayar": "proc", "Queso premium": "proc",
};
const NOVA_OPCION = { "Chorizo": "ultra", "Morcilla": "ultra" }; // opciones de un pick (Achura)
const NOVA_TXT = { proc: "procesado", ultra: "ultraprocesado" };
/* Una letra en un círculo chico (pedido 09/12/2026: "P"/"U"): el círculo la separa del nombre
   (no se lee como parte de él ni como unidad) y la U va en terracota apagada, un punto más visible
   que la P gris, porque es la que sirve para decidir. Con `heredar` (chip elegido, fondo de
   color) toma el color del chip. */
function NovaTag({ name, opcion = false, heredar = false }) {
  const n = (opcion ? NOVA_OPCION : NOVA)[name];
  if (!n) return null;
  return (
    <span className={"nova nova-" + n} role="img" aria-label={NOVA_TXT[n]} title={NOVA_TXT[n]}
      style={heredar ? { color: "inherit", borderColor: "currentColor", opacity: 0.8 } : null}>
      {n === "ultra" ? "U" : "P"}
    </span>
  );
}
const linksDe = (snap) => {
  if (!snap || typeof snap !== "object") return null;
  if (Array.isArray(snap.urls) && snap.urls.length) return snap.urls;
  return snap.url ? [{ url: snap.url }] : null;
};
/* Config efectiva de descuentos (pedido 26/09/2026): la de precios.json, pisada COMERCIO POR
   COMERCIO con lo que el usuario configuró en la app. Las exclusiones (`sin`, ej. COTO sin
   carnicería) son estructurales y siguen saliendo del JSON. */
function mezclarDtos(base, propios) {
  const out = { ...(base || {}) };
  for (const [id, promos] of Object.entries(propios || {})) {
    const b = (base || {})[id];
    const sin = b && !Array.isArray(b) ? b.sin : null;
    out[id] = sin ? { sin, promos } : promos;
  }
  return out;
}
const resumenDtos = (cfg) => {
  const promos = promosDe(cfg);
  if (!promos.length) return "Sin descuentos por día";
  // cada dto con SUS condiciones (el mínimo y el tope son de cada día, no del comercio)
  return "Dto. adicional: " + promos.map((d) => `${abrevDto(d)} -${d.pct}%${condicionesDto(d)}`).join(" · ");
};

/* Mejor % vigente HOY de una config de descuentos (sin tope: es para un ítem suelto). Con `gasto`,
   las promos con mínimo solo cuentan si ese gasto llega. */
const pctHoyDe = (cfg, gasto = Infinity) => promosDe(cfg).filter(esHoyDto).filter((d) => llegaAlMinimo(d, gasto)).reduce((a, d) => Math.max(a, d.pct), 0);
const PRICES = {
  "Aceite de girasol": { p: 5200, n: "Cañuelas 1,5 L · oferta -20%" },
  "Agua mineral bidón": { p: 3600, n: "DIA 6,25 L" },
  "Arroz integral 1 kg": { p: 1395, n: "Cuquets 1 kg · oferta -34%" },
  "Atún": { p: 1390, n: "Desmenuzado DIA 170 g · lomitos DIA $2.300 c/oferta" },
  "Azúcar 500 g": { p: 590, n: "Azucel 500 g · oferta -17%" },
  "Grasa bovina 1 kg": { p: 5100, n: "2× Grasa Bovina DIA 500 g · oferta -15% · gana al 1 kg ($6.800)" },
  "Harina de maíz 1 kg": { p: 3650, n: "Morixe p/arepas 1 kg" },
  "Leche larga vida": { p: 1700, n: "DIA entera 1 L · oferta -22%" },
  "Maicena 500 g": { p: 4089, n: "Maizena clásica 500 g" },
  "Papas fritas": { p: 4601, n: "Tubo DIA sabor original 150 g" },
  "Polenta 1 kg": { p: 1390, n: "2× Molinos Ala 500 g · oferta -35%" },
  "Sal entrefina 500 g": { p: 840, n: "DIA Parrillera 500 g" },
  "Sal fina 500 g": { p: 650, n: "DIA 500 g · oferta -34%" },
  "Sal gruesa 500 g": { p: 1050, n: "DIA 1 kg · mejor $/kg" },
  "Vinagre de alcohol 1 L": { p: 1565, n: "DIA 1 L" },
  "Vinagre de manzana 500 ml": { p: 2030, n: "DIA 500 ml" },
  "Yerba 1 kg": { p: 3200, n: "Amanda Tradicional 1 kg · oferta -35%" },
};
const fmt = (n) => "$ " + Math.round(n).toLocaleString("es-AR");

const hoyStr = () => {
  const d = new Date();
  const p2 = (n) => String(n).padStart(2, "0");
  return p2(d.getDate()) + "/" + p2(d.getMonth() + 1) + "/" + d.getFullYear();
};

const difTxt = (nuevo, viejo) => {
  const d = Math.round((nuevo / viejo - 1) * 100);
  return d === 0 ? "igual" : (d > 0 ? "+" : "") + d + "%";
};

/* Variaciones de precio (campos d/dv de precios.json → priceD/priceDV):
   una variación se considera "reciente" y se muestra durante DIAS_AVISO días,
   así aunque no abras la app justo ese día no te la perdés. */
const DIAS_AVISO = 4;
const edadDias = (fecha) => {
  const m = String(fecha || "").match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return 9999;
  return Math.floor((new Date() - new Date(+m[3], +m[2] - 1, +m[1])) / 86400000);
};
const varReciente = (it) => !!it.priceD && it.price > 0 && edadDias(it.priceDV) <= DIAS_AVISO;

/* ▲/▼ de variación reciente, con cuántos días hace que cambió */
function DeltaBadge({ it }) {
  if (!varReciente(it)) return null;
  const d = it.priceD;
  const baja = d < 0;
  const pct = Math.round((Math.abs(d) / (it.price - d)) * 100);
  const txt = pct >= 1 ? pct + "%" : "$" + Math.round(Math.abs(d)).toLocaleString("es-AR");
  const dias = Math.max(0, edadDias(it.priceDV));
  return (
    <span className="rounded-full font-semibold" title={`antes ${fmt(it.price - d)}`}
      style={{ background: baja ? "#E2F0DA" : "#F8E3DC", color: baja ? "#2F5E14" : "#9B3A1C", fontSize: 11, padding: "2px 7px", whiteSpace: "nowrap" }}>
      {baja ? "▼ -" : "▲ +"}{txt}{dias >= 1 ? ` · hace ${dias}d` : ""}
    </span>
  );
}

/* Compra con precio cargado a mano (askPrice, hoy solo Huevo): marca comprado, guarda
   el pago en el historial (últimos 12) y arma la nota comparativa contra el anterior */
function compraConPrecio(it, precio, priceDate) {
  const fecha = hoyStr();
  const previos = (it.priceHist || []).filter((h) => h.t !== fecha); // corregir el mismo día no duplica
  const ult = previos[previos.length - 1];
  const nota = "Pagado el " + fecha + (ult && ult.p > 0 ? ` · antes ${fmt(ult.p)} (${difTxt(precio, ult.p)})` : "");
  return {
    have: true,
    price: precio,
    priceNote: nota,
    priceD: 0,
    priceDV: "",
    priceV: "manual@" + priceDate,
    priceHist: [...previos, { p: precio, t: fecha }].slice(-12),
  };
}

/* Referencia MAYORISTA del Mercado Central (solo Verdulería): $/kg del último día
   publicado. Va aparte del precio minorista (DIA/COTO), que es donde se puede comprar. */
function MCLine({ mc }) {
  if (!mc || !(mc.p > 0)) return null;
  return (
    <div className="text-xs mt-1" style={{ color: "#8A8170" }}>
      Mercado Central (mayorista): {fmt(mc.p)}/kg{mc.n ? ` · ${mc.n}` : ""}{mc.f ? ` · ${mc.f.slice(0, 5)}` : ""}
    </div>
  );
}

/* La que sigue en precio (pedido 11/12/2026, solo DIA y COTO; `alt` de precios.json → `priceAlt`):
   tocar la nota del precio alterna entre la más barata y la segunda, con su precio, su link y su
   stock; los puntitos ●○ avisan que hay dos. Es solo vista: no se guarda, y el total y los
   descuentos de la tarjeta siguen con la más barata. */
const conAlt = (it) => {
  const a = it.priceAlt;
  return { ...it, price: a.p, priceNote: a.n || "", priceLinks: a.url ? [{ url: a.url }] : null, priceOnline: !!a.online,
    priceSuc: Array.isArray(a.suc) ? a.suc : null, priceD: 0, priceDV: "" };
};
function useAlt(it) {
  const [ver, setVer] = useState(false);
  const hay = !!(it.priceAlt && it.priceAlt.p > 0 && it.price > 0 && !it.dyn && it.type !== "pick");
  const on = hay && ver;
  return { hay, on, v: on ? conAlt(it) : it, alternar: () => setVer((x) => !x) };
}

/* La nota del precio; con segunda opción es un botón (blanco de toque de 32 px, no cambia el
   estado de la fila) que alterna entre las dos */
function NotaPrecio({ it, alt, className = "", style = {}, prefijo = "" }) {
  const { hay, on, v, alternar } = alt;
  if (!hay) return <div className={className} style={style}>{prefijo}{v.priceNote}</div>;
  const dif = it.priceAlt.dif;
  const difTxt = typeof dif === "number" && dif !== 0 ? ` (${dif > 0 ? "+" : ""}${dif}%)` : "";
  return (
    <button type="button" onClick={(e) => { e.stopPropagation(); alternar(); }} aria-pressed={on}
      aria-label={on ? "Volver a la más barata" : "Ver la que sigue en precio"}
      title={on ? "Tocá para volver a la más barata" : "Tocá para ver la que sigue en precio"}
      className={className} style={{ ...style, display: "flex", alignItems: "flex-start", gap: 8, width: "100%", minHeight: 32, paddingTop: 4, paddingBottom: 4 }}>
      <span style={{ flex: 1 }}>{on ? <><span style={{ fontWeight: 700 }}>la que sigue{difTxt}:</span> {v.priceNote}</> : <>{prefijo}{v.priceNote}</>}</span>
      <span aria-hidden="true" style={{ fontSize: 10, letterSpacing: 2, color: "#8A8170", whiteSpace: "nowrap", lineHeight: "16px" }}>{on ? "○●" : "●○"}</span>
    </button>
  );
}

/* Píldora "ver en COTO ↗" que abre la página del producto en el navegador (otra pestaña).
   Compuestos: una por corte ("falda ↗ · osobuco ↗"). `corto`: solo "↗" (filas de opciones).
   Blanco de toque de 32 px y frena el click para no cambiar el estado de la fila. */
function LinkChips({ links, corto = false }) {
  if (!links || !links.length) return null;
  return (
    <span style={{ display: "inline-flex", flexWrap: "wrap", gap: 6 }}>
      {links.map((l, i) => {
        const tienda = tiendaDeUrl(l.url);
        const etiqueta = l.n ? `${l.n}` : `ver en ${tienda}`;
        return (
          <a key={i} href={l.url} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}
            aria-label={l.n ? `ver ${l.n} en ${tienda}` : etiqueta}
            className="text-xs font-semibold rounded-full presionable"
            style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 4, padding: corto ? "6px 9px" : "6px 12px", minHeight: 32, minWidth: corto ? 32 : 0,
              color: "#8A8170", background: "#FAF7F0", border: "1px dashed #C9C2B2", textDecoration: "none", whiteSpace: "nowrap" }}>
            {corto ? "↗" : `${etiqueta} ↗`}
          </a>
        );
      })}
    </span>
  );
}

/* Aplica un set de precios sobre las listas, respetando ediciones manuales de la misma versión */
function applyPrices(stores, prices, version) {
  return stores.map((s) => ({
    ...s,
    sections: s.sections.map((sec) => ({
      ...sec,
      items: sec.items.map((it) => {
        const snap = prices[it.name];
        // Re-aplicar la misma versión es inocuo y trae campos nuevos (op, d/dv);
        // solo una edición manual de ESTA versión se respeta hasta la foto siguiente.
        // p: 0 = "sin referencia real" (Verdulería: ni DIA ni COTO la venden): se BORRA el precio que
        // hubiera (típico: un SKU fantasma de COTO ya filtrado), conservando la referencia mayorista
        if (snap && snap.p === 0 && it.priceV !== "manual@" + version) {
          return { ...it, price: 0, priceNote: "", priceD: 0, priceDV: "", priceOp: null, priceSrc: "", priceMC: snap.mc || null, priceLinks: null, priceSuc: null, priceAlt: null, priceV: version };
        }
        if (snap && snap.p > 0 && it.priceV !== "manual@" + version) {
          return { ...it, price: snap.p, priceNote: snap.n || "", priceD: snap.d || 0, priceDV: snap.dv || (snap.d ? version : ""), priceOp: snap.op || null, priceSrc: snap.s || "", priceMC: snap.mc || null, priceLinks: linksDe(snap), priceOnline: !!snap.online, priceSuc: Array.isArray(snap.suc) ? snap.suc : null, priceAlt: snap.alt && snap.alt.p > 0 ? snap.alt : null, priceL: snap.l || "", priceV: version };
        }
        return it;
      }),
    })),
  }));
}

const A_VECES = ["Limón", "Palta", "Tomate"]; // Verdulería/"A veces en stock" (v25)
const LAUR_ACEITE = "Aceite de oliva Laur 500 ml";
const LAUR_ACETO = "Aceto balsámico Millán 2 L";
/* Supermercado Asia Oriental (barrio chino, 09/12/2026): las dos salsas asiáticas pasan ahí (v30).
   Pescado = la Squid de 300 ml (anchoa, sal y azúcar: procesada, sin el glutamato de la He Shun Yuan) ·
   soja = la Kikkoman de 500 ml (reemplaza a la Lee Kum Kee de Tienda Nova). */
const ASIA_PESCADO = "Salsa de pescado Squid 300 ml";
const ASIA_SOJA = "Salsa de soja Kikkoman 500 ml";
const LAUR_VINAGRES = ["Vinagre de manzana Lucaévivo", "Vinagre de vino blanco Lucaévivo", "Vinagre de vino tinto Lucaévivo"];

/* Normaliza datos guardados con versiones anteriores de la app */
function migrate(stores) {
  let out = stores.map((s) => ({
    ...s,
    sections: s.sections.map((sec) => ({
      ...sec,
      items: sec.items.map((it) => (it.type === "pick" ? it : { ...it, askSpec: SPEC_ITEMS.includes(it.name), askPrice: ASK_PRICE_ITEMS.includes(it.name) })),
    })),
  }));

  // v2 · Huevo: de Verdulería a Dietética (conservando su estado)
  let huevo = null;
  out = out.map((s) => s.id !== "verdu" ? s : {
    ...s,
    sections: s.sections.map((sec) => {
      const found = sec.items.find((it) => it.name === "Huevo");
      if (found) huevo = found;
      return found ? { ...sec, items: sec.items.filter((it) => it.name !== "Huevo") } : sec;
    }),
  });
  if (huevo) {
    out = out.map((s) => s.id !== "diet" ? s : {
      ...s,
      sections: s.sections.map((sec) => {
        if (sec.name !== "Perecederos" || sec.items.some((it) => it.name === "Huevo")) return sec;
        return { ...sec, items: [huevo, ...sec.items] };
      }),
    });
  }

  // v2 · Farmacity: sumar Desodorante y Preservativos si no están
  out = out.map((s) => s.id !== "farma" ? s : {
    ...s,
    sections: s.sections.map((sec) => {
      if (sec.name !== "Higiene") return sec;
      const nuevos = [];
      if (!sec.items.some((it) => it.name === "Desodorante")) nuevos.push({ id: "mig-deso", name: "Desodorante", note: "", spec: "", have: true });
      if (!sec.items.some((it) => it.name === "Preservativos")) nuevos.push({ id: "mig-prese", name: "Preservativos", note: "", spec: "", have: true });
      return nuevos.length ? { ...sec, items: [...sec.items, ...nuevos] } : sec;
    }),
  });

  // v3 · Estructurales: sumar Alcaucil y Espárragos a las opciones
  out = out.map((s) => s.id !== "verdu" ? s : {
    ...s,
    sections: s.sections.map((sec) => ({
      ...sec,
      items: sec.items.map((it) => {
        if (it.type !== "pick" || it.name !== "Estructurales") return it;
        const faltan = ["Alcaucil", "Espárragos"].filter((n) => !it.options.includes(n));
        return faltan.length ? { ...it, options: [...it.options, ...faltan] } : it;
      }),
    })),
  });

  // v4 · COTO: combo unificado en un solo ítem + bandera de temporada en Carnicería
  out = out.map((s) => s.id !== "coto" ? s : {
    ...s,
    sections: s.sections.map((sec) => {
      if (sec.name !== "Carnicería") return sec;
      let items = sec.items;
      const viejos = items.filter((it) => it.name === "Combo de temporada · corte 1" || it.name === "Combo de temporada · corte 2");
      if (viejos.length > 0) {
        const pendiente = viejos.some((it) => !it.have);
        const idx = items.indexOf(viejos[0]);
        items = items.filter((it) => !viejos.includes(it));
        items = [
          ...items.slice(0, idx),
          { id: "mig-combo", name: "Combo de temporada", note: "", spec: "", have: !pendiente, dyn: "combo" },
          ...items.slice(idx),
        ];
      }
      return { ...sec, banner: "carne", items };
    }),
  });

  // v6 · Dietética: sumar Piñones a Perecederos (precio de referencia de New Garden)
  out = out.map((s) => s.id !== "diet" ? s : {
    ...s,
    sections: s.sections.map((sec) => {
      if (sec.name !== "Perecederos" || sec.items.some((it) => it.name === "Piñones")) return sec;
      const idx = sec.items.findIndex((it) => it.name === "Nueces 500 g");
      const nuevo = { id: "mig-pinones", name: "Piñones", note: "", spec: "", have: true };
      const items = idx >= 0 ? [...sec.items.slice(0, idx + 1), nuevo, ...sec.items.slice(idx + 1)] : [...sec.items, nuevo];
      return { ...sec, items };
    }),
  });

  // v7 · Salsa de pescado pasa de "Otros lugares" a Dietética/Muy duraderos
  //      y Champiñones congelados se convierte en Hongos para cocinar (Carmín)
  const dietTieneSalsa = out.some((s) => s.id === "diet" && s.sections.some((sec) => sec.items.some((it) => it.name === "Salsa de pescado")));
  const dietTieneMuyDuraderos = out.some((s) => s.id === "diet" && s.sections.some((sec) => sec.name === "Muy duraderos"));
  let salsa = null;
  if (dietTieneSalsa || dietTieneMuyDuraderos) {
    out = out.map((s) => s.id !== "otros" ? s : {
      ...s,
      sections: s.sections
        .map((sec) => {
          const found = sec.items.find((it) => it.name === "Salsa de pescado");
          if (found) salsa = found;
          return found ? { ...sec, items: sec.items.filter((it) => it.name !== "Salsa de pescado") } : sec;
        })
        .filter((sec) => !(sec.name === "New Garden" && sec.items.length === 0)),
    });
  }
  if (salsa && !dietTieneSalsa) {
    out = out.map((s) => s.id !== "diet" ? s : {
      ...s,
      sections: s.sections.map((sec) => sec.name !== "Muy duraderos" ? sec : { ...sec, items: [...sec.items, { ...salsa, note: salsa.note || "La compramos en New Garden" }] }),
    });
  }
  out = out.map((s) => s.id !== "otros" ? s : {
    ...s,
    sections: s.sections.map((sec) => ({
      ...sec,
      items: sec.items.map((it) => it.name === "Champiñones congelados"
        ? { ...it, name: "Hongos para cocinar", price: 0, priceNote: "", priceV: "" }
        : it),
    })),
  });

  // v8 · Farmacity: sumar Alcohol en gel a Higiene
  out = out.map((s) => s.id !== "farma" ? s : {
    ...s,
    sections: s.sections.map((sec) => {
      if (sec.name !== "Higiene" || sec.items.some((it) => it.name === "Alcohol en gel")) return sec;
      const idx = sec.items.findIndex((it) => it.name === "Alcohol");
      const nuevo = { id: "mig-alcogel", name: "Alcohol en gel", note: "", spec: "", have: true };
      const items = idx >= 0 ? [...sec.items.slice(0, idx + 1), nuevo, ...sec.items.slice(idx + 1)] : [...sec.items, nuevo];
      return { ...sec, items };
    }),
  });

  // v9 · askPrice (Huevo): historial de pagos; se siembra una sola vez desde el precio
  //      manual que ya estuviera cargado (la fecha sale del propio priceV)
  out = out.map((s) => ({
    ...s,
    sections: s.sections.map((sec) => ({
      ...sec,
      items: sec.items.map((it) => {
        if (!ASK_PRICE_ITEMS.includes(it.name)) return it;
        if (Array.isArray(it.priceHist) && it.priceHist.length > 0) return it;
        if (it.price > 0 && typeof it.priceV === "string" && it.priceV.startsWith("manual@")) {
          return { ...it, priceHist: [{ p: it.price, t: it.priceV.slice("manual@".length) }] };
        }
        return { ...it, priceHist: [] };
      }),
    })),
  }));

  // v10 · DIA: Vinagre de manzana pasa a 500 ml (el envase real) y Esponja → Esponja salvauñas
  out = out.map((s) => s.id !== "dia" ? s : {
    ...s,
    sections: s.sections.map((sec) => ({
      ...sec,
      items: sec.items.map((it) =>
        it.name === "Vinagre de manzana 1 L" ? { ...it, name: "Vinagre de manzana 500 ml", price: 0, priceNote: "", priceD: 0, priceV: "" }
          : it.name === "Esponja" ? { ...it, name: "Esponja salvauñas", price: 0, priceNote: "", priceD: 0, priceV: "" }
            : it),
    })),
  });

  // v11 · nuevo comercio: Frigorífico Pesce (salmón, langostinos, mejillones)
  if (!out.some((s) => s.id === "pesce")) {
    const pesce = {
      id: "pesce", name: "Frigorífico Pesce", emoji: "🦐", color: "#1B7A8C",
      note: "Pescados y mariscos congelados (tiendapesce.com.ar).",
      sections: [{
        id: "mig-pesce-1", name: "Congelados",
        items: [
          { id: "mig-salmon", name: "Salmón", note: "", spec: "", have: true },
          { id: "mig-lango", name: "Langostinos", note: "", spec: "", have: true },
          { id: "mig-meji", name: "Mejillones", note: "", spec: "", have: true },
        ],
      }],
    };
    const iGustitos = out.findIndex((s) => s.id === "gustitos");
    out = iGustitos >= 0 ? [...out.slice(0, iGustitos), pesce, ...out.slice(iGustitos)] : [...out, pesce];
  }

  // v12 · COTO/Carnicería: sumar Pollo entero (refrigerado), antes de Roast beef
  out = out.map((s) => s.id !== "coto" ? s : {
    ...s,
    sections: s.sections.map((sec) => {
      if (sec.name !== "Carnicería" || sec.items.some((it) => it.name === "Pollo entero")) return sec;
      const iRoast = sec.items.findIndex((it) => it.name === "Roast beef");
      const nuevo = { id: "mig-pollo", name: "Pollo entero", note: "Refrigerado (no congelado)", spec: "", have: true };
      const items = iRoast >= 0 ? [...sec.items.slice(0, iRoast), nuevo, ...sec.items.slice(iRoast)] : [...sec.items, nuevo];
      return { ...sec, items };
    }),
  });

  // v13 · Otros lugares: sección Papelera (bolsas y contenedores), antes de "Buscar lugar"
  out = out.map((s) => {
    if (s.id !== "otros" || s.sections.some((sec) => sec.name === "Papelera")) return s;
    const papelera = {
      id: "mig-papelera", name: "Papelera",
      items: [
        { id: "mig-pap-1", name: "Bolsas arranque 10x15", note: "", spec: "", have: true },
        { id: "mig-pap-2", name: "Bolsas basura 34x38", note: "", spec: "", have: true },
        { id: "mig-pap-3", name: "16 contenedores n°1", note: "", spec: "", have: true },
        { id: "mig-pap-4", name: "15 contenedores n°2", note: "", spec: "", have: true },
        { id: "mig-pap-5", name: "4 contenedores n°3", note: "", spec: "", have: true },
      ],
    };
    const iBuscar = s.sections.findIndex((sec) => sec.name === "Buscar lugar");
    const sections = iBuscar >= 0 ? [...s.sections.slice(0, iBuscar), papelera, ...s.sections.slice(iBuscar)] : [...s.sections, papelera];
    return { ...s, sections };
  });

  // v14 · DIA/Otros: film transparente, papel aluminio y papel manteca
  out = out.map((s) => {
    if (s.id !== "dia") return s;
    const nuevos = ["Film transparente", "Papel aluminio", "Papel manteca"];
    const armar = (n) => ({ id: "mig-" + n.toLowerCase().replace(/\s+/g, "-"), name: n, note: "", spec: "", have: true });
    const iOtros = s.sections.findIndex((sec) => sec.name === "Otros");
    if (iOtros < 0) {
      return { ...s, sections: [...s.sections, { id: "mig-dia-otros", name: "Otros", items: nuevos.map(armar) }] };
    }
    return {
      ...s,
      sections: s.sections.map((sec, i) => {
        if (i !== iOtros) return sec;
        const faltan = nuevos.filter((n) => !sec.items.some((it) => it.name === n));
        return faltan.length ? { ...sec, items: [...sec.items, ...faltan.map(armar)] } : sec;
      }),
    };
  });

  // v15 · COTO: "Almacén · harinas Chacabuco" pasa a "Harinas Chacabuco" y nace la sección
  //       Almacén (primera) con Extracto de tomate
  out = out.map((s) => {
    if (s.id !== "coto") return s;
    let sections = s.sections.map((sec) => sec.name === "Almacén · harinas Chacabuco" ? { ...sec, name: "Harinas Chacabuco" } : sec);
    const extracto = { id: "mig-extracto", name: "Extracto de tomate", note: "", spec: "", have: true };
    const iAlmacen = sections.findIndex((sec) => sec.name === "Almacén");
    if (iAlmacen < 0) sections = [{ id: "mig-coto-almacen", name: "Almacén", items: [extracto] }, ...sections];
    else if (!sections[iAlmacen].items.some((it) => it.name === "Extracto de tomate")) {
      sections = sections.map((sec, i) => (i === iAlmacen ? { ...sec, items: [...sec.items, extracto] } : sec));
    }
    return { ...s, sections };
  });

  // v16 · DIA: "Aceite de girasol 1 L" → "Aceite de girasol" (la botella más barata, del tamaño que sea)
  out = out.map((s) => s.id !== "dia" ? s : {
    ...s,
    sections: s.sections.map((sec) => ({
      ...sec,
      items: sec.items.map((it) => it.name === "Aceite de girasol 1 L"
        ? { ...it, name: "Aceite de girasol", price: 0, priceNote: "", priceD: 0, priceDV: "", priceV: "" }
        : it),
    })),
  });

  // v17 · Otros lugares/Tercero: comida y piedras sanitarias para gatos (sin precio: se compran en Tercero)
  out = out.map((s) => {
    if (s.id !== "otros") return s;
    const nuevos = ["Comida para gatos", "Piedras sanitarias para gatos"];
    const armar = (n) => ({ id: "mig-" + n.toLowerCase().replace(/\s+/g, "-"), name: n, note: "", spec: "", have: true });
    const iTercero = s.sections.findIndex((sec) => sec.name === "Tercero");
    if (iTercero < 0) return { ...s, sections: [{ id: "mig-tercero", name: "Tercero", items: nuevos.map(armar) }, ...s.sections] };
    return {
      ...s,
      sections: s.sections.map((sec, i) => {
        if (i !== iTercero) return sec;
        const faltan = nuevos.filter((n) => !sec.items.some((it) => it.name === n));
        return faltan.length ? { ...sec, items: [...sec.items, ...faltan.map(armar)] } : sec;
      }),
    };
  });

  // v18 · DIA/Limpieza e higiene: Guantes grandes (antes de Jabón Dove; crea la sección si falta)
  out = out.map((s) => {
    if (s.id !== "dia") return s;
    const guantes = { id: "mig-guantes-grandes", name: "Guantes grandes", note: "", spec: "", have: true };
    const iLimp = s.sections.findIndex((sec) => sec.name === "Limpieza e higiene");
    if (iLimp < 0) {
      const iAlm = s.sections.findIndex((sec) => sec.name === "Almacén");
      const nueva = { id: "mig-dia-limpieza", name: "Limpieza e higiene", items: [guantes] };
      return { ...s, sections: [...s.sections.slice(0, iAlm + 1), nueva, ...s.sections.slice(iAlm + 1)] };
    }
    return {
      ...s,
      sections: s.sections.map((sec, i) => {
        if (i !== iLimp || sec.items.some((it) => it.name === "Guantes grandes")) return sec;
        const iJabon = sec.items.findIndex((it) => it.name === "Jabón Dove");
        const items = iJabon >= 0 ? [...sec.items.slice(0, iJabon), guantes, ...sec.items.slice(iJabon)] : [...sec.items, guantes];
        return { ...sec, items };
      }),
    };
  });

  // v19 · Verdulería/Contundentes: suma la opción Nabo (orden alfabético; conserva picked y estado)
  out = out.map((s) => s.id !== "verdu" ? s : {
    ...s,
    sections: s.sections.map((sec) => ({
      ...sec,
      items: sec.items.map((it) => {
        if (it.type !== "pick" || it.name !== "Contundentes" || (it.options || []).includes("Nabo")) return it;
        const options = [...(it.options || [])];
        const i = options.findIndex((o) => o.localeCompare("Nabo", "es") > 0);
        options.splice(i < 0 ? options.length : i, 0, "Nabo");
        return { ...it, options };
      }),
    })),
  });

  // v20 · Salen los hongos de Carmín: se borra "Hongos para cocinar" (y la sección si queda vacía) y nace
  //       "Champiñones en lata" en COTO/Almacén, antes de Extracto de tomate. Si los hongos estaban por
  //       comprar, la lata nace por comprar (reemplaza a ese pendiente).
  {
    const hongos = out.flatMap((s) => s.sections.flatMap((sec) => sec.items)).find((it) => it.name === "Hongos para cocinar");
    out = out.map((s) => s.id !== "otros" ? s : {
      ...s,
      sections: s.sections
        .map((sec) => ({ ...sec, items: sec.items.filter((it) => it.name !== "Hongos para cocinar") }))
        .filter((sec) => sec.items.length > 0 || !/carm[ií]n/i.test(sec.name)),
    });
    out = out.map((s) => {
      if (s.id !== "coto" || s.sections.some((sec) => sec.items.some((it) => it.name === "Champiñones en lata"))) return s;
      const lata = { id: "mig-champinones-lata", name: "Champiñones en lata", note: "", spec: "", have: hongos ? hongos.have !== false : true };
      const iAlm = s.sections.findIndex((sec) => sec.name === "Almacén");
      if (iAlm < 0) return { ...s, sections: [{ id: "mig-coto-almacen", name: "Almacén", items: [lata] }, ...s.sections] };
      return {
        ...s,
        sections: s.sections.map((sec, i) => {
          if (i !== iAlm) return sec;
          const iExt = sec.items.findIndex((it) => it.name === "Extracto de tomate");
          return { ...sec, items: iExt >= 0 ? [...sec.items.slice(0, iExt), lata, ...sec.items.slice(iExt)] : [lata, ...sec.items] };
        }),
      };
    });
  }

  // v21 · COTO/Almacén: suma Caballa en lata (primera del almacén; la sección ya existe desde v15/v20)
  out = out.map((s) => {
    if (s.id !== "coto" || s.sections.some((sec) => sec.items.some((it) => it.name === "Caballa en lata"))) return s;
    const caballa = { id: "mig-caballa-lata", name: "Caballa en lata", note: "", spec: "", have: true };
    const iAlm = s.sections.findIndex((sec) => sec.name === "Almacén");
    if (iAlm < 0) return { ...s, sections: [{ id: "mig-coto-almacen", name: "Almacén", items: [caballa] }, ...s.sections] };
    return { ...s, sections: s.sections.map((sec, i) => (i === iAlm ? { ...sec, items: [caballa, ...sec.items] } : sec)) };
  });

  // v22 · DIA/Limpieza e higiene: la Lavandina se parte en dos. La de siempre pasa a "Lavandina para
  //       limpieza" (mismo criterio: conserva estado y precio) y nace "Lavandina para cocina" (la común,
  //       sin aditivos) justo antes, con el mismo estado: si la lavandina estaba por comprar, las dos lo están.
  out = out.map((s) => {
    if (s.id !== "dia" || s.sections.some((sec) => sec.items.some((it) => it.name === "Lavandina para cocina"))) return s;
    const vieja = s.sections.flatMap((sec) => sec.items).find((it) => it.name === "Lavandina" || it.name === "Lavandina para limpieza");
    const have = vieja ? vieja.have !== false : true;
    const cocina = { id: "mig-lavandina-cocina", name: "Lavandina para cocina", note: "", spec: "", have };
    const conVieja = s.sections.findIndex((sec) => sec.items.includes(vieja));
    if (conVieja >= 0) {
      return {
        ...s,
        sections: s.sections.map((sec, i) => {
          if (i !== conVieja) return sec;
          const j = sec.items.indexOf(vieja);
          const limpieza = { ...vieja, name: "Lavandina para limpieza" };
          return { ...sec, items: [...sec.items.slice(0, j), cocina, limpieza, ...sec.items.slice(j + 1)] };
        }),
      };
    }
    // Sin ninguna lavandina en el celular: nacen las dos en Limpieza e higiene (la sección existe desde v18)
    const limpieza = { id: "mig-lavandina-limpieza", name: "Lavandina para limpieza", note: "", spec: "", have: true };
    const iLimp = s.sections.findIndex((sec) => sec.name === "Limpieza e higiene");
    if (iLimp < 0) return s;
    return {
      ...s,
      sections: s.sections.map((sec, i) => {
        if (i !== iLimp) return sec;
        const iLv = sec.items.findIndex((it) => it.name === "Limpia vidrios");
        const nuevas = [cocina, limpieza];
        return { ...sec, items: iLv >= 0 ? [...sec.items.slice(0, iLv), ...nuevas, ...sec.items.slice(iLv)] : [...sec.items, ...nuevas] };
      }),
    };
  });

  // v23 · Otros lugares: el aceto pasa de BonVino a Laur y de la botella de 250 ml al bidón de 2 L.
  //       La sección "BonVino" se llama "Laur" y el ítem "Aceto balsámico Millán 2 L" (conserva id, nota y
  //       estado; el precio viejo se borra: era otro envase y otro comercio)
  out = out.map((s) => s.id !== "otros" ? s : {
    ...s,
    sections: s.sections.map((sec) => ({
      ...sec,
      name: sec.name === "BonVino" ? "Laur" : sec.name,
      items: sec.items.map((it) => it.name !== "Aceto balsámico Millán" ? it
        : { ...it, name: "Aceto balsámico Millán 2 L", price: 0, priceNote: "", priceD: 0, priceDV: "", priceLinks: null, priceOnline: false, priceV: "" }),
    })),
  });

  // v24 · Otros lugares/Laur: suma Aceite de oliva Laur 500 ml (antes del aceto) y los tres vinagres
  //       Lucaévivo (después), en stock. Crea la sección si falta (después de Tercero).
  out = out.map((s) => {
    if (s.id !== "otros") return s;
    const nuevo = (name, i) => ({ id: "mig-laur-" + i, name, note: "", spec: "", have: true });
    const iLaur = s.sections.findIndex((sec) => sec.name === "Laur");
    if (iLaur < 0) {
      const iTer = s.sections.findIndex((sec) => sec.name === "Tercero");
      const nueva = { id: "mig-otros-laur", name: "Laur", items: [LAUR_ACEITE, LAUR_ACETO, ...LAUR_VINAGRES].map(nuevo) };
      return { ...s, sections: [...s.sections.slice(0, iTer + 1), nueva, ...s.sections.slice(iTer + 1)] };
    }
    return {
      ...s,
      sections: s.sections.map((sec, i) => {
        if (i !== iLaur) return sec;
        const tiene = (n) => sec.items.some((it) => it.name === n);
        const antes = tiene(LAUR_ACEITE) ? [] : [nuevo(LAUR_ACEITE, 0)];
        const despues = LAUR_VINAGRES.filter((n) => !tiene(n)).map((n, j) => nuevo(n, j + 1));
        return { ...sec, items: [...antes, ...sec.items, ...despues] };
      }),
    };
  });

  // v25 · Verdulería: Limón, Palta y Tomate pasan de "Siempre en stock" a la sección nueva "A veces en stock",
  //       ÚLTIMA de Verdulería (pedido 01/12/2026). Se mudan enteros (estado, precios, nota); la sección solo
  //       se crea si hay alguno para mudar, y si ya existe quedan los que estén afuera adentro.
  out = out.map((s) => {
    if (s.id !== "verdu") return s;
    const esDeAVeces = (it) => A_VECES.includes(it.name);
    const iAv = s.sections.findIndex((sec) => sec.name === "A veces en stock");
    const sueltos = s.sections.filter((_, i) => i !== iAv).flatMap((sec) => sec.items.filter(esDeAVeces));
    if (!sueltos.length) return s;
    const resto = s.sections.filter((_, i) => i !== iAv).map((sec) => ({ ...sec, items: sec.items.filter((it) => !esDeAVeces(it)) }));
    const previa = iAv >= 0 ? s.sections[iAv] : { id: "mig-verdu-a-veces", name: "A veces en stock", items: [] };
    const items = [...previa.items, ...sueltos].sort((a, b) => A_VECES.indexOf(a.name) - A_VECES.indexOf(b.name));
    return { ...s, sections: [...resto, { ...previa, items }] };
  });

  // v26 · COTO/Carnicería: "Combo de temporada" y "Roast beef" se reemplazan por UN ítem, "Carne de
  //       temporada" (dyn "carne", pedido 05/12/2026): el corte ya no es fijo, lo recomienda la app por
  //       comida con el precio del día (src/carnes.js). Si alguno de los dos estaba por comprar, nace por
  //       comprar. Los precios viejos no se heredan (eran de cortes fijos). Queda después de Asado.
  out = out.map((s) => s.id !== "coto" ? s : {
    ...s,
    sections: s.sections.map((sec) => {
      if (sec.name !== "Carnicería") return sec;
      const esViejo = (it) => it.name === "Combo de temporada" || it.name === "Roast beef";
      const viejos = sec.items.filter(esViejo);
      const resto = sec.items.filter((it) => !esViejo(it));
      if (resto.some((it) => it.dyn === "carne")) return viejos.length ? { ...sec, items: resto } : sec; // ya migrado (v27 le cambia el nombre)
      const nuevo = { id: "mig-carne", name: "Carne de temporada", note: "", spec: "", have: !viejos.some((it) => !it.have), dyn: "carne" };
      const iAsado = resto.findIndex((it) => it.name === "Asado");
      const pos = iAsado >= 0 ? iAsado + 1 : Math.max(0, sec.items.findIndex(esViejo));
      return { ...sec, items: [...resto.slice(0, pos), nuevo, ...resto.slice(pos)] };
    }),
  });

  // El ítem de carnicería, con su nombre actual y en orden alfabético dentro de la sección
  const reubicarVaca = (items, cambios = {}) => {
    const vaca = items.find((it) => it.dyn === "carne");
    if (!vaca) return items;
    const resto = items.filter((it) => it !== vaca);
    const i = resto.findIndex((it) => String(it.name).localeCompare(CARNE_ITEM, "es") > 0);
    const nueva = { ...vaca, name: CARNE_ITEM, ...cambios };
    return i < 0 ? [...resto, nueva] : [...resto.slice(0, i), nueva, ...resto.slice(i)];
  };

  // v27 · COTO/Carnicería: "Carne de temporada" pasa a llamarse "Vaca" (conserva id y estado) y absorbe al
  //       ítem "Asado": el asado ahora es una de las comidas que se pueden elegir dentro del ítem (`sel`),
  //       con su combinación de cortes. El Asado sale SIN dejar nada elegido, aunque estuviera por
  //       comprar: al usuario no le gustó encontrarse el asado marcado por default.
  out = out.map((s) => s.id !== "coto" ? s : {
    ...s,
    sections: s.sections.map((sec) => {
      if (sec.name !== "Carnicería") return sec;
      const asado = sec.items.find((it) => it.name === "Asado");
      if (!asado && !sec.items.some((it) => it.name === "Carne de temporada")) return sec;
      return { ...sec, items: reubicarVaca(sec.items.filter((it) => it !== asado)) };
    }),
  });

  // v28 · COTO/Carnicería: "Cortes vacunos recomendados" (el nombre de un build intermedio) → "Vaca". Ese
  //       build marcaba el asado solo si el Asado estaba por comprar, así que acá `sel` se limpia UNA vez
  //       (después el nombre ya no coincide y lo que elija el usuario no se toca).
  out = out.map((s) => s.id !== "coto" ? s : {
    ...s,
    sections: s.sections.map((sec) => (
      sec.name === "Carnicería" && sec.items.some((it) => it.name === "Cortes vacunos recomendados")
        ? { ...sec, items: reubicarVaca(sec.items, { sel: [] }) }
        : sec
    )),
  });

  // v29 · COTO/Carnicería: el pick "Achura" suma las opciones Hígado y Mondongo, al final (son las dos
  //       menudencias que COTO vende y faltaban). Conserva picked y estado; solo agrega lo que falte.
  out = out.map((s) => s.id !== "coto" ? s : {
    ...s,
    sections: s.sections.map((sec) => sec.name !== "Carnicería" ? sec : {
      ...sec,
      items: sec.items.map((it) => {
        if (!esAchura(it)) return it;
        const faltan = ["Hígado", "Mondongo"].filter((o) => !(it.options || []).includes(o));
        return faltan.length ? { ...it, options: [...(it.options || []), ...faltan] } : it;
      }),
    }),
  });

  // v30 · Otros lugares: nace la sección "Asia Oriental" (supermercado del barrio chino) en el lugar de
  //       "Tienda Nova", con la salsa de pescado (sale de Dietética, era la He Shun Yuan de New Garden) →
  //       "Salsa de pescado Squid 300 ml" y la de soja (era la Lee Kum Kee de Tienda Nova) → "Salsa de soja
  //       Kikkoman 500 ml". Conservan id, estado y nota (salvo "La compramos en New Garden", que ya no
  //       vale); el precio viejo se borra: era otro producto. Tienda Nova se borra si queda vacía.
  {
    const SIN_PRECIO = { price: 0, priceNote: "", priceD: 0, priceDV: "", priceLinks: null, priceOnline: false, priceV: "" };
    const viejos = { "Salsa de pescado": ASIA_PESCADO, "Salsa de soja Lee Kum Kee premium": ASIA_SOJA };
    const hallados = {};
    out = out.map((s) => (s.id !== "diet" && s.id !== "otros") ? s : {
      ...s,
      sections: s.sections.map((sec) => ({
        ...sec,
        items: sec.items.filter((it) => {
          if (!viejos[it.name]) return true;
          if (!hallados[viejos[it.name]]) hallados[viejos[it.name]] = it;
          return false;
        }),
      })),
    });
    out = out.map((s) => {
      if (s.id !== "otros") return s;
      const iNova = s.sections.findIndex((sec) => sec.name === "Tienda Nova");
      let secs = s.sections.filter((sec, i) => !(i === iNova && sec.items.length === 0));
      let iAsia = secs.findIndex((sec) => sec.name === "Asia Oriental");
      if (iAsia < 0) {
        const iLaur = secs.findIndex((sec) => sec.name === "Laur");
        const donde = iNova >= 0 ? Math.min(iNova, secs.length) : iLaur >= 0 ? iLaur + 1 : secs.length;
        secs = [...secs.slice(0, donde), { id: "mig-otros-asia", name: "Asia Oriental", items: [] }, ...secs.slice(donde)];
        iAsia = donde;
      }
      const sec = secs[iAsia];
      const tiene = (n) => sec.items.some((it) => it.name === n);
      const nuevos = [ASIA_PESCADO, ASIA_SOJA].filter((n) => !tiene(n)).map((n) => {
        const v = hallados[n];
        if (!v) return { id: "mig-asia-" + (n === ASIA_PESCADO ? "pescado" : "soja"), name: n, note: "", spec: "", have: true };
        return { ...v, ...SIN_PRECIO, name: n, note: v.note === "La compramos en New Garden" ? "" : v.note };
      });
      if (!nuevos.length) return { ...s, sections: secs };
      const items = [...sec.items, ...nuevos].sort((a, b) => [ASIA_PESCADO, ASIA_SOJA].indexOf(a.name) - [ASIA_PESCADO, ASIA_SOJA].indexOf(b.name));
      return { ...s, sections: secs.map((x, i) => (i === iAsia ? { ...sec, items } : x)) };
    });
  }

  // v31 · Verdulería: las categorías pasan a pensarse por lugar en el plato y forma de cocinar (VERDU_CATS).
  //       "Solo ensalada" → "Crudos de ensalada", "Estructurales" → "Verduras de sartén" (+ Chaucha, de Apoyo,
  //       y Coliflor, de Contundentes), "Apoyo" → "Hojas de cocción", y "Contundentes" se parte en "Verduras de
  //       horno" (Calabaza, Nabo, Remolacha; nace en su lugar, con su estado) y "Almidones" (Batata, Choclo,
  //       Mandioca, Zapallo anco; conserva su id). Cada una conserva id, nota y estado de la que renombra; la
  //       última compra (`picked`) y los precios por opción siguen a cada opción. El precio del pick (la más
  //       barata) se borra: lo vuelve a traer precios.json con los nombres nuevos.
  {
    const RENOMBRA = { "Solo ensalada": "Crudos de ensalada", "Estructurales": "Verduras de sartén", "Apoyo": "Hojas de cocción", "Contundentes": "Almidones" };
    const SIN_PRECIO_PICK = { price: 0, priceNote: "", priceD: 0, priceDV: "", priceLinks: null, priceOnline: false, priceSrc: "", priceV: "" };
    out = out.map((s) => {
      if (s.id !== "verdu") return s;
      const viejos = s.sections.flatMap((sec) => sec.items).filter((it) => it.type === "pick" && RENOMBRA[it.name]);
      if (!viejos.length) return s;
      const picked = new Set(viejos.flatMap((it) => it.picked || []));
      const priceOp = Object.assign({}, ...viejos.map((it) => it.priceOp || {}));
      const canonicas = new Set(VERDU_CATS_V31.flatMap(([, ops]) => ops));
      const nueva = (nombre, base, extra = {}) => {
        const [, canon] = VERDU_CATS_V31.find(([n]) => n === nombre);
        // opciones que no son de ninguna categoría nueva (no debería haber) se quedan con su ítem
        const options = [...canon, ...((base && base.options) || []).filter((o) => !canonicas.has(o))];
        const op = Object.fromEntries(options.filter((o) => priceOp[o]).map((o) => [o, priceOp[o]]));
        return {
          ...(base || { id: "mig-verdu-horno", note: "", spec: "", have: true }), ...SIN_PRECIO_PICK, ...extra,
          name: nombre, type: "pick", options, picked: options.filter((o) => picked.has(o)), priceOp: Object.keys(op).length ? op : null,
        };
      };
      return {
        ...s,
        sections: s.sections.map((sec) => {
          if (!sec.items.some((it) => it.type === "pick" && RENOMBRA[it.name])) return sec;
          return {
            ...sec,
            items: sec.items.flatMap((it) => {
              if (it.type !== "pick" || !RENOMBRA[it.name]) return [it];
              if (it.name !== "Contundentes") return [nueva(RENOMBRA[it.name], it)];
              const yaHorno = s.sections.some((x) => x.items.some((y) => y.name === "Verduras de horno"));
              return [...(yaHorno ? [] : [nueva("Verduras de horno", null, { have: it.have })]), nueva("Almidones", it)];
            }),
          };
        }),
      };
    });
  }

  // v32 · Verdulería: "Aromáticos de cocción" → "Aromáticos" (conserva id, nota y estado) y suma el Apio, primero;
  //       el Apio sale de "Crudos de ensalada" con su última compra y su precio. "Verduras de sartén" suma Pak choi
  //       y Repollitos de Bruselas en orden alfabético. Conserva picked y estado; solo agrega lo que falte.
  out = out.map((s) => {
    if (s.id !== "verdu") return s;
    const items = s.sections.flatMap((sec) => sec.items);
    const crudos = items.find((it) => it.type === "pick" && it.name === "Crudos de ensalada");
    const apioComprado = !!(crudos && (crudos.picked || []).includes("Apio"));
    const apioPrecio = crudos && crudos.priceOp && crudos.priceOp["Apio"];
    const sinApio = (o) => { if (!o) return o; const { Apio, ...resto } = o; return Object.keys(resto).length ? resto : null; };
    return {
      ...s,
      sections: s.sections.map((sec) => ({
        ...sec,
        items: sec.items.map((it) => {
          if (it.type !== "pick") return it;
          if (it.name === "Crudos de ensalada" && (it.options || []).includes("Apio")) {
            return { ...it, options: it.options.filter((o) => o !== "Apio"), picked: (it.picked || []).filter((o) => o !== "Apio"), priceOp: sinApio(it.priceOp) };
          }
          if (it.name === "Aromáticos de cocción" || (it.name === "Aromáticos" && !(it.options || []).includes("Apio"))) {
            return {
              ...it, name: "Aromáticos", options: ["Apio", ...(it.options || []).filter((o) => o !== "Apio")],
              picked: apioComprado && !(it.picked || []).includes("Apio") ? ["Apio", ...(it.picked || [])] : (it.picked || []),
              priceOp: apioPrecio ? { Apio: apioPrecio, ...(it.priceOp || {}) } : (it.priceOp || null),
            };
          }
          if (it.name === "Verduras de sartén" && SARTEN_NUEVAS.some((o) => !(it.options || []).includes(o))) {
            return { ...it, options: sumarEnOrden(it.options || [], SARTEN_NUEVAS) };
          }
          return it;
        }),
      })),
    };
  });

  // v33 · Verdulería/"Crudos de ensalada" suma Achicoria, Escarola y Radicchio en orden alfabético (conserva picked y estado)
  out = out.map((s) => s.id !== "verdu" ? s : {
    ...s,
    sections: s.sections.map((sec) => ({
      ...sec,
      items: sec.items.map((it) => {
        if (it.type !== "pick" || it.name !== "Crudos de ensalada" || CRUDOS_NUEVAS.every((o) => (it.options || []).includes(o))) return it;
        return { ...it, options: sumarEnOrden(it.options || [], CRUDOS_NUEVAS) };
      }),
    })),
  });

  // v5 · asegurar campos de precio y aplicar la foto embebida como base
  out = out.map((s) => ({
    ...s,
    sections: s.sections.map((sec) => ({
      ...sec,
      items: sec.items.map((it) => ({ ...it, price: it.price || 0, priceNote: it.priceNote || "", priceV: it.priceV || "" })),
    })),
  }));
  out = applyPrices(out, PRICES, PRICE_SNAPSHOT_V);

  return out;
}

/* ---------- Componentes chicos ---------- */

function SeasonBadge({ name, month }) {
  const s = seasonOf(name, month);
  if (!s || s === "out") return null;
  const styles = {
    peak: { background: "#FFE8C7", color: "#8A4B00", label: "🔥 plena temporada" },
    in: { background: "#E2F0DA", color: "#2F5E14", label: "en temporada" },
  }[s];
  return (
    <span className="rounded-full font-medium" style={{ background: styles.background, color: styles.color, fontSize: 10, padding: "2px 8px", whiteSpace: "nowrap" }}>
      {styles.label}
    </span>
  );
}

function CircleBuy({ color, onClick }) {
  // Blanco de toque grande (40 px) con el círculo visual adentro
  return (
    <button
      onClick={onClick}
      aria-label="Marcar como comprado"
      className="flex-shrink-0 flex items-center justify-center presionable"
      style={{ width: 40, height: 40, margin: "-6px 0 -6px -7px" }}
      onMouseEnter={(e) => { e.currentTarget.firstChild.style.background = color + "22"; }}
      onMouseLeave={(e) => { e.currentTarget.firstChild.style.background = "transparent"; }}
    >
      <span className="rounded-full border-2 transition-colors" style={{ display: "block", width: 28, height: 28, borderColor: color, background: "transparent" }} />
    </button>
  );
}

function SpecEditor({ value, color, onSave }) {
  const [txt, setTxt] = useState(value || "");
  return (
    <div className="flex gap-2 mt-1 items-center">
      <input
        value={txt}
        onChange={(e) => setTxt(e.target.value)}
        placeholder="¿Qué buscar esta vez?"
        className="flex-1 rounded-lg border px-3 py-2"
        style={{ borderColor: "#D8D2C4", background: "#FFFFFF", color: "#2B2620", outline: "none", fontSize: 16, minHeight: 40 }}
      />
      <button onClick={() => onSave(txt)} className="text-sm font-semibold rounded-lg px-3 py-2 presionable" style={{ color: "#FFFFFF", background: color }}>
        OK
      </button>
    </div>
  );
}

/* Editor inline del precio pagado (askPrice): aparece al marcar comprado */
function PriceEditor({ color, prev, onSave, onSkip }) {
  const [txt, setTxt] = useState("");
  const val = parseFloat(txt);
  const ok = val > 0;
  return (
    <div className="mt-1">
      <div className="flex gap-2 items-center">
        <span className="text-sm font-semibold" style={{ color: "#8A8170" }}>$</span>
        <input
          type="number" min="0" step="any" inputMode="decimal" autoFocus
          value={txt}
          onChange={(e) => setTxt(e.target.value)}
          placeholder="¿Cuánto pagaste?"
          className="flex-1 rounded-lg border px-3 py-2"
          style={{ borderColor: "#D8D2C4", background: "#FFFFFF", color: "#2B2620", outline: "none", fontSize: 16, minHeight: 40 }}
        />
        <button onClick={() => ok && onSave(val)} disabled={!ok} className="text-sm font-semibold rounded-lg px-3 py-2 presionable"
          style={{ color: "#FFFFFF", background: ok ? color : "#E5E1D6" }}>
          OK
        </button>
        <button onClick={onSkip} className="text-xs flex-shrink-0 presionable" style={{ color: "#8A8170", padding: "8px 6px" }}>sin precio</button>
      </div>
      {prev && prev.p > 0 ? (
        <div className="text-xs mt-1" style={{ color: "#8A8170" }}>
          Última vez {fmt(prev.p)} ({prev.t.slice(0, 5)}){ok ? ` · esta vez ${difTxt(val, prev.p)}` : ""}
        </div>
      ) : null}
    </div>
  );
}

/* Ítem pendiente normal (con nota / spec / precio al comprar) */
function PendingRow({ it, color, month, onBuy, onSpec, priceDate, descuentos = [], dtoLocal = false }) {
  const [editingSpec, setEditingSpec] = useState(!!it.askSpec && !it.spec);
  const [askingPrice, setAskingPrice] = useState(false);
  const [dtoIdx, setDtoIdx] = useState(0); // dto de mostrador (10/15/20/25), solo para comparar
  const dtoLoc = DTOS_LOCAL[dtoIdx];
  // Si hoy rige un dto adicional del comercio, el precio efectivo lo incluye también
  const dtoHoy = descuentos.filter(esHoyDto).reduce((a, d) => Math.max(a, d.pct), 0);
  const efLocal = dtoLoc ? Math.round(it.price * (1 - dtoLoc / 100) * (1 - dtoHoy / 100)) : 0;
  const note = it.dyn ? dynNote(it.dyn, month, it) : it.note;
  const hist = it.priceHist || [];
  const alt = useAlt(it); // la que sigue en precio (tocar la nota)
  const v = alt.v;
  return (
    <div className="flex items-start gap-3 py-2">
      <CircleBuy color={color} onClick={it.askPrice ? () => setAskingPrice((p) => !p) : () => onBuy()} />
      <div className="flex-1">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-medium" style={{ color: "#2B2620" }}>{it.name || "(sin nombre)"}</span>
          <NovaTag name={it.name} />
          <SeasonBadge name={it.name} month={month} />
        </div>
        {note ? <div className="text-xs mt-1" style={{ color: "#8A8170" }}>{note}</div> : null}
        {v.price > 0 && v.priceNote && !(it.askPrice && hist.length > 0) ? (
          <NotaPrecio it={it} alt={alt} className="text-xs mt-1 font-medium" style={{ color: "#4E6B35" }} prefijo="→ " />
        ) : null}
        {linksDeItem(v) ? <div className="mt-1"><LinkChips links={linksDeItem(v)} /></div> : null}
        <MCLine mc={it.priceMC} />
        {it.askPrice && hist.length > 0 ? (
          <div className="text-xs mt-1 italic" style={{ color: "#A39B89" }}>
            Pagado antes: {hist.slice(-3).reverse().map((h) => `${fmt(h.p)} (${h.t.slice(0, 5)})`).join(" · ")}
          </div>
        ) : null}
        {askingPrice ? (
          <PriceEditor color={color} prev={hist[hist.length - 1]}
            onSave={(v) => onBuy(compraConPrecio(it, v, priceDate))}
            onSkip={() => onBuy()} />
        ) : null}
        {it.askSpec ? (
          editingSpec ? (
            <SpecEditor value={it.spec} color={color} onSave={(v) => { onSpec(v); setEditingSpec(false); }} />
          ) : (
            <div className="flex items-center gap-2 mt-1">
              {it.spec ? <span className="text-sm italic" style={{ color }}>{it.spec}</span> : null}
              <button onClick={() => setEditingSpec(true)} className="text-xs" style={{ color: "#A39B89" }}>
                {it.spec ? "editar" : "+ qué buscar"}
              </button>
            </div>
          )
        ) : null}
      </div>
      {it.price > 0 ? (
        <span className="flex-shrink-0" style={{ marginTop: 3, display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 2 }}>
          <span className="text-sm font-semibold" style={{ color: alt.on ? "#8A8170" : "#2B2620" }}>{fmt(v.price)}</span>
          <DeltaBadge it={v} />
          {v.priceOnline ? <OnlineChip /> : null}
          <ViejoChip it={v} />
          <SucChip suc={v.priceSuc} />
          {descuentos.map((d, i) => (
            <span key={i} className="text-xs" style={{ whiteSpace: "nowrap", color: esHoyDto(d) ? "#2F5E14" : "#A39B89", fontWeight: esHoyDto(d) ? 600 : 400 }}>
              {abrevDto(d)} {fmt(conDto(v.price, d.pct))}
            </span>
          ))}
          {dtoLocal ? (
            <>
              <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <button
                  onClick={() => setDtoIdx((p) => (p + 1) % DTOS_LOCAL.length)}
                  className="text-xs font-semibold rounded-full presionable"
                  style={{ border: dtoLoc ? `1px solid ${color}` : "1px dashed #C9C2B2", padding: "6px 12px", minHeight: 32, color: dtoLoc ? color : "#8A8170" }}
                >
                  {dtoLoc ? `-${dtoLoc}%` : "dto"}
                </button>
                {dtoLoc ? (
                  <span className="text-sm font-semibold" style={{ color: "#2F5E14", whiteSpace: "nowrap" }}>{fmt(efLocal)}</span>
                ) : null}
              </span>
              {dtoLoc && dtoHoy > 0 ? (
                <span className="text-xs" style={{ color: "#2F5E14", whiteSpace: "nowrap" }}>incluye -{dtoHoy}% de hoy</span>
              ) : null}
            </>
          ) : null}
        </span>
      ) : null}
    </div>
  );
}

/* Ítem pendiente de tipo "elegir de la categoría" */
const DTOS_LOCAL = [0, 10, 15, 20, 25]; // los dtos de mostrador son siempre estos

function PickPending({ it, color, month, onConfirm, dtoHoyDe = () => 0, dtoLocal = false }) {
  const [sel, setSel] = useState([]);
  const [showAll, setShowAll] = useState(false);
  const [dtoIdx, setDtoIdx] = useState({}); // opción → índice en DTOS_LOCAL (solo para comparar, no se guarda)
  const dtoHoyOp = (n) => dtoHoyDe(opSrc(it.priceOp && it.priceOp[n]) || it.priceSrc);
  const order = { peak: 0, in: 1, none: 2, out: 3 };
  const opts = [...it.options].sort((a, b) => {
    const sa = seasonOf(a, month) || "none";
    const sb = seasonOf(b, month) || "none";
    if (order[sa] !== order[sb]) return order[sa] - order[sb];
    return a.localeCompare(b);
  });
  // Más de 10 opciones: compacto por default (las primeras 8, que por el orden son las de
  // temporada) y la lista completa se despliega a pedido. Lo que ya elegiste queda a la vista.
  const compacto = opts.length > 10;
  const shown = showAll || !compacto ? opts : opts.filter((n, i) => i < 8 || sel.includes(n));
  const toggle = (name) => setSel((p) => (p.includes(name) ? p.filter((x) => x !== name) : [...p, name]));
  const verTodas = compacto ? (
    <button onClick={() => setShowAll((v) => !v)} className="text-xs font-semibold rounded-full presionable"
      style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "6px 12px", minHeight: 32, marginTop: 6,
        color: showAll ? "#2B2620" : "#8A8170", background: showAll ? "#F1EDE3" : "#FAF7F0", border: `1px ${showAll ? "solid" : "dashed"} #C9C2B2` }}>
      {showAll ? "ver menos ▴" : `ver las ${opts.length} ▾`}
    </button>
  ) : null;
  // Con precios por opción (quesos de El Puente): filas comparables con dto de mostrador
  // (el precio efectivo incluye además el dto del día si hoy rige)
  const conPrecios = !!(it.priceOp && Object.values(it.priceOp).some((v) => opPrecio(v) > 0));
  const efectivoDe = (n) => Math.round(opPrecio(it.priceOp[n]) * (1 - DTOS_LOCAL[dtoIdx[n] || 0] / 100) * (1 - dtoHoyOp(n) / 100));
  const conPrecio = conPrecios ? shown.filter((n) => opPrecio(it.priceOp[n]) > 0) : [];
  const efectivos = conPrecio.map(efectivoDe);
  const minimo = efectivos.length ? Math.min(...efectivos) : null;
  // Aviso del dto de hoy: uno solo si todas las opciones lo comparten, genérico si difiere por comercio
  const pctsHoy = [...new Set(conPrecio.map(dtoHoyOp))];
  const avisoHoy = pctsHoy.length === 1 && pctsHoy[0] > 0 ? ` Precios con el -${pctsHoy[0]}% de hoy incluido.`
    : pctsHoy.some((x) => x > 0) ? " Precios con el dto de hoy de cada comercio incluido." : "";
  return (
    <div className="py-2">
      <div className="flex items-center gap-2 flex-wrap">
        <span className="font-medium" style={{ color: "#2B2620" }}>{it.name}</span>
        <NovaTag name={it.name} />
        <span className="text-xs rounded-full" style={{ background: color + "18", color, padding: "2px 8px" }}>elegí al menos 1</span>
        {it.price > 0 ? (
          <span style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 6 }}>
            <DeltaBadge it={it} />
            {it.priceOnline ? <OnlineChip /> : null}
            <ViejoChip it={it} />
            <span className="text-sm font-semibold" style={{ color: "#2B2620" }}>{fmt(it.price)}</span>
          </span>
        ) : null}
      </div>
      {it.note ? <div className="text-xs mt-1" style={{ color: "#8A8170" }}>{it.note}</div> : null}
      {it.price > 0 && it.priceNote ? (
        <div className="text-xs mt-1 font-medium" style={{ color: "#4E6B35" }}>→ {it.priceNote}</div>
      ) : null}
      {it.picked && it.picked.length > 0 ? (
        <div className="text-xs mt-1 italic" style={{ color: "#A39B89" }}>Última vez: {it.picked.join(", ")}</div>
      ) : null}
      {conPrecios ? (
        <div className="mt-2" style={{ borderTop: "1px dashed #EDE8DC" }}>
          <div className="text-xs mt-1" style={{ color: "#A39B89" }}>
            {dtoLocal ? 'Si alguno tiene promo en el local, tocá "dto" (10/15/20/25%) para comparar.' : "Referencia del más barato entre DIA y COTO para cada una; \"Central\" es el mayorista del Mercado Central (solo para comparar)."}
            {avisoHoy ? <span style={{ color: "#2F5E14", fontWeight: 600 }}>{avisoHoy}</span> : null}
          </div>
          {shown.map((name) => {
            const s = seasonOf(name, month);
            const selected = sel.includes(name);
            const base = it.priceOp && opPrecio(it.priceOp[name]) > 0 ? opPrecio(it.priceOp[name]) : null;
            const src = base ? opSrc(it.priceOp[name]) : "";
            const unidad = base ? opUnidad(it.priceOp[name]) : "";
            const dto = DTOS_LOCAL[dtoIdx[name] || 0];
            const efectivo = base ? efectivoDe(name) : null;
            const mc = it.priceOp && it.priceOp[name] && typeof it.priceOp[name] === "object" ? it.priceOp[name].mc : null;
            return (
              <div key={name} onClick={() => toggle(name)} className="flex items-center gap-2 py-2 fila-toque"
                style={{ borderLeft: `3px solid ${selected ? color : "transparent"}` }}>
                <span className="rounded flex-shrink-0 flex items-center justify-center text-xs font-bold"
                  style={{ width: 24, height: 24, border: `2px solid ${selected ? color : "#D8D2C4"}`, background: selected ? color : "#FFFFFF", color: "#FFFFFF" }}>
                  {selected ? "✓" : ""}
                </span>
                <span className="flex-1 text-sm" style={{ color: s === "out" ? "#B3AB9A" : "#2B2620", fontWeight: selected ? 600 : 400 }}>
                  {s === "peak" ? "🔥 " : ""}{name}
                  {NOVA_OPCION[name] ? <> <NovaTag name={name} opcion /></> : null}
                  {src ? <span className="text-xs" style={{ color: "#A39B89" }}> · {ETIQUETA_SRC[src] || src}</span> : null}
                  {opOnline(it.priceOp && it.priceOp[name]) ? <span className="text-xs font-semibold" style={{ color: "#1F4E79" }}> · solo online</span> : null}
                </span>
                {base ? <LinkChips links={linksDe(it.priceOp[name])} corto /> : null}
                {base || (mc && mc.p > 0) ? (
                  <>
                    {base && dtoLocal ? <button
                      onClick={(e) => { e.stopPropagation(); setDtoIdx((p) => ({ ...p, [name]: ((p[name] || 0) + 1) % DTOS_LOCAL.length })); }}
                      className="text-xs font-semibold rounded-full presionable flex-shrink-0"
                      style={{ border: dto ? `1px solid ${color}` : "1px dashed #C9C2B2", padding: "6px 12px", minHeight: 32, color: dto ? color : "#8A8170" }}
                    >
                      {dto ? `-${dto}%` : "dto"}
                    </button> : null}
                    <span className="flex-shrink-0" style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
                      {base ? (
                        <span className="text-sm" style={{ fontWeight: efectivo === minimo ? 700 : 400, color: efectivo === minimo ? "#2F5E14" : "#2B2620" }}>
                          {fmt(efectivo)}{unidad ? <span className="text-xs" style={{ fontWeight: 400, color: "#8A8170" }}>/{unidad}</span> : null}
                        </span>
                      ) : null}
                      {mc && mc.p > 0 ? (
                        <span className="text-xs" style={{ color: "#8A8170", whiteSpace: "nowrap" }}>Central {fmt(mc.p)}/kg</span>
                      ) : null}
                    </span>
                  </>
                ) : null}
              </div>
            );
          })}
          {verTodas}
        </div>
      ) : (
        <div className="flex flex-wrap gap-2 mt-2">
          {shown.map((name) => {
            const s = seasonOf(name, month);
            const selected = sel.includes(name);
            return (
              <button
                key={name}
                onClick={() => toggle(name)}
                className="rounded-full border text-sm transition-colors presionable"
                style={{
                  padding: "9px 14px",
                  borderColor: selected ? color : s === "peak" ? "#E0A23C" : "#D8D2C4",
                  background: selected ? color : s === "peak" ? "#FFF4E0" : "#FFFFFF",
                  color: selected ? "#FFFFFF" : s === "out" ? "#B3AB9A" : "#2B2620",
                }}
              >
                {s === "peak" && !selected ? "🔥 " : ""}{name}
                {NOVA_OPCION[name] ? <> <NovaTag name={name} opcion heredar /></> : null}
              </button>
            );
          })}
          {verTodas}
        </div>
      )}
      <button
        onClick={() => sel.length > 0 && onConfirm(sel)}
        disabled={sel.length === 0}
        className="mt-2 rounded-lg font-semibold text-sm presionable"
        style={{ padding: "9px 18px", background: sel.length ? color : "#E5E1D6", color: sel.length ? "#FFFFFF" : "#A39B89" }}
      >
        Comprado {sel.length > 0 ? `(${sel.length})` : ""}
      </button>
    </div>
  );
}

/* Resumen de variaciones recientes: pendientes que bajaron (¡es el momento!),
   en stock que bajaron (chance de adelantar la compra) y pendientes que subieron
   (aviso de sobreprecio). Silencio total si no hay movimientos. */
function OportunidadesCard({ stores, patchItem }) {
  // Compacta (pedido 08/09/2026: las listas crecían y había que scrollear hasta la compra):
  // a la vista solo lo pendiente (hasta MAX filas por lista, el resto detrás de "ver las N");
  // lo que ya tenés y bajó queda plegado en una píldora con la cuenta.
  const MAX = 3;
  const [verStock, setVerStock] = useState(false);
  const [todoPend, setTodoPend] = useState(false);
  const [todoSub, setTodoSub] = useState(false);
  const filas = [];
  stores.forEach((s) => s.sections.forEach((sec) => sec.items.forEach((it) => {
    if (varReciente(it)) filas.push({ store: s, sec, it });
  })));
  const bajaronPend = filas.filter((f) => f.it.priceD < 0 && !f.it.have);
  const bajaronStock = filas.filter((f) => f.it.priceD < 0 && f.it.have);
  const subieronPend = filas.filter((f) => f.it.priceD > 0 && !f.it.have);
  if (!bajaronPend.length && !bajaronStock.length && !subieronPend.length) return null;
  const Fila = ({ f, accion }) => (
    <div className="flex items-center gap-2 py-1" style={{ borderTop: "1px dashed #EDE8DC" }}>
      <span className="flex-1 text-sm" style={{ color: "#2B2620" }}>
        <span className="font-medium">{f.it.name}</span>
        <span className="text-xs" style={{ color: "#8A8170" }}> · {f.store.emoji} {f.store.name}</span>
      </span>
      <DeltaBadge it={f.it} />
      {f.it.priceOnline ? <OnlineChip /> : null}
      <ViejoChip it={f.it} />
      <span className="text-sm font-semibold" style={{ color: "#2B2620" }}>{fmt(f.it.price)}</span>
      {accion || null}
    </div>
  );
  const Pill = ({ onClick, abierto, children }) => (
    <button onClick={onClick} className="text-xs font-semibold rounded-full presionable"
      style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "6px 12px", minHeight: 32, marginTop: 6,
        color: abierto ? "#2B2620" : "#8A8170", background: abierto ? "#F1EDE3" : "#FAF7F0", border: `1px ${abierto ? "solid" : "dashed"} #C9C2B2` }}>
      {children} {abierto ? "▴" : "▾"}
    </button>
  );
  const Lista = ({ filas: fs, todo, setTodo, accion }) => (
    <>
      {(todo ? fs : fs.slice(0, MAX)).map((f) => <Fila key={f.it.id} f={f} accion={accion ? accion(f) : null} />)}
      {fs.length > MAX ? <Pill onClick={() => setTodo((v) => !v)} abierto={todo}>{todo ? "ver menos" : `ver las ${fs.length}`}</Pill> : null}
    </>
  );
  const Cuenta = ({ children }) => <span className="text-xs" style={{ fontWeight: 400, color: "#8A8170" }}>{children}</span>;
  return (
    <>
      {bajaronPend.length > 0 || bajaronStock.length > 0 ? (
        <section className="rounded-xl px-4 py-3" style={{ background: "#FFFFFF", border: "1px solid #E8E2D6", borderLeft: "6px solid #4E8C3A" }}>
          <div className="text-sm font-semibold" style={{ color: "#2F5E14" }}>
            ▼ Bajaron de precio
            <Cuenta>{bajaronPend.length > 0 ? ` · ${bajaronPend.length} que necesitás` : ""}{bajaronStock.length > 0 ? ` · ${bajaronStock.length} que ya tenés` : ""}</Cuenta>
          </div>
          {bajaronPend.length > 0 ? (
            <>
              <div className="text-xs mt-1 font-semibold" style={{ color: "#2F5E14" }}>¡Es el momento! Los necesitás y están más baratos:</div>
              <Lista filas={bajaronPend} todo={todoPend} setTodo={setTodoPend} />
            </>
          ) : null}
          {bajaronStock.length > 0 ? (
            <div>
              <Pill onClick={() => setVerStock((v) => !v)} abierto={verStock}>Ya los tenés y bajaron · {bajaronStock.length}</Pill>
              {verStock ? (
                <>
                  <div className="text-xs mt-2" style={{ color: "#8A8170" }}>Por si querés aprovechar:</div>
                  {bajaronStock.map((f) => (
                    <Fila key={f.it.id} f={f} accion={
                      <button
                        onClick={() => patchItem(f.store.id, f.sec.id, f.it.id, { have: false })}
                        className="text-xs font-semibold rounded-full presionable flex-shrink-0"
                        style={{ color: "#2F5E14", border: "1px solid #A9D296", padding: "8px 12px", minHeight: 36 }}
                      >
                        + a Comprar
                      </button>
                    } />
                  ))}
                </>
              ) : null}
            </div>
          ) : null}
        </section>
      ) : null}
      {subieronPend.length > 0 ? (
        <section className="rounded-xl px-4 py-3" style={{ background: "#FFF9F0", border: "1px solid #F0DCC0", borderLeft: "6px solid #C77B2B" }}>
          <div className="text-sm font-semibold" style={{ color: "#9B5A1C" }}>⚠ Con sobreprecio <Cuenta>· {subieronPend.length}</Cuenta></div>
          <div className="text-xs mt-1" style={{ color: "#8A8170" }}>Los necesitás pero subieron hace poco — si pueden esperar, mejor:</div>
          <Lista filas={subieronPend} todo={todoSub} setTodo={setTodoSub} />
        </section>
      ) : null}
    </>
  );
}

/* ---------- Carnicería: qué corte conviene hoy para cada comida (criterios en src/carnes.js) ---------- */
const redondear10 = (v) => Math.round(v / 10) * 10;
const notaTxt = (v) => v.toFixed(1).replace(".", ",");
const porcionDe = (comida) => (comida.id === "empanadas" ? "la docena" : `la porción de ${comida.g} g`);

const Pildora = ({ onClick, abierto, children }) => (
  <button onClick={onClick} className="text-xs font-semibold rounded-full presionable"
    style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "6px 12px", minHeight: 32, marginTop: 6,
      color: abierto ? "#2B2620" : "#8A8170", background: abierto ? "#F1EDE3" : "#FAF7F0", border: `1px ${abierto ? "solid" : "dashed"} #C9C2B2` }}>
    {children} {abierto ? "▴" : "▾"}
  </button>
);

/* Corte rebajado: lo que se paga hoy contra su precio normal */
const RebajaChip = ({ f }) => (
  <span className="text-xs font-semibold rounded-full" style={{ background: "#E4F2DC", color: "#2F5E14", padding: "2px 7px", whiteSpace: "nowrap" }}>
    rebajada -{Math.round(f.rebaja * 100)}% · normal {fmt(f.pn)}
  </span>
);

/* Aviso de stock en las sucursales de COTO configuradas en el robot (`suc` = posiciones de la lista
   donde figura): "suc. 2", "suc. 1·2" o "suc. —" si no está en ninguna. Es solo un aviso para que
   el usuario accione: la recomendación NO cambia por el stock. Sin sucursales configuradas, nada. */
const SucChip = ({ suc }) => (!Array.isArray(suc) ? null : (
  <span className="text-xs font-semibold rounded-full" title={suc.length ? "Sucursales de tu lista donde figura" : "No figura en ninguna de tus sucursales"}
    style={{ padding: "2px 7px", whiteSpace: "nowrap", background: suc.length ? "#F1EDE3" : "#FBE9DD", color: suc.length ? "#6E6757" : "#9B3A1C" }}>
    {txtSuc(suc)}
  </span>
));
const conSuc = (f, nombre) => (f.suc ? `${nombre} (${txtSuc(f.suc)})` : nombre);
const esAchura = (it) => it.type === "pick" && it.name === "Achura";

/* Detalle de UN corte recomendado: precio por kilo, rebaja, link y cómo queda */
const CarneCorteDetalle = ({ f, extra, titulo = "" }) => (
  <div className="mt-1">
    <div className="flex items-center gap-2 flex-wrap">
      <span className="text-xs" style={{ color: "#2B2620" }}>
        {titulo ? <b>{titulo}: {f.corte.toLowerCase()} · </b> : null}{fmt(f.p)}/kg · {extra}
      </span>
      {f.rebaja > 0 ? <RebajaChip f={f} /> : null}
      {f.online ? <OnlineChip /> : null}
      <SucChip suc={f.suc} />
      {f.url ? <LinkChips links={[{ url: f.url, n: f.corte.toLowerCase() }]} corto /> : null}
    </div>
    <div className="text-xs mt-1" style={{ color: "#8A8170" }}>{f.txt}</div>
  </div>
);

/* Una comida, en una fila que se toca para desplegar: plegada muestra la mejor compra de hoy y lo
   que cuesta la porción; desplegada, el precio por kilo, cómo queda, el corte «para subir» y, a
   pedido, el ranking completo. Las comidas de varios cortes (asado: con hueso + estilo vacío)
   muestran un corte por parte, con sus alternativas. `elegida` = el usuario la marcó para comprar. */
function CarneComida({ r, elegida = false }) {
  const [abierta, setAbierta] = useState(false);
  const [ver, setVer] = useState(false);
  const m = r.mejor;
  const partes = r.partes;
  const cortes = partes ? partes.map((pt) => pt.mejor) : [m];
  const rebaja = Math.max(...cortes.map((f) => f.rebaja));
  const titulo = partes ? cortes.map((f, i) => conSuc(f, i === 0 ? f.corte : f.corte.toLowerCase())).join(" + ") : conSuc(m, m.corte);
  return (
    <div style={{ borderTop: "1px dashed #EDE8DC" }}>
      <button onClick={() => setAbierta((v) => !v)} aria-expanded={abierta} className="w-full flex items-center gap-2 text-left presionable" style={{ minHeight: 44, padding: "6px 0" }}>
        <span className="flex-1">
          <span className="text-sm font-semibold" style={{ display: "block", color: "#2B2620" }}>{elegida ? "🛒 " : ""}{r.comida.t}</span>
          <span className="text-xs" style={{ display: "block", color: "#6E6757" }}>
            {titulo}{rebaja > 0 ? <span style={{ color: "#2F5E14", fontWeight: 600 }}> · rebajada -{Math.round(rebaja * 100)}%</span> : null}
          </span>
        </span>
        <span className="text-sm font-semibold" style={{ color: "#2B2620", whiteSpace: "nowrap" }}>{fmt(redondear10(r.costo))}</span>
        <span className="text-xs" style={{ color: "#C9C2B2" }}>{abierta ? "▴" : "▾"}</span>
      </button>
      {abierta ? (
        <div className="pb-2">
          {AVISOS[r.comida.id] ? <div className="text-xs font-medium" style={{ color: "#9B3A1C" }}>⚠ {AVISOS[r.comida.id]}</div> : null}
          {partes ? (
            <>
              <div className="text-xs" style={{ color: "#8A8170" }}>Un corte de cada tipo, mitad y mitad ({porcionDe(r.comida)}):</div>
              {partes.map((pt) => (
                <div key={pt.t}>
                  <CarneCorteDetalle f={pt.mejor} titulo={pt.t} extra={`${fmt(redondear10(pt.mejor.costo / partes.length))} los ${Math.round(r.comida.g / partes.length)} g`} />
                  {pt.filas.length > 1 ? (
                    <div className="text-xs mt-1" style={{ color: "#6E6757" }}>
                      O si no: {pt.filas.slice(1).map((f) => `${f.corte.toLowerCase()} ${fmt(f.p)}/kg (${fmt(redondear10(f.costo / partes.length))}, nota ${notaTxt(f.nota)})`).join(" · ")}
                      {" "}— nota de {pt.mejor.corte.toLowerCase()}: {notaTxt(pt.mejor.nota)}
                    </div>
                  ) : null}
                </div>
              ))}
            </>
          ) : (
            <>
              <CarneCorteDetalle f={m} extra={porcionDe(r.comida)} />
              {r.sinRebaja ? (
                <div className="text-xs mt-1 font-medium" style={{ color: "#2F5E14" }}>Gana por la rebaja: a precio normal conviene {r.sinRebaja.corte.toLowerCase()}.</div>
              ) : null}
              {r.subir ? (
                <div className="text-xs mt-1" style={{ color: "#6E6757" }}>
                  Para subir: <b>{r.subir.corte.toLowerCase()}</b>, {fmt(redondear10(r.subir.costo) - redondear10(m.costo))} más (nota {notaTxt(r.subir.nota)} contra {notaTxt(m.nota)})
                  {r.subir.rebaja > 0 ? ` · rebajada -${Math.round(r.subir.rebaja * 100)}%` : ""}
                </div>
              ) : null}
            </>
          )}
          <Pildora onClick={() => setVer((v) => !v)} abierto={ver}>{ver ? "ver menos" : `ver los ${r.filas.length} cortes`}</Pildora>
          {ver ? (
            <div className="mt-1">
              {r.filas.map((f) => (
                <div key={f.corte} className="text-xs py-1" style={{ borderTop: "1px solid #F6F2EA", color: !f.evitar && f.nota >= 6.999 ? "#2B2620" : "#A39B89" }}>
                  <div className="flex items-center gap-2">
                    <span className="flex-1">
                      {f.corte}{f.rebaja > 0 ? <span style={{ color: "#2F5E14", fontWeight: 600 }}> · -{Math.round(f.rebaja * 100)}%</span> : null}
                      {f.suc ? <span style={{ color: f.suc.length ? "#8A8170" : "#9B3A1C" }}> · {txtSuc(f.suc)}</span> : null}
                    </span>
                    <span style={{ whiteSpace: "nowrap" }}>nota {notaTxt(f.nota)}</span>
                    <span style={{ whiteSpace: "nowrap", minWidth: 74, textAlign: "right" }}>{fmt(f.p)}/kg</span>
                    <span className="font-semibold" style={{ whiteSpace: "nowrap", minWidth: 62, textAlign: "right" }}>{fmt(redondear10(f.costo))}</span>
                  </div>
                  {f.evitar ? <div style={{ color: "#9B5A1C" }}>No la recomiendo: {f.evitar.charAt(0).toLowerCase() + f.evitar.slice(1)}.</div> : null}
                </div>
              ))}
              <div className="text-xs mt-1" style={{ color: "#A39B89" }}>De mejor a peor compra (nota por peso gastado). En gris, los de nota menor a 7 y los que no recomiendo. A la derecha, lo que cuesta {porcionDe(r.comida)}.</div>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/* Fila de una rebaja: el corte, cuánto bajó y para qué conviene (ya, o para el freezer si la comida
   es de la otra estación). `soloFreezer`: muestra solo lo del freezer (bajo la recomendación). */
const enLista = (comidas) => comidas.map((c) => c.toLowerCase()).join(", ");
const CarneRebajaFila = ({ x, soloFreezer = false }) => (
  <div className="py-1" style={{ borderTop: "1px dashed #EDE8DC" }}>
    <div className="flex items-center gap-2 flex-wrap">
      <span className="flex-1 text-sm font-medium" style={{ color: "#2B2620", whiteSpace: "nowrap" }}>{x.corte}</span>
      {x.online ? <OnlineChip /> : null}
      <SucChip suc={x.suc} />
      <span className="text-xs font-semibold" style={{ color: "#2F5E14", whiteSpace: "nowrap" }}>-{Math.round(x.rebaja * 100)}% · normal {fmt(x.pn)}</span>
      <span className="text-sm font-semibold" style={{ color: "#2B2620", whiteSpace: "nowrap" }}>{fmt(x.p)}/kg</span>
    </div>
    {!soloFreezer && x.comidas.length > 0 ? <div className="text-xs" style={{ color: "#8A8170" }}>Para {enLista(x.comidas)}</div> : null}
    {x.freezer.length > 0 ? <div className="text-xs" style={{ color: "#8A8170" }}>🧊 Para el freezer: {enLista(x.freezer)}</div> : null}
  </div>
);

/* Achuras (pedido 05/12/2026: las mismas recomendaciones según las ofertas): las opciones del
   ítem "Achura" ordenadas de mejor a peor compra con el precio de hoy, la rebaja si la hay, el aviso
   de stock y lo que cuestan 100 g limpios. Va bajo el ítem pendiente en Comprar y en la píldora
   "Achuras" de la recomendación. No reemplaza a elegir cuáles compraste (eso sigue en el ítem).
   La misma lista sirve para «Caldo y fondo» (`derecha` = qué es el número de la derecha): ahí
   quedan en gris los de nota menor a 7, que no llegan a «buena compra». */
function AchurasLista({ r, derecha = "lo que cuestan 100 g limpios" }) {
  return (
    <div>
      <div className="text-xs" style={{ color: "#8A8170" }}>De mejor a peor compra hoy (nota por peso gastado). A la derecha, {derecha}.</div>
      {r.filas.map((f) => (
        <div key={f.corte} className="py-1" style={{ borderTop: "1px dashed #EDE8DC" }}>
          <div className="flex items-center gap-2">
            <span className="flex-1 text-sm font-medium" style={{ color: f.nota >= 6.999 ? "#2B2620" : "#A39B89" }}>{f.corte}{NOVA_OPCION[f.corte] ? <> <NovaTag name={f.corte} opcion /></> : null}</span>
            <span className="text-xs" style={{ color: "#6E6757", whiteSpace: "nowrap" }}>{fmt(f.p)}/kg</span>
            <span className="text-sm font-semibold" style={{ color: f.nota >= 6.999 ? "#2B2620" : "#A39B89", whiteSpace: "nowrap", minWidth: 58, textAlign: "right" }}>{fmt(redondear10(f.costo))}</span>
          </div>
          {f.rebaja > 0 || f.online || f.suc || f.url ? (
            <div className="flex items-center gap-2 flex-wrap">
              {f.rebaja > 0 ? <RebajaChip f={f} /> : null}
              {f.online ? <OnlineChip /> : null}
              <SucChip suc={f.suc} />
              {f.url ? <LinkChips links={[{ url: f.url, n: f.corte.toLowerCase() }]} corto /> : null}
            </div>
          ) : null}
          <div className="text-xs" style={{ color: "#8A8170" }}>Nota {notaTxt(f.nota)} · {f.txt}</div>
        </div>
      ))}
    </div>
  );
}

/* Qué voy a comprar (pedido 05/12/2026): «Lo recomendado» para la estación y/o comidas puntuales,
   varias a la vez («hago un asado y además quiero empanadas»). Es poco frecuente, así que las
   comidas quedan detrás de la píldora; las ya elegidas siguen a la vista. Nunca queda vacío:
   si se destilda lo último, vuelve «Lo recomendado». */
function CarneSelector({ reco, sel, onSel }) {
  const [abierto, setAbierto] = useState(false);
  const todas = comidasDe(reco);
  const alternar = (id) => {
    const next = sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id];
    onSel(next.length ? next : [RECO]);
  };
  const chip = (id, texto) => {
    const on = sel.includes(id);
    return (
      <button key={id} aria-pressed={on} onClick={() => alternar(id)} className="rounded-full text-xs font-semibold presionable"
        style={{ padding: "7px 12px", minHeight: 34, marginTop: 6, background: on ? "#2B2620" : "#FFFFFF", color: on ? "#F4F5F1" : "#6E6757", border: `1px solid ${on ? "#2B2620" : "#E0DACB"}` }}>
        {on ? "✓ " : ""}{texto}
      </button>
    );
  };
  return (
    <div className="mb-2">
      <div className="text-xs font-semibold" style={{ color: "#6E6757" }}>Qué voy a comprar</div>
      <div className="flex flex-wrap gap-2">
        {chip(RECO, "Lo recomendado")}
        {(abierto ? todas : todas.filter((r) => sel.includes(r.comida.id))).map((r) => chip(r.comida.id, r.comida.t))}
        <Pildora onClick={() => setAbierto((v) => !v)} abierto={abierto}>{abierto ? "listo" : "+ una comida en particular"}</Pildora>
      </div>
    </div>
  );
}

/* La recomendación completa, compacta: a la vista solo las comidas de la estación (y las que el
   usuario eligió comprar, primero), una fila cada una; el resto va en píldoras que abren de a un
   grupo (todo el año · la otra estación · achuras · caldo y fondo · poco frecuentes · freezer).
   Poco frecuentes (vitel toné y carne cruda) es SIEMPRE el último grupo de comidas.
   «Caldo y fondo» (06/12/2026) no es una comida: es la tabla por LITRO, con huesos, que antes iba
   mezclada en «Puchero y caldo»; solo de consulta.
   `hoy` = se mira el mes actual (en Temporada se puede mirar otro: ahí no va lo del freezer).
   `inicial` = grupo que arranca abierto. `sel`/`onSel` = selección de qué comprar (solo en Comprar). */
function CarneReco({ carnes, mes, hoy = true, inicial = "", sel = null, onSel = null }) {
  const [grupo, setGrupo] = useState(inicial); // en Temporada arranca con "Todo el año" abierto: hay lugar
  const reco = recomendar((carnes || {}).cortes, mes, (carnes || {}).achuras);
  const todas = comidasDe(reco);
  if (!todas.length) return null;
  const hayRebajas = todas.some((r) => r.filas.some((f) => f.rebaja > 0));
  const paraFreezer = hoy ? reco.rebajas.filter((x) => x.freezer.length > 0) : [];
  const esElegida = (r) => !!sel && sel.includes(r.comida.id);
  const elegidas = todas.filter(esElegida);
  const sinElegidas = (lista) => lista.filter((r) => !esElegida(r));
  const grupos = [
    ["siempre", "Todo el año", sinElegidas(reco.siempre)],
    ["fuera", reco.frio ? "De calor" : "De frío", sinElegidas(reco.fuera)],
    ["raras", "Poco frecuentes", sinElegidas(reco.raras)],
  ].filter(([, , lista]) => lista.length > 0);
  const abrir = (id) => setGrupo((g) => (g === id ? "" : id));
  const abierto = grupos.find(([id]) => id === grupo);
  const visibles = [...elegidas, ...sinElegidas(reco.temporada)];
  return (
    <div>
      {sel && onSel ? <CarneSelector reco={reco} sel={sel} onSel={onSel} /> : null}
      <div className="text-xs mb-2" style={{ color: "#8A8170" }}>
        {reco.frio ? "Primero lo de olla y horno, que lleva tiempo y abriga." : "Primero lo de plancha, que se hace rápido."} Precios de COTO del {carnes.f}
        {hayRebajas ? "" : " · hoy sin rebajas, todo a precio normal"}. A la derecha, lo que cuesta la porción; tocá una comida para ver el detalle.
      </div>
      {visibles.map((r) => <CarneComida key={r.comida.id} r={r} elegida={esElegida(r)} />)}
      <div className="flex flex-wrap gap-2" style={{ borderTop: visibles.length ? "1px dashed #EDE8DC" : "none" }}>
        {/* orden fijo: todo el año · la otra estación · achuras · poco frecuentes (siempre el último de las comidas) */}
        {grupos.filter(([id]) => id !== "raras").map(([id, titulo, lista]) => (
          <Pildora key={id} onClick={() => abrir(id)} abierto={grupo === id}>{titulo} · {lista.length}</Pildora>
        ))}
        {reco.achuras ? <Pildora onClick={() => abrir("achuras")} abierto={grupo === "achuras"}>Achuras · {reco.achuras.filas.length}</Pildora> : null}
        {reco.caldo ? <Pildora onClick={() => abrir("caldo")} abierto={grupo === "caldo"}>Caldo y fondo · {reco.caldo.filas.length}</Pildora> : null}
        {grupos.filter(([id]) => id === "raras").map(([id, titulo, lista]) => (
          <Pildora key={id} onClick={() => abrir(id)} abierto={grupo === id}>{titulo} · {lista.length}</Pildora>
        ))}
        {paraFreezer.length > 0 ? <Pildora onClick={() => abrir("freezer")} abierto={grupo === "freezer"}>🧊 Para el freezer · {paraFreezer.length}</Pildora> : null}
      </div>
      {abierto ? <div className="mt-2">{abierto[2].map((r) => <CarneComida key={r.comida.id} r={r} />)}</div> : null}
      {grupo === "achuras" && reco.achuras ? <div className="mt-2"><AchurasLista r={reco.achuras} /></div> : null}
      {grupo === "caldo" && reco.caldo ? (
        <div className="mt-2">
          <div className="text-xs mb-1" style={{ color: "#6E6757" }}>
            Para el caldo solo: acá la carne no se cuenta (si te la vas a comer, es un puchero). Se combinan: uno que dé sabor y, para el cuerpo, chiquizuela. Estimo medio kilo por litro.
          </div>
          <AchurasLista r={reco.caldo} derecha="lo que cuesta el litro de caldo" />
        </div>
      ) : null}
      {grupo === "freezer" && paraFreezer.length > 0 ? (
        <div className="mt-2">
          <div className="text-xs font-semibold" style={{ color: "#2F5E14" }}>
            Rebajados hoy que sirven para {reco.frio ? "el calor" : "el frío"}: en el freezer aguantan {FREEZER_MESES} meses, hasta {MESES[mesFreezer(mes) - 1]}
          </div>
          {paraFreezer.map((x) => <CarneRebajaFila key={x.corte} x={x} soloFreezer />)}
        </div>
      ) : null}
    </div>
  );
}

/* Comprar: si la carne NO está por comprar pero hoy hay cortes rebajados que convienen (para ahora o
   para el freezer), avisa y ofrece pasarla a Comprar. Con la carne pendiente no hace falta: la
   recomendación completa ya se ve en su fila. */
function CarneRebajasCard({ stores, carnes, month, patchItem }) {
  let vaca = null, achura = null;
  stores.forEach((s) => s.sections.forEach((sec) => sec.items.forEach((it) => {
    if (it.dyn === "carne" && !vaca) vaca = { s, sec, it };
    if (esAchura(it) && !achura) achura = { s, sec, it };
  })));
  const reco = recomendar((carnes || {}).cortes, month, (carnes || {}).achuras);
  // cada grupo se avisa solo si su ítem está en stock (pendiente, la recomendación ya se ve en su fila)
  const deVaca = vaca && vaca.it.have ? reco.rebajas.filter((x) => !x.achura) : [];
  const deAchuras = achura && achura.it.have ? reco.rebajas.filter((x) => x.achura) : [];
  const total = deVaca.length + deAchuras.length;
  if (!total) return null;
  const Boton = ({ r, children }) => (
    <button onClick={() => patchItem(r.s.id, r.sec.id, r.it.id, { have: false })}
      className="text-xs font-semibold rounded-full presionable flex-shrink-0"
      style={{ color: "#2F5E14", border: "1px solid #A9D296", padding: "8px 12px", minHeight: 36 }}>
      {children}
    </button>
  );
  return (
    <section className="rounded-xl px-4 py-3" style={{ background: "#FFFFFF", border: "1px solid #E8E2D6", borderLeft: "6px solid #4E8C3A" }}>
      <div className="text-sm font-semibold" style={{ color: "#2F5E14" }}>
        🥩 Carnicería rebajada hoy
        <span className="text-xs" style={{ fontWeight: 400, color: "#8A8170" }}> · {total} {total === 1 ? "que conviene" : "que convienen"}</span>
      </div>
      {deVaca.length > 0 ? (
        <div className="mt-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs uppercase font-semibold" style={{ color: "#A39B89", letterSpacing: "0.08em" }}>Vaca</span>
            <Boton r={vaca}>+ a Comprar</Boton>
          </div>
          {deVaca.map((x) => <CarneRebajaFila key={x.corte} x={x} />)}
          {deVaca.some((x) => x.freezer.length > 0) ? (
            <div className="text-xs mt-2" style={{ color: "#8A8170" }}>
              En el freezer la carne aguanta {FREEZER_MESES} meses: lo que compres hoy llega hasta {MESES[mesFreezer(month) - 1]}.
            </div>
          ) : null}
        </div>
      ) : null}
      {deAchuras.length > 0 ? (
        <div className="mt-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs uppercase font-semibold" style={{ color: "#A39B89", letterSpacing: "0.08em" }}>Achuras</span>
            <Boton r={achura}>+ achuras a Comprar</Boton>
          </div>
          {deAchuras.map((x) => <CarneRebajaFila key={x.corte} x={{ ...x, comidas: [] }} />)}
        </div>
      ) : null}
    </section>
  );
}

/* ---------- Vista: COMPRAR ---------- */
function ShoppingView({ stores, month, patchItem, priceDate, descuentos, carnes }) {
  const pendings = stores.map((s) => ({
    store: s,
    rows: s.sections
      .map((sec) => ({ sec, items: sec.items.filter((i) => !i.have) }))
      .filter((g) => g.items.length > 0),
  })).filter((g) => g.rows.length > 0);
  // UNA tarjeta abierta a la vez y, dentro, UNA sección (pedido 07/12/2026, igual que en Listas).
  // Mientras el usuario no tocó ninguna (undefined): con pendientes en un solo comercio va abierta
  // (también si recién aparece, p. ej. con "+ a Comprar"); con más, todas compactadas.
  // `secDe[tienda]`: la sección abierta, recordada al cerrar la tarjeta. Sin elegir (undefined) o si
  // esa sección ya no tiene pendientes, abre la primera; null = el usuario la cerró.
  const [elegida, setTienda] = useState(undefined);
  const tienda = elegida !== undefined ? elegida : pendings.length === 1 ? pendings[0].store.id : null;
  const [secDe, setSecDe] = useState({});
  const titulos = useRef({});
  const secAbiertaDe = (storeId, rows) => {
    const v = secDe[storeId];
    if (v === null) return null;
    return rows.some((g) => g.sec.id === v) ? v : rows[0]?.sec.id;
  };
  const abrirTienda = (id) => {
    const abre = tienda !== id;
    setTienda(abre ? id : null);
    if (abre) aLaVista(titulos.current[id]);
  };
  const abrirSec = (storeId, secId, abierta) => {
    setSecDe((p) => ({ ...p, [storeId]: abierta === secId ? null : secId }));
    if (abierta !== secId) aLaVista(titulos.current[storeId + ":" + secId]);
  };
  const [cerradas, setCerradas] = useState({}); // modo "dos" (ver modoSecs): categorías que el usuario cerró
  const alternarSec = (sk) => {
    if (cerradas[sk]) aLaVista(titulos.current[sk]);
    setCerradas((p) => ({ ...p, [sk]: !p[sk] }));
  };
  const recoAchuras = recomendar((carnes || {}).cortes, month, (carnes || {}).achuras).achuras; // ranking de achuras del día

  if (pendings.length === 0) {
    return (
      <div className="space-y-4">
        <div className="text-center py-3" style={{ color: "#8A8170" }}>
          <div style={{ fontSize: 40 }}>🧺</div>
          <p className="mt-2 font-medium" style={{ color: "#2B2620" }}>Nada pendiente</p>
          <p className="text-sm mt-1">Cuando se te termine algo, destildalo en <b>Listas</b> y aparece acá, agrupado por comercio.</p>
        </div>
        <CarneRebajasCard stores={stores} carnes={carnes} month={month} patchItem={patchItem} />
      </div>
    );
  }

  const subtotalDe = (rows) => rows.reduce((a, g) => a + g.items.reduce((b, i) => b + (i.price > 0 ? i.price : 0), 0), 0);
  const totalEst = pendings.reduce((a, g) => a + subtotalDe(g.rows), 0);
  const totalSinPrecio = pendings.reduce((a, g) => a + g.rows.reduce((b, r) => b + r.items.filter((i) => !(i.price > 0)).length, 0), 0);
  const totalViejos = pendings.reduce((a, g) => a + g.rows.reduce((b, r) => b + r.items.filter((i) => precioViejo(i)).length, 0), 0);
  // Subtotal que SÍ entra en la promo del comercio (deja afuera secciones/ítems excluidos y los
  // ítems de referencia que traen su propio comercio de origen, ej. verdulería vía DIA/COTO)
  const baseDtoDe = (cfg, rows) => rows.reduce((a, g) => a + g.items.reduce((b, i) => b + (i.price > 0 && !i.priceSrc && !excluidoDeDto(cfg, g.sec.name, i) ? i.price : 0), 0), 0);
  // Lo que se gasta en el comercio con lo pendiente (para el mínimo de gasto de sus promos): todo lo
  // que tiene precio, también lo excluido de la promo; no los ítems de referencia de otro comercio
  const gastoDe = (rows) => rows.reduce((a, g) => a + g.items.reduce((b, i) => b + (i.price > 0 && !i.priceSrc ? i.price : 0), 0), 0);
  // Promos que le tocan a UN ítem: las de su comercio de origen si lo trae, si no las de la tarjeta.
  // Con mínimo de gasto, el precio por día solo se muestra si lo pendiente del comercio llega (un
  // ítem de referencia de otro comercio cuenta solo: no se sabe qué más se compraría ahí)
  const dtosDeItem = (storeId, secName, it, gasto) => {
    const cfg = (descuentos || {})[it.priceSrc || storeId];
    if (excluidoDeDto(cfg, secName, it)) return [];
    return promosDe(cfg).filter((d) => llegaAlMinimo(d, it.priceSrc ? it.price : gasto));
  };
  // Ahorro si se compra HOY: por comercio la mejor promo vigente (tope y exclusiones), más los
  // ítems con comercio de origen propio, cada uno con el dto de hoy de SU comercio
  const ahorroHoy = pendings.reduce((a, { store, rows }) => {
    const cfg = (descuentos || {})[store.id];
    const deHoy = promosDe(cfg).filter(esHoyDto);
    const base = baseDtoDe(cfg, rows);
    let ahorro = deHoy.length && base > 0 ? Math.max(...deHoy.map((d) => ahorroDe(base, d, gastoDe(rows)))) : 0;
    rows.forEach((g) => g.items.forEach((i) => {
      if (i.price > 0 && i.priceSrc) ahorro += (i.price * pctHoyDe(excluidoDeDto((descuentos || {})[i.priceSrc], g.sec.name, i) ? null : (descuentos || {})[i.priceSrc], i.price)) / 100;
    }));
    return a + ahorro;
  }, 0);

  return (
    <div className="space-y-4">
      {totalEst > 0 ? (
        <section className="rounded-xl px-4 py-3" style={{ background: "#2B2620", color: "#F4F5F1" }}>
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold">Total estimado</span>
            <span className="font-bold" style={{ fontSize: 18 }}>{fmt(totalEst)}</span>
          </div>
          {ahorroHoy > 0 ? (
            <div className="flex items-center justify-between mt-1">
              <span className="text-sm font-semibold" style={{ color: "#A9D296" }}>Con los dtos de hoy · ahorrás {fmt(ahorroHoy)}</span>
              <span className="font-bold" style={{ fontSize: 16, color: "#A9D296" }}>≈ {fmt(totalEst - ahorroHoy)}</span>
            </div>
          ) : null}
          <div className="text-xs mt-1" style={{ color: "#B3AB9A" }}>
            Precios al {priceDate}{totalSinPrecio > 0 ? ` · ${totalSinPrecio} ítems sin precio` : ""}{totalViejos > 0 ? ` · ${totalViejos} con precio viejo` : ""}
          </div>
        </section>
      ) : null}
      <OportunidadesCard stores={stores} patchItem={patchItem} />
      <CarneRebajasCard stores={stores} carnes={carnes} month={month} patchItem={patchItem} />
      {pendings.map(({ store, rows }) => {
        const count = rows.reduce((a, g) => a + g.items.length, 0);
        const subtotal = subtotalDe(rows);
        const cfgDto = (descuentos || {})[store.id];
        const dtos = promosDe(cfgDto);
        const baseDto = baseDtoDe(cfgDto, rows);
        const gasto = gastoDe(rows); // para el mínimo de gasto de las promos
        const isCollapsed = tienda !== store.id;
        const secAbierta = secAbiertaDe(store.id, rows);
        const modo = modoSecs(rows.map((g) => g.items.length));
        return (
          <section key={store.id} className="rounded-xl overflow-hidden" style={{ background: "#FFFFFF", border: "1px solid #E8E2D6", borderLeft: `6px solid ${store.color}` }}>
            <header ref={(el) => { titulos.current[store.id] = el; }}
              onClick={() => abrirTienda(store.id)} role="button" aria-expanded={!isCollapsed}
              className="flex items-center justify-between px-4 py-3 select-none"
              style={{ borderBottom: isCollapsed ? "none" : "1px solid #F0EBE0", cursor: "pointer" }}
            >
              <div className="flex items-center gap-2">
                <span style={{ fontSize: 18 }}>{store.emoji}</span>
                <h2 className="font-semibold uppercase" style={{ color: "#2B2620", letterSpacing: "0.06em", fontFamily: "Futura, 'Trebuchet MS', 'Century Gothic', sans-serif" }}>{store.name}</h2>
                <span className="rounded-full text-xs font-semibold" style={{ background: store.color, color: "#FFFFFF", padding: "1px 8px" }}>{count}</span>
                {subtotal > 0 ? <span className="text-xs font-semibold" style={{ color: "#6E6757" }}>≈ {fmt(subtotal)}</span> : null}
              </div>
              <div className="flex items-center gap-3">
                <Giro abierto={!isCollapsed} style={{ color: "#A39B89" }} />
              </div>
            </header>
            <Desplegable abierto={!isCollapsed}>
            {LINK_COMERCIO[store.id] ? <div className="px-4 pt-2"><LinkChips links={[{ url: LINK_COMERCIO[store.id] }]} /></div> : null}
            {dtos.length > 0 ? (
              <div className="px-4 pt-2 text-xs" style={{ color: "#6E6757" }}>
                Dto. adicional:
                {dtos.map((d, i) => (
                  <span key={i} style={{ fontWeight: esHoyDto(d) ? 700 : 400, color: esHoyDto(d) ? "#2F5E14" : "#6E6757" }}>
                    {i > 0 ? " · " : " "}{nombreDto(d)} -{d.pct}%{condicionesDto(d)}{esHoyDto(d) ? " (hoy)" : ""}{subtotal > 0 ? (llegaAlMinimo(d, gasto) ? ` ≈ ${fmt(Math.round(subtotal - ahorroDe(baseDto, d, gasto)))}` : " · no llega al mínimo") : ""}
                  </span>
                ))}
                {baseDto < subtotal ? (
                  <span style={{ color: "#A39B89" }}> · no aplica a {fmt(subtotal - baseDto)} de lo pendiente</span>
                ) : null}
                {[...new Set(dtos.filter((d) => !llegaAlMinimo(d, gasto)).map((d) => d.min))].map((m) => (
                  <div key={"min" + m} className="mt-1 font-semibold" style={{ color: "#9B3A1C" }}>
                    ⚠ Lo pendiente ({fmt(gasto)}) no llega al mínimo de {fmt(m)} del dto del {dtos.filter((d) => d.min === m).map(nombreDto).join(", ")}: faltan {fmt(m - gasto)}
                  </div>
                ))}
                {dtos.filter((d) => llegaAlMinimo(d, gasto) && d.tope > 0 && (baseDto * d.pct) / 100 > d.tope).map((d, i) => (
                  <div key={"tope" + i} className="mt-1 font-semibold" style={{ color: "#9B3A1C" }}>
                    ⚠ Lo pendiente ({fmt(baseDto)}) supera el tope del dto: devuelve {fmt(d.tope)} como máximo — {d.min > topeCompra(d)
                      ? `con el mínimo de ${fmt(d.min)} ya se llega al tope`
                      : `conviene comprar hasta ${fmt(topeCompra(d))} por vez`}
                  </div>
                ))}
              </div>
            ) : null}
              <div className="px-4 pb-2">
                {rows.map(({ sec, items }) => {
                  const sk = store.id + ":" + sec.id;
                  const secIsClosed = modo === "fija" ? false : modo === "dos" ? !!cerradas[sk] : secAbierta !== sec.id;
                  return (
                    <div key={sec.id} className="pt-2">
                      <TituloSec fija={modo === "fija"} refEl={(el) => { titulos.current[sk] = el; }} abierta={!secIsClosed}
                        onClick={() => (modo === "dos" ? alternarSec(sk) : abrirSec(store.id, sec.id, secAbierta))}>
                        <span className="text-xs uppercase font-semibold" style={{ color: "#A39B89", letterSpacing: "0.08em" }}>{sec.name}</span>
                        <span className="flex items-center gap-2">
                          {secIsClosed ? (
                            <span className="rounded-full text-xs font-semibold" style={{ background: store.color + "1E", color: store.color, padding: "0px 7px" }}>{items.length}</span>
                          ) : null}
                          {modo === "fija" ? null : <Giro abierto={!secIsClosed} style={{ color: "#C9C2B2", fontSize: 12 }} />}
                        </span>
                      </TituloSec>
                      <Desplegable abierto={!secIsClosed}>
                          {sec.banner === "carne" ? <CarneBanner month={month} /> : null}
                          <div style={{ borderTop: "1px dashed #EDE8DC" }}>
                            {items.map((it) =>
                              it.type === "pick" ? (
                                <div key={it.id}>
                                <PickPending it={it} color={store.color} month={month}
                                  dtoHoyDe={(src) => pctHoyDe(excluidoDeDto((descuentos || {})[src || store.id], sec.name, it) ? null : (descuentos || {})[src || store.id], src ? 0 : gasto)}
                                  dtoLocal={store.id === "puente"}
                                  onConfirm={(sel) => patchItem(store.id, sec.id, it.id, { have: true, picked: sel })} />
                                {esAchura(it) && recoAchuras ? (
                                  <div className="rounded-lg mb-2" style={{ background: "#FAF7F0", border: "1px solid #EDE8DC", padding: "8px 12px" }}>
                                    <AchurasLista r={recoAchuras} />
                                  </div>
                                ) : null}
                                </div>
                              ) : (
                                <div key={it.id}>
                                  <PendingRow it={it} color={store.color} month={month} priceDate={priceDate}
                                    descuentos={dtosDeItem(store.id, sec.name, it, gasto)}
                                    dtoLocal={store.id === "puente"}
                                    onBuy={(patch) => patchItem(store.id, sec.id, it.id, patch || (it.dyn === "carne" ? { have: true, sel: [] } : { have: true }))}
                                    onSpec={(v) => patchItem(store.id, sec.id, it.id, { spec: v })} />
                                  {it.dyn === "carne" ? (
                                    <div className="rounded-lg mb-2" style={{ background: "#FAF7F0", border: "1px solid #EDE8DC", padding: "8px 12px" }}>
                                      <CarneReco carnes={carnes} mes={month} sel={selCarne(it)} onSel={(sel) => patchItem(store.id, sec.id, it.id, { sel })} />
                                    </div>
                                  ) : null}
                                </div>
                              )
                            )}
                          </div>
                      </Desplegable>
                    </div>
                  );
                })}
              </div>
            </Desplegable>
          </section>
        );
      })}
    </div>
  );
}

/* ---------- Vista: LISTAS ---------- */
/* Buscador (pedido 12/09/2026): encuentra un ítem en cualquier comercio por nombre o por
   opción de un pick, sin tildes ni mayúsculas, desde 2 letras. Los resultados usan la
   misma fila que las listas: tocarla cambia el estado (en stock ↔ por comprar). */
const normTxt = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
function buscarItems(stores, q) {
  const nq = normTxt(q);
  const out = [];
  if (nq.length < 2) return out;
  for (const store of stores) for (const sec of store.sections) for (const it of sec.items) {
    const enNombre = normTxt(it.name).includes(nq);
    const opcion = !enNombre && it.type === "pick" ? (it.options || []).find((o) => normTxt(o).includes(nq)) : null;
    if (enNombre || opcion) out.push({ store, sec, it, opcion });
  }
  return out;
}

function Buscador({ q, setQ }) {
  return (
    <div data-pegajoso style={{ position: "sticky", top: 0, zIndex: 5, background: "#F4F5F1", padding: "4px 0 8px" }}>
      <div style={{ position: "relative" }}>
        <span aria-hidden="true" style={{ position: "absolute", left: 14, top: 0, height: 44, display: "flex", alignItems: "center", fontSize: 16 }}>🔍</span>
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar en todas las listas" aria-label="Buscar producto"
          autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false} enterKeyHint="search"
          className="w-full rounded-xl"
          style={{ height: 44, fontSize: 16, padding: "0 44px 0 42px", border: "1px solid #E0DACB", background: "#FFFFFF", color: "#2B2620", outline: "none", boxSizing: "border-box" }} />
        {q ? (
          <button onClick={() => setQ("")} aria-label="Borrar búsqueda" className="presionable"
            style={{ position: "absolute", right: 2, top: 2, width: 40, height: 40, display: "flex", alignItems: "center", justifyContent: "center", color: "#8A8170", fontSize: 18 }}>✕</button>
        ) : null}
      </div>
    </div>
  );
}

/* Descuentos por día de UN comercio: resumen + editor a pedido. CADA día tiene su % y, opcionales,
   SU mínimo de gasto para que el dto aplique y SU tope de descuento (vacíos = no hay): son
   condiciones del dto de ese día, no del comercio (corrección del usuario, 12/2026). Para no
   alargar el editor, mínimo y tope aparecen solo en los días que tienen un %.
   Lo que se guarda pisa a precios.json hasta que se toca "volver al de la app". */
function DtosEditor({ store, cfg, propio, onGuardar, onReset }) {
  const [abierto, setAbierto] = useState(false);
  const [pcts, setPcts] = useState({});
  const [mins, setMins] = useState({});
  const [topes, setTopes] = useState({});
  const sin = cfg && !Array.isArray(cfg) ? cfg.sin : null;
  const abrir = () => {
    // si dos promos pisan el mismo día (lunes -30% y lun-vie -20%), vale la mejor, como en el resto de
    // la app, y de ESA salen el mínimo y el tope del día
    const mejor = {};
    for (const d of promosDe(cfg)) for (const dia of diasDe(d)) { const k = String(dia).toLowerCase(); if (!mejor[k] || d.pct > mejor[k].pct) mejor[k] = d; }
    const de = (campo) => Object.fromEntries(Object.entries(mejor).map(([k, d]) => [k, d[campo] > 0 ? String(d[campo]) : ""]));
    setPcts(Object.fromEntries(Object.entries(mejor).map(([k, d]) => [k, d.pct])));
    setMins(de("min"));
    setTopes(de("tope"));
    setAbierto(true);
  };
  const pesos = (v) => Math.max(0, Math.round(Number(v) || 0));
  const guardar = () => {
    const promos = DIAS_SEMANA
      .filter((d) => Number(pcts[d]) > 0)
      .map((d) => ({ dia: d, pct: Math.min(100, Math.round(Number(pcts[d]))), ...(pesos(mins[d]) > 0 ? { min: pesos(mins[d]) } : {}), ...(pesos(topes[d]) > 0 ? { tope: pesos(topes[d]) } : {}) }));
    onGuardar(promos);
    setAbierto(false);
  };
  const campo = { height: 40, fontSize: 16, width: 78, textAlign: "right", padding: "0 10px", border: "1px solid #D8D2C4", borderRadius: 8, background: "#FFFFFF", color: "#2B2620", outline: "none" };
  return (
    <div className="py-2" style={{ borderBottom: "1px dashed #EDE8DC" }}>
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-xs flex-1" style={{ color: "#8A8170" }}>{resumenDtos(cfg)}{propio ? <span style={{ color: store.color, fontWeight: 600 }}> · tuyo</span> : null}</span>
        <button onClick={() => (abierto ? setAbierto(false) : abrir())} className="text-xs font-semibold rounded-full presionable"
          style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "6px 12px", minHeight: 32, color: abierto ? "#2B2620" : "#8A8170", background: abierto ? "#F1EDE3" : "#FAF7F0", border: `1px ${abierto ? "solid" : "dashed"} #C9C2B2` }}>
          {abierto ? "cerrar ▴" : "editar dtos ▾"}
        </button>
      </div>
      {abierto ? (
        <div className="mt-2">
          <div className="text-xs" style={{ color: "#A39B89" }}>Poné el % de cada día (vacío o 0 = sin descuento). Cada día con descuento tiene su mínimo de gasto y su tope; vacíos = no hay.</div>
          {DIAS_SEMANA.map((dia) => (
            <div key={dia} className="py-1">
              <div className="flex items-center gap-2">
                <span className="text-sm flex-1" style={{ color: "#2B2620", fontWeight: esHoyDia(dia) ? 600 : 400 }}>
                  {dia.charAt(0).toUpperCase() + dia.slice(1)}{esHoyDia(dia) ? <span className="text-xs" style={{ color: "#2F5E14" }}> · hoy</span> : null}
                </span>
                <input type="number" inputMode="numeric" min="0" max="100" value={pcts[dia] ?? ""} aria-label={`% de descuento los ${dia}`}
                  onChange={(e) => setPcts((p) => ({ ...p, [dia]: e.target.value }))} style={campo} />
                <span className="text-sm" style={{ color: "#8A8170", width: 14 }}>%</span>
              </div>
              {Number(pcts[dia]) > 0 ? (
                <div className="flex items-center flex-wrap" style={{ gap: 6, marginTop: 4, justifyContent: "flex-end" }}>
                  <span className="text-xs" style={{ color: "#8A8170" }}>mínimo $</span>
                  <input type="number" inputMode="numeric" min="0" value={mins[dia] ?? ""} placeholder="no hay" aria-label={`Mínimo de gasto los ${dia}, en pesos`}
                    onChange={(e) => setMins((p) => ({ ...p, [dia]: e.target.value }))} style={{ ...campo, width: 88 }} />
                  <span className="text-xs" style={{ color: "#8A8170" }}>tope $</span>
                  <input type="number" inputMode="numeric" min="0" value={topes[dia] ?? ""} placeholder="no hay" aria-label={`Tope de descuento los ${dia}, en pesos`}
                    onChange={(e) => setTopes((p) => ({ ...p, [dia]: e.target.value }))} style={{ ...campo, width: 88 }} />
                </div>
              ) : null}
            </div>
          ))}
          {sin ? (
            <div className="text-xs mt-1" style={{ color: "#A39B89" }}>
              No aplica a {[...(sin.secciones || []), ...(sin.items || [])].join(", ")}. Eso no se toca acá.
            </div>
          ) : null}
          <div className="flex items-center gap-2 mt-2 flex-wrap">
            <button onClick={guardar} className="rounded-lg font-semibold text-sm presionable" style={{ padding: "9px 18px", background: store.color, color: "#FFFFFF" }}>Guardar</button>
            <button onClick={() => setAbierto(false)} className="text-sm presionable" style={{ padding: "9px 12px", color: "#8A8170" }}>Cancelar</button>
            {propio ? (
              <button onClick={() => { onReset(); setAbierto(false); }} className="text-xs presionable" style={{ padding: "9px 12px", color: "#8A8170" }}>Volver al de la app</button>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

/* Despliegue animado (pedido 07/12/2026): la altura va de 0 al contenido con grid-template-rows
   (0fr → 1fr) y un fundido; el contenido se monta al abrir y se desmonta cuando terminó de cerrarse
   (con un timeout, no con transitionend: con "reducir movimiento" no hay transición y nunca llegaría).
   Ya abierto, deja de recortar (overflow visible) para no cortar sombras ni el foco de los inputs. */
const DUR_DESPLIEGUE = 220;
const sinMovimiento = () => { try { return !!window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches; } catch { return false; } };
function Desplegable({ abierto, children }) {
  const [montado, setMontado] = useState(abierto);
  const [expandido, setExpandido] = useState(abierto);
  const [quieto, setQuieto] = useState(abierto);
  useEffect(() => {
    let raf = 0, t = 0;
    if (abierto) {
      setMontado(true);
      // dos cuadros: el primero pinta la altura 0, el segundo dispara la transición
      raf = requestAnimationFrame(() => { raf = requestAnimationFrame(() => setExpandido(true)); });
      t = setTimeout(() => setQuieto(true), DUR_DESPLIEGUE + 40);
    } else {
      setQuieto(false);
      setExpandido(false);
      t = setTimeout(() => setMontado(false), DUR_DESPLIEGUE + 40);
    }
    return () => { cancelAnimationFrame(raf); clearTimeout(t); };
  }, [abierto]);
  if (!montado && !abierto) return null;
  return (
    <div className="desplegable" data-abierto={expandido ? "1" : "0"} data-quieto={quieto ? "1" : "0"}>
      <div className="desplegable-in">{children}</div>
    </div>
  );
}
/* Cómo se pliegan las categorías de un comercio según cuántas se ven y cuántos ítems tiene cada una
   (pedido 11/12/2026; en Comprar cuentan solo las que tienen pendientes):
   "fija"  = una sola: siempre abierta, no se puede cerrar (su título no es un botón);
   "dos"   = dos con un solo ítem cada una: arrancan abiertas las dos y cada una se cierra por su cuenta;
   "una"   = el resto: una abierta a la vez. */
const modoSecs = (cantidades) => (cantidades.length === 1 ? "fija" : cantidades.length === 2 && cantidades.every((n) => n === 1) ? "dos" : "una");
/* Título de una categoría: botón que la abre o la cierra, salvo en modo "fija" */
function TituloSec({ fija, refEl, abierta, onClick, style, children }) {
  const clase = "w-full flex items-center justify-between py-2 select-none";
  return fija
    ? <div ref={refEl} className={clase} style={style}>{children}</div>
    : <button ref={refEl} aria-expanded={abierta} onClick={onClick} className={clase} style={style}>{children}</button>;
}
// Flecha ▾ que gira a ▴ al abrir
const Giro = ({ abierto, style }) => <span className="giro" data-abierto={abierto ? "1" : "0"} aria-hidden="true" style={style}>▾</span>;

/* Al abrir una tienda o categoría se cierra la de arriba y lo tocado sube: si su título quedó
   tapado por el encabezado o el buscador (pegajosos), se desliza hasta que se vea. */
function aLaVista(el) {
  if (!el) return;
  setTimeout(() => {
    const r = el.getBoundingClientRect();
    if (!r.height) return; // sin layout (jsdom): nada que acomodar
    const techo = Math.max(0, ...[...document.querySelectorAll("[data-pegajoso]")].map((x) => x.getBoundingClientRect().bottom));
    if (r.top < techo + 4) window.scrollBy({ top: r.top - techo - 8, behavior: sinMovimiento() ? "auto" : "smooth" });
  }, DUR_DESPLIEGUE + 40);
}

function ListsView({ stores, month, patchItem, resetAll, descuentos = {}, dtosPropios = {}, setDtoStore = () => {}, carnes = null }) {
  // UNA tienda abierta a la vez y, dentro de cada tienda, UNA categoría (pedido 07/12/2026). La
  // categoría se recuerda por tienda: al cerrar la tienda y volver a abrirla, sigue abierta la de antes.
  const [tienda, setTienda] = useState(null);
  const [secDe, setSecDe] = useState({});
  const titulos = useRef({});
  const abrirTienda = (id) => {
    const abre = tienda !== id;
    setTienda(abre ? id : null);
    if (abre) aLaVista(titulos.current[id]);
  };
  const abrirSec = (storeId, secId) => {
    const abre = secDe[storeId] !== secId;
    setSecDe((p) => ({ ...p, [storeId]: abre ? secId : null }));
    if (abre) aLaVista(titulos.current[storeId + ":" + secId]);
  };
  const [cerradas, setCerradas] = useState({}); // modo "dos" (ver modoSecs): categorías que el usuario cerró
  const alternarSec = (sk) => {
    if (cerradas[sk]) aLaVista(titulos.current[sk]);
    setCerradas((p) => ({ ...p, [sk]: !p[sk] }));
  };
  const [confirmReset, setConfirmReset] = useState(false);
  const [q, setQ] = useState("");
  const buscando = normTxt(q).length >= 2;
  const resultados = buscando ? buscarItems(stores, q) : [];

  if (buscando) {
    const porComercio = stores.map((store) => ({ store, hits: resultados.filter((r) => r.store.id === store.id) })).filter((g) => g.hits.length);
    return (
      <div className="space-y-4">
        <Buscador q={q} setQ={setQ} />
        <section className="rounded-xl px-4 py-3" style={{ background: "#FFFFFF", border: "1px solid #E8E2D6" }}>
          {resultados.length === 0 ? (
            <p className="text-sm" style={{ color: "#8A8170" }}>Nada que se llame «{q.trim()}».</p>
          ) : (
            <>
              <div className="text-xs" style={{ color: "#A39B89" }}>
                {resultados.length} {resultados.length === 1 ? "resultado" : "resultados"} · tocá la fila para cambiar su estado
              </div>
              {porComercio.map(({ store, hits }) => (
                <div key={store.id} className="mt-2">
                  <div className="flex items-center gap-2 py-1" style={{ borderBottom: `2px solid ${store.color}` }}>
                    <span>{store.emoji}</span>
                    <span className="text-xs font-semibold uppercase" style={{ color: store.color, letterSpacing: "0.08em" }}>{store.name}</span>
                  </div>
                  {hits.map(({ sec, it, opcion }) => (
                    <DisplayRow key={it.id} it={it} color={store.color} month={month}
                      contexto={sec.name + (opcion ? ` · opción ${opcion}` : "")}
                      onToggle={() => patchItem(store.id, sec.id, it.id, (prev) => ({ have: !prev.have }))}>
                      {it.dyn === "carne" && !it.have ? (
                        <CarneSelector reco={recomendar((carnes || {}).cortes, month)} sel={selCarne(it)} onSel={(sel) => patchItem(store.id, sec.id, it.id, { sel })} />
                      ) : null}
                    </DisplayRow>
                  ))}
                </div>
              ))}
            </>
          )}
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Buscador q={q} setQ={setQ} />
      <p className="text-sm" style={{ color: "#8A8170" }}>
        Tildado = en stock. <b>Destildá lo que se te terminó</b> y pasa a Comprar.
      </p>

      {stores.map((store) => {
        const total = store.sections.reduce((a, s) => a + s.items.length, 0);
        const pending = store.sections.reduce((a, s) => a + s.items.filter((i) => !i.have).length, 0);
        const isOpen = tienda === store.id;
        const modo = modoSecs(store.sections.map((s) => s.items.length));
        return (
          <section key={store.id} className="rounded-xl overflow-hidden" style={{ background: "#FFFFFF", border: "1px solid #E8E2D6", borderLeft: `6px solid ${store.color}` }}>
            <button ref={(el) => { titulos.current[store.id] = el; }} onClick={() => abrirTienda(store.id)} aria-expanded={isOpen}
              className="w-full flex items-center justify-between px-4 py-3 text-left">
              <div className="flex items-center gap-2">
                <span style={{ fontSize: 18 }}>{store.emoji}</span>
                <span className="font-semibold uppercase" style={{ color: "#2B2620", letterSpacing: "0.06em", fontFamily: "Futura, 'Trebuchet MS', 'Century Gothic', sans-serif" }}>{store.name}</span>
                {pending > 0 ? (
                  <span className="rounded-full text-xs font-semibold" style={{ background: store.color, color: "#FFFFFF", padding: "1px 8px" }}>{pending} por comprar</span>
                ) : (
                  <span className="text-xs" style={{ color: "#A39B89" }}>{total} ítems</span>
                )}
              </div>
              <Giro abierto={isOpen} style={{ color: "#A39B89" }} />
            </button>
            <Desplegable abierto={isOpen}>
              <div className="px-4 pb-3">
                {store.note ? <p className="text-xs italic mb-2" style={{ color: "#A39B89" }}>{store.note}</p> : null}
                {LINK_COMERCIO[store.id] ? <div className="mb-2"><LinkChips links={[{ url: LINK_COMERCIO[store.id] }]} /></div> : null}
                <DtosEditor store={store} cfg={descuentos[store.id]} propio={!!dtosPropios[store.id]}
                  onGuardar={(promos) => setDtoStore(store.id, promos)} onReset={() => setDtoStore(store.id, null)} />
                {store.sections.map((sec) => {
                  const sk = store.id + ":" + sec.id;
                  // Cerradas por default; abierta solo la que se eligió en esta tienda (salvo "fija" y "dos", ver modoSecs)
                  const secIsClosed = modo === "fija" ? false : modo === "dos" ? !!cerradas[sk] : secDe[store.id] !== sec.id;
                  const secPending = sec.items.filter((i) => !i.have).length;
                  return (
                    <div key={sec.id} className="pt-1 pb-2">
                      <TituloSec fija={modo === "fija"} refEl={(el) => { titulos.current[sk] = el; }} abierta={!secIsClosed}
                        onClick={() => (modo === "dos" ? alternarSec(sk) : abrirSec(store.id, sec.id))}
                        style={{ borderBottom: "1px dashed #EDE8DC" }}>
                        <span className="text-xs uppercase font-semibold" style={{ color: "#A39B89", letterSpacing: "0.08em" }}>{sec.name}</span>
                        <span className="flex items-center gap-2">
                          {secIsClosed && secPending > 0 ? (
                            <span className="rounded-full text-xs font-semibold" style={{ background: store.color, color: "#FFFFFF", padding: "0px 7px" }}>{secPending}</span>
                          ) : null}
                          {secIsClosed ? (
                            <span className="text-xs" style={{ color: "#C9C2B2" }}>{sec.items.length} ítems</span>
                          ) : null}
                          {modo === "fija" ? null : <Giro abierto={!secIsClosed} style={{ color: "#C9C2B2", fontSize: 12 }} />}
                        </span>
                      </TituloSec>
                      <Desplegable abierto={!secIsClosed}>
                        <div>
                          {sec.banner === "carne" ? <CarneBanner month={month} /> : null}
                          {sec.items.map((it) => (
                            <DisplayRow key={it.id} it={it} color={store.color} month={month}
                              onToggle={() => patchItem(store.id, sec.id, it.id, (prev) => ({ have: !prev.have }))}>
                              {it.dyn === "carne" && !it.have ? (
                                <CarneSelector reco={recomendar((carnes || {}).cortes, month)} sel={selCarne(it)} onSel={(sel) => patchItem(store.id, sec.id, it.id, { sel })} />
                              ) : null}
                            </DisplayRow>
                          ))}
                        </div>
                      </Desplegable>
                    </div>
                  );
                })}
              </div>
            </Desplegable>
          </section>
        );
      })}

      <div className="text-center pt-2">
        <button
          onClick={() => { if (confirmReset) { resetAll(); setConfirmReset(false); } else { setConfirmReset(true); setTimeout(() => setConfirmReset(false), 4000); } }}
          className="text-xs"
          style={{ color: confirmReset ? "#D7263D" : "#B3AB9A" }}
        >
          {confirmReset ? "¿Seguro? Tocá de nuevo para restaurar las listas originales" : "Restaurar listas originales"}
        </button>
      </div>
    </div>
  );
}

function DisplayRow({ it, color, month, onToggle, contexto = "", children = null }) {
  // Toda la fila cambia el estado (no solo el check): más fácil de tocar en el celular
  const [verOpc, setVerOpc] = useState(false); // picks: desplegar las opciones sin tocar el estado
  const ordenTemp = { peak: 0, in: 1, none: 2, out: 3 };
  const alt = useAlt(it); // la que sigue en precio (tocar la nota)
  const v = alt.v;
  return (
    <div onClick={onToggle} className="flex items-start gap-3 py-2 fila-toque" style={{ borderBottom: "1px solid #F6F2EA" }}>
      <button
        onClick={(e) => { e.stopPropagation(); onToggle(); }}
        aria-label={it.have ? "Marcar como faltante" : "Marcar en stock"}
        className="rounded flex-shrink-0 flex items-center justify-center text-sm font-bold presionable"
        style={{
          width: 26, height: 26, marginTop: 1,
          border: `2px solid ${it.have ? "#C9C2B2" : color}`,
          background: it.have ? "#F1EDE3" : "#FFFFFF",
          color: it.have ? "#8A8170" : color,
        }}
      >
        {it.have ? "✓" : ""}
      </button>
      <div className="flex-1">
        <div className="flex items-center gap-2 flex-wrap">
          <span style={{ color: it.have ? "#6E6757" : "#2B2620", fontWeight: it.have ? 400 : 600 }}>{it.name || "(sin nombre)"}</span>
          <NovaTag name={it.name} />
          {!it.have ? <span className="text-xs font-semibold" style={{ color }}>· por comprar</span> : null}
          <SeasonBadge name={it.name} month={month} />
        </div>
        {contexto ? <div className="text-xs" style={{ color: "#A39B89" }}>{contexto}</div> : null}
        {it.dyn ? <div className="text-xs mt-1" style={{ color: "#8A8170" }}>{dynNote(it.dyn, month, it)}</div> : it.note ? <div className="text-xs mt-1" style={{ color: "#8A8170" }}>{it.note}</div> : null}
        {v.price > 0 && v.priceNote ? <NotaPrecio it={it} alt={alt} className="text-xs mt-1" style={{ color: alt.hay ? "#8A8170" : "#A39B89" }} /> : null}
        {linksDeItem(v) ? <div className="mt-1"><LinkChips links={linksDeItem(v)} /></div> : null}
        <MCLine mc={it.priceMC} />
        {it.type === "pick" && it.picked && it.picked.length > 0 ? (
          <div className="text-xs mt-1 italic" style={{ color: "#A39B89" }}>Última compra: {it.picked.join(", ")}</div>
        ) : null}
        {it.type === "pick" && it.options && it.options.length > 0 ? (
          <div className="mt-1" onClick={(e) => e.stopPropagation()}>
            <button onClick={() => setVerOpc((v) => !v)} className="text-xs font-semibold rounded-full presionable"
              style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "6px 12px", minHeight: 32,
                color: verOpc ? "#2B2620" : "#8A8170", background: verOpc ? "#F1EDE3" : "#FAF7F0",
                border: `1px ${verOpc ? "solid #C9C2B2" : "dashed #C9C2B2"}` }}>
              {it.options.length} opciones {verOpc ? "▴" : "▾"}
            </button>
            {verOpc ? (
              <div className="flex flex-wrap gap-1 mt-1">
                {[...it.options]
                  .sort((a, b) => (ordenTemp[seasonOf(a, month) || "none"] - ordenTemp[seasonOf(b, month) || "none"]) || a.localeCompare(b))
                  .map((name) => {
                    const st = seasonOf(name, month);
                    return (
                      <span key={name} className="rounded-full text-xs" style={{
                        padding: "2px 8px",
                        background: st === "peak" ? "#FFF4E0" : "#FAF7F0",
                        border: `1px solid ${st === "peak" ? "#E0A23C" : "#EDE8DC"}`,
                        color: st === "out" ? "#B3AB9A" : "#2B2620",
                      }}>
                        {st === "peak" ? "🔥 " : ""}{name}
                        {NOVA_OPCION[name] ? <> <NovaTag name={name} opcion /></> : null}
                      </span>
                    );
                  })}
              </div>
            ) : null}
          </div>
        ) : null}
        {it.askSpec && it.spec ? <div className="text-xs mt-1 italic" style={{ color }}>{it.spec}</div> : null}
        {/* extras de la fila (ej. qué comprar de carnicería): tocarlos no cambia el estado del ítem */}
        {children ? <div className="mt-2" onClick={(e) => e.stopPropagation()}>{children}</div> : null}
      </div>
      {it.price > 0 ? (
        <span className="flex-shrink-0" style={{ marginTop: 2, display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 2 }}>
          <span className="text-sm font-semibold" style={{ color: it.have || alt.on ? "#A39B89" : "#2B2620" }}>{fmt(v.price)}</span>
          <DeltaBadge it={v} />
          {v.priceOnline ? <OnlineChip /> : null}
          <ViejoChip it={v} />
          <SucChip suc={v.priceSuc} />
        </span>
      ) : null}
    </div>
  );
}

/* ---------- Vista: TEMPORADA ---------- */
function SeasonView({ month, carnes }) {
  const [mes, setMes] = useState(month); // hoy por default; la tira de meses permite consultar otros
  // Dos vistas (pedido 05/12/2026: con la carnicería la pantalla quedaba muy larga): la quinta, como
  // siempre, y la carnicería aparte; la tira de meses vale para las dos
  const [vista, setVista] = useState("quinta");
  const est = estacionDe(mes);
  const next = (mes % 12) + 1;
  const entries = Object.entries(SEASON);
  const list = (kind) =>
    entries
      .filter(([, d]) => d.k === kind && d.m.includes(mes))
      .sort(([a, da], [b, db]) => {
        const pa = da.p.includes(mes) ? 0 : 1;
        const pb = db.p.includes(mes) ? 0 : 1;
        if (pa !== pb) return pa - pb;
        return a.localeCompare(b);
      });
  const ending = entries.filter(([, d]) => d.m.includes(mes) && !d.m.includes(next)).map(([n]) => n);
  const coming = entries.filter(([, d]) => !d.m.includes(mes) && d.m.includes(next)).map(([n]) => n);

  const Chip = ({ name, peak }) => (
    <span className="rounded-full text-sm" style={{
      padding: "4px 12px",
      background: peak ? "#FFE8C7" : "#FFFFFF",
      border: `1px solid ${peak ? "#E0A23C" : "#E0DACB"}`,
      color: peak ? "#8A4B00" : "#2B2620",
      fontWeight: peak ? 600 : 400,
    }}>
      {peak ? "🔥 " : ""}{name}
    </span>
  );

  const Card = ({ title, children }) => (
    <section className="rounded-xl px-4 py-3" style={{ background: "#FFFFFF", border: "1px solid #E8E2D6" }}>
      <h3 className="text-xs uppercase font-semibold mb-2" style={{ color: "#A39B89", letterSpacing: "0.08em" }}>{title}</h3>
      {children}
    </section>
  );

  return (
    <div className="space-y-4">
      <div className="text-center py-2">
        <div style={{ fontSize: 36 }}>{est.emoji}</div>
        <h2 className="font-semibold" style={{ color: "#2B2620", fontSize: 20, fontFamily: "Futura, 'Trebuchet MS', 'Century Gothic', sans-serif" }}>
          {MESES[mes - 1].charAt(0).toUpperCase() + MESES[mes - 1].slice(1)} · {est.name}
        </h2>
        {mes === month ? (
          <p className="text-xs mt-1" style={{ color: "#A39B89" }}>{vista === "quinta" ? "La quinta se actualiza sola con la fecha. 🔥 = punto justo de precio y sabor." : "La carnicería se ordena sola con la estación y con los precios del día."}</p>
        ) : (
          <p className="text-xs mt-1" style={{ color: "#A39B89" }}>
            Mirando otro mes · <button onClick={() => setMes(month)} className="font-semibold presionable" style={{ color: "#2B2620", padding: "6px 6px" }}>volver a hoy</button>
          </p>
        )}
        <div className="flex justify-center gap-1 flex-wrap" aria-label="Consultar otro mes" style={{ maxWidth: 300, margin: "8px auto 0" }}>
          {MESES.map((m, i) => {
            const n = i + 1;
            const sel = n === mes;
            const hoy = n === month;
            return (
              <button key={m} onClick={() => setMes(n)} title={m} className="rounded-full text-xs font-semibold presionable"
                style={{ width: 44, height: 36, background: sel ? "#2B2620" : "transparent", color: sel ? "#F4F5F1" : hoy ? "#2B2620" : "#A39B89", border: `1px solid ${sel || hoy ? "#2B2620" : "#E0DACB"}` }}>
                {m.charAt(0).toUpperCase()}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex justify-center gap-2" role="tablist" aria-label="Qué mirar">
        {[["quinta", "🥬 Quinta"], ["carne", "🥩 Carnicería"]].map(([id, etiqueta]) => (
          <button key={id} role="tab" aria-selected={vista === id} onClick={() => setVista(id)} className="rounded-full text-sm font-semibold presionable"
            style={{ padding: "8px 18px", minHeight: 40, background: vista === id ? "#2B2620" : "#FFFFFF", color: vista === id ? "#F4F5F1" : "#6E6757", border: `1px solid ${vista === id ? "#2B2620" : "#E0DACB"}` }}>
            {etiqueta}
          </button>
        ))}
      </div>

      {vista === "quinta" ? (
        <>
      <Card title="Frutas en temporada">
        <div className="flex flex-wrap gap-2">
          {list("f").map(([name, d]) => <Chip key={name} name={name} peak={d.p.includes(mes)} />)}
        </div>
      </Card>

      <Card title="Verduras en temporada">
        <div className="flex flex-wrap gap-2">
          {list("v").map(([name, d]) => <Chip key={name} name={name} peak={d.p.includes(mes)} />)}
        </div>
      </Card>

      {ending.length > 0 ? (
        <Card title="Últimas semanas · aprovechá">
          <div className="flex flex-wrap gap-2">{ending.map((n) => <Chip key={n} name={n} peak={false} />)}</div>
        </Card>
      ) : null}

      {coming.length > 0 ? (
        <Card title={`Se viene en ${MESES[next - 1]}`}>
          <div className="flex flex-wrap gap-2">{coming.map((n) => <Chip key={n} name={n} peak={false} />)}</div>
        </Card>
      ) : null}

        </>
      ) : (
        /* Sin el Card de arriba: se redefine en cada render y le reiniciaría el estado a la recomendación */
        <section className="rounded-xl px-4 py-3" style={{ background: "#FFFFFF", border: "1px solid #E8E2D6" }}>
          <h3 className="text-xs uppercase font-semibold mb-2" style={{ color: "#A39B89", letterSpacing: "0.08em" }}>Carnicería COTO · qué conviene</h3>
          <CarneBanner month={mes} />
          <CarneReco carnes={carnes} mes={mes} hoy={mes === month} inicial="siempre" />
        </section>
      )}
    </div>
  );
}

/* ---------- App ---------- */
function App() {
  const [stores, setStores] = useState(null);
  const [tab, setTab] = useState("comprar");
  const [loaded, setLoaded] = useState(false);
  const [saveErr, setSaveErr] = useState(false);
  const [priceDate, setPriceDate] = useState(PRICE_SNAPSHOT_V);
  const [descuentos, setDescuentos] = useState(DESCUENTOS_SNAPSHOT);
  const [carnes, setCarnes] = useState(CARNES_SNAPSHOT); // cortes de carnicería con el precio del día (precios.json)
  const [dtosPropios, setDtosPropios] = useState({});
  const first = useRef(true);

  const now = new Date();
  const month = now.getMonth() + 1;
  const est = estacionDe(month);

  useEffect(() => {
    let data = null;
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) data = JSON.parse(raw);
    } catch (e) { /* primera vez o datos corruptos */ }
    setStores(migrate(data && data.stores ? data.stores : seedStores()));
    try {
      const raw = localStorage.getItem(KEY_DTOS);
      if (raw) setDtosPropios(JSON.parse(raw) || {});
    } catch (e) { /* sin config propia: mandan los de precios.json */ }
    setLoaded(true);
  }, []);

  // Descuentos por día configurados a mano: pisan a los de precios.json, comercio por comercio
  const setDtoStore = (id, promos) => setDtosPropios((prev) => {
    const next = { ...prev };
    if (promos === null) delete next[id]; else next[id] = promos;
    try { localStorage.setItem(KEY_DTOS, JSON.stringify(next)); } catch (e) { setSaveErr(true); }
    return next;
  });
  const descuentosEf = mezclarDtos(descuentos, dtosPropios);

  useEffect(() => {
    if (!loaded || !stores) return;
    if (first.current) { first.current = false; return; }
    const t = setTimeout(() => {
      try {
        localStorage.setItem(KEY, JSON.stringify({ stores }));
        setSaveErr(false);
      } catch (e) { setSaveErr(true); }
    }, 300);
    return () => clearTimeout(t);
  }, [stores, loaded]);

  // Precios frescos: si el sitio publica precios.json, se aplica sobre lo guardado.
  // Falla en silencio sin conexión (o en el artefacto de Claude): quedan los últimos conocidos.
  useEffect(() => {
    if (!loaded) return;
    fetch("./precios.json", { cache: "no-store" })
      .then((r) => (r && r.ok ? r.json() : null))
      .then((data) => {
        if (data && data.prices && data.version) {
          setPriceDate(data.version);
          setStores((prev) => (prev ? applyPrices(prev, data.prices, data.version) : prev));
        }
        if (data && data.descuentos) setDescuentos(data.descuentos);
        if (data && data.carnes && data.carnes.cortes && Object.keys(data.carnes.cortes).length > 0) setCarnes(data.carnes);
      })
      .catch(() => {});
  }, [loaded]);

  // La sección que llega es la de la VISTA (conTemporada puede mostrar un ítem en otra): si el ítem no
  // está ahí, se busca en la primera sección del comercio que lo tenga
  const patchItem = (sId, secId, itId, patch) =>
    setStores((prev) => prev.map((s) => {
      if (s.id !== sId) return s;
      const tiene = (sec) => sec.items.some((it) => it.id === itId);
      const real = (s.sections.find((sec) => sec.id === secId && tiene(sec)) || s.sections.find(tiene) || {}).id;
      return {
        ...s,
        sections: s.sections.map((sec) => sec.id !== real ? sec : {
          ...sec,
          items: sec.items.map((it) => it.id !== itId ? it : { ...it, ...(typeof patch === "function" ? patch(it) : patch) }),
        }),
      };
    }));

  const resetAll = () => setStores(seedStores());

  const totalPending = stores
    ? stores.reduce((a, s) => a + s.sections.reduce((b, sec) => b + sec.items.filter((i) => !i.have).length, 0), 0)
    : 0;

  if (!loaded || !stores) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: "#F4F5F1", color: "#8A8170" }}>
        Cargando tus listas…
      </div>
    );
  }
  // Vista: lo de "A veces en stock" en plena temporada pasa a "Siempre en stock", y el ítem de
  // carnicería ("Cortes vacunos recomendados") toma el precio y la nota de la recomendación de hoy
  const vista = conCarne(conTemporada(stores, month), carnes, month);

  const tabs = [
    { id: "comprar", label: "Comprar", emoji: "🧺", badge: totalPending },
    { id: "listas", label: "Listas", emoji: "📋" },
    { id: "temporada", label: "Temporada", emoji: est.emoji },
  ];

  return (
    <div className="min-h-screen" style={{ background: "#F4F5F1", fontFamily: "-apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', sans-serif" }}>
      <header data-pegajoso className="sticky top-0 z-10" style={{ background: "rgba(244,245,241,0.93)", backdropFilter: "blur(8px)", borderBottom: "1px solid #E3E0D6" }}>
        <div className="max-w-2xl mx-auto px-4 py-3 flex items-baseline justify-between">
          <h1 className="uppercase font-bold" style={{ fontFamily: "Futura, 'Trebuchet MS', 'Century Gothic', sans-serif", fontSize: 20, letterSpacing: "0.1em", color: "#2B2620" }}>
            El Changuito
          </h1>
          <span className="text-sm" style={{ color: "#8A8170" }}>{MESES[month - 1]} · {est.name} {est.emoji}</span>
        </div>
        {saveErr ? (
          <div className="text-xs text-center py-1" style={{ background: "#FBE3E3", color: "#9B1C1C" }}>
            No se pudo guardar el último cambio. Probá de nuevo en un momento.
          </div>
        ) : null}
      </header>

      <main className="max-w-2xl mx-auto px-4 pt-4" style={{ paddingBottom: "calc(96px + env(safe-area-inset-bottom))" }}>
        {tab === "comprar" ? <ShoppingView stores={vista} month={month} patchItem={patchItem} priceDate={priceDate} descuentos={descuentosEf} carnes={carnes} /> : null}
        {tab === "listas" ? <ListsView stores={vista} month={month} patchItem={patchItem} resetAll={resetAll}
          descuentos={descuentosEf} dtosPropios={dtosPropios} setDtoStore={setDtoStore} carnes={carnes} /> : null}
        {tab === "temporada" ? <SeasonView month={month} carnes={carnes} /> : null}
      </main>

      <nav className="fixed bottom-0 left-0 right-0 z-20" style={{ background: "#FFFFFF", borderTop: "1px solid #E3E0D6", paddingBottom: "env(safe-area-inset-bottom)" }}>
        <div className="max-w-2xl mx-auto flex">
          {tabs.map((t) => (
            <button key={t.id} onClick={() => setTab(t.id)} className="flex-1 py-2 flex flex-col items-center gap-1 select-none presionable">
              <span style={{ fontSize: 20, position: "relative" }}>
                {t.emoji}
                {t.badge ? (
                  <span className="rounded-full font-bold" style={{ position: "absolute", top: -4, right: -14, background: "#D7263D", color: "#FFFFFF", fontSize: 10, padding: "0px 5px" }}>
                    {t.badge}
                  </span>
                ) : null}
              </span>
              <span className="text-xs font-semibold uppercase" style={{ color: tab === t.id ? "#2B2620" : "#A39B89", letterSpacing: "0.06em" }}>
                {t.label}
              </span>
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}

createRoot(document.getElementById("root")).render(<App />);
