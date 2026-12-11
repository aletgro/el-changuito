#!/usr/bin/env node
/* Tests del robot de precios (sin framework: node scripts/test-precios.mjs).
   Cubren parseQty, el lector de El Puente y el criterio de elegir()
   con listados simulados que copian el formato real de cada fuente. */

import assert from "node:assert/strict";
import {
  parseQty, metrosRollo, elegir, segundaOpcion, claveProducto, buscarVtex, paresDesdeVtex, ITEMS_ELPUENTE, parsearListadoElPuente,
  ITEMS_COTO, modaPrecios, promoCoto, normalCoto, paresDesdeCoto, CORTES_CARNE, ACHURAS_CARNE, elegirCorte, armarCarnes, leerSucursales, conSucursales, txtSucursales, stockLog, leerTiendasDia, disponiblesDeSimulacion, sucDeTiendas,
  ITEMS_DIETETICA, normalizarPeso, paresProductoFa, paresVariacionesFa, paresDesdeNewGarden,
  ITEMS_OTROS, paresDesdeTiendaNube, productoDePagina, dtoTransferencia, sinStockDePagina, precioDePagina, ITEMS_FARMACITY, ITEMS_PESCE, promoVtex, conDelta, mediana, VENTANA_DIAS, DESCUENTOS, opcionesElPuente,
  regexVerdu, elegirVerdura, mejorVerdura, referenciaVerdu, catCoto, esDeVerduleria, VERDU_SIMPLES, VERDU_PICKS, MC_VERDU, mcParaVerdu, aplicarMC,
} from "./actualizar-precios.mjs";

const item = (name) => ITEMS_ELPUENTE.find((i) => i.name === name);
const itemCoto = (name) => ITEMS_COTO.find((i) => i.name === name);
const itemDiet = (name) => ITEMS_DIETETICA.find((i) => i.name === name);
const corteCarne = (name) => CORTES_CARNE.find((c) => c.name === name);
const BOV = "Categorias / Frescos / Carniceria / Carnes / Bovinos";
let pasan = 0;
const test = (nombre, fn) => { // soporta tests async (llamarlos con await)
  const ok = () => { pasan++; console.log("✔ " + nombre); };
  const r = fn();
  return r && typeof r.then === "function" ? r.then(ok) : ok();
};

/* ---------- parseQty ---------- */
test("parseQty: 'x 190 g' es tamaño, no multiplicador", () => {
  assert.deepEqual(parseQty("Queso Provoleta El Puente x 190 g"), { amount: 0.19, unit: "kg" });
});
test("parseQty: 'x 220 cc' es tamaño en litros", () => {
  assert.deepEqual(parseQty("Crema de leche El Puente. Pote x 220 cc"), { amount: 0.22, unit: "l" });
});
test("parseQty: 'Fps 50 x 50 ml' es el factor de protección, no un pack de 50", () => {
  assert.deepEqual(parseQty("Protector Solar Dermaglós Emulsión Fps 50 x 50 ml"), { amount: 0.05, unit: "l" });
  assert.deepEqual(parseQty("Protector Solar VN Efecto Seco Fps 30 x 190 ml"), { amount: 0.19, unit: "l" });
  assert.deepEqual(parseQty("Protector Solar SPF 30 x 200 ml"), { amount: 0.2, unit: "l" });
  assert.deepEqual(parseQty("Protector Solar Zono en Crema Fps 15 x 200 ml"), { amount: 0.2, unit: "l" }); // ni "5 x 200 ml" desde el segundo dígito
  assert.deepEqual(parseQty("Protector Solar Rayito de Sol Fps 65 x 90 g"), { amount: 0.09, unit: "kg" });
});
test("parseQty: pack 'N x tamaño' multiplica", () => {
  assert.deepEqual(parseQty("Papel Higiénico 4 x 30 Mts"), { amount: 120, unit: "m" });
});
test("parseQty: 'x 3' sin unidad sigue siendo multiplicador", () => {
  assert.deepEqual(parseQty("Esponja multiuso x 3"), { amount: 3, unit: "un" });
});

/* ---------- Lector de El Puente (formato real del endpoint /productos/get/N) ---------- */
const FRAGMENTO = `
<div class="col-sm-6 col-md-6">		<div class="block ">
			<span class="float-left" style="font-weight:400;"><span>Cremoso El Puente. Valor por kg por horma (aprox. 4 kg)</span></span>
			<span class="float-right" style="font-weight:400;">$10.500,00            </span>
		</div>		<div class="block border-bottom">
			<span class="float-left" style="font-weight:400;"><span>Cremoso El Puente. Valor por kg fraccionado</span></span>
			<span class="float-right" style="font-weight:400;">$10.500,00            </span>
		</div>		<div class="block ">
			<span class="float-left" style="font-weight:400;"><span>Queso Provoleta El Puente x 190 g</span></span>
			<span class="float-right" style="font-weight:400;">$6.000,00            </span>
		</div></div>`;

test("parsearListadoElPuente: extrae pares nombre/precio del fragmento AJAX", () => {
  const pares = parsearListadoElPuente(FRAGMENTO);
  assert.equal(pares.length, 3);
  assert.deepEqual(pares[0], { nombre: "Cremoso El Puente. Valor por kg por horma (aprox. 4 kg)", precio: 10500, lista: 10500 });
  assert.equal(pares[2].precio, 6000);
});

/* ---------- Criterio de elegir() sobre el listado de El Puente ---------- */
const C = (nombre, precio) => ({ nombre, precio, lista: precio });

test("Solo marca El Puente: el D70 más barato queda afuera", () => {
  const el = elegir(item("Fundente"), [
    C("Cremoso D70. Valor por kg fraccionado", 8000),
    C("Cremoso El Puente. Valor por kg fraccionado", 10500),
  ]);
  assert.equal(el.p, Math.round(10500 * 0.8));
  assert.match(el.n, /El Puente/);
});

test("Fundente: 'por kg por horma (aprox. 4 kg)' NO se divide por 4 (es precio por kg)", () => {
  // Si se parseara "4 kg" como tamaño, la horma daría $2.625/kg y ganaría siempre
  const el = elegir(item("Fundente"), [
    C("Cremoso El Puente. Valor por kg por horma (aprox. 4 kg)", 10500),
    C("Cremoso ficticio El Puente por kg fraccionado", 9000),
  ]);
  assert.equal(el.p, Math.round(9000 * 0.8));
});

test("Fundente: compra de ~800 g, solo líneas fraccionado", () => {
  const el = elegir(item("Fundente"), [
    C("Cremoso El Puente. Valor por kg por horma (aprox. 4 kg)", 9000),
    C("Cremoso El Puente. Valor por kg fraccionado", 10500),
  ]);
  assert.equal(el.p, Math.round(10500 * 0.8));
  assert.match(el.n, /^800 g de /);
});

test("Pizza: solo mozzarella, aunque el cremoso hilado esté más barato", () => {
  const el = elegir(item("Pizza"), [
    C("Cremoso pizzero hilado El Puente. Valor por kg fraccionado", 15750),
    C("Mozzarella El Puente en cilindro por kg fraccionado", 15990),
  ]);
  assert.equal(el.p, Math.round(15990 * 0.4));
  assert.match(el.n, /Mozzarella/);
});

test("Queso para rayar: acepta la abreviatura 'fracc.'", () => {
  const el = elegir(item("Queso para rayar"), [
    C("Sardo El Puente por kg fracc.", 29100),
    C("Sardo El Puente por kg por horma (aprox. 3 kg)", 21900),
  ]);
  assert.equal(el.p, Math.round(29100 * 0.3));
});

test("Provoletta: piezas de 190 g → redondea a 2 para cubrir 300 g", () => {
  const el = elegir(item("Provoletta"), [C("Queso Provoleta El Puente x 190 g", 6000)]);
  assert.equal(el.p, 12000);
  assert.match(el.n, /^2× /);
});

test("Crema: gana el pote más barato POR LITRO (hoy el de 330 cc), no el más chico", () => {
  const el = elegir(item("Crema"), [
    C("Crema de leche El Puente. Pote x 220 cc", 2560), // $11.636/L
    C("Crema de leche El Puente. Pote x 330 cc", 3760), // $11.394/L ← gana
    C("Crema de leche El Puente. Balde por 4,5 kg", 43700),
    C("Queso Crema El Punte x 400 grs", 4300),
  ]);
  assert.equal(el.p, 2 * 3760);
  assert.match(el.n, /330 cc/);
  assert.match(el.n, /\/L$/);
});

test("Crema: si el de 220 cc vuelve a estar más barato por litro, gana el de 220", () => {
  const el = elegir(item("Crema"), [
    C("Crema de leche El Puente. Pote x 220 cc", 2400), // $10.909/L ← gana
    C("Crema de leche El Puente. Pote x 330 cc", 3760), // $11.394/L
  ]);
  assert.equal(el.p, 2 * 2400);
  assert.match(el.n, /220 cc/);
});

test("Leche: solo entera El Puente; ni descremada ni bricks de otra marca", () => {
  const el = elegir(item("Leche"), [
    C("Leche entera La Serenisima UAT 3% x 200 cc", 1500),
    C("Leche descremada El Puente. Sachet por 1 l", 1200),
    C("Leche entera El Puente. Sachet por 1 l", 1600),
  ]);
  assert.equal(el.p, 2 * 1600);
  assert.match(el.n, /entera El Puente/);
});

/* ---------- COTO ---------- */
test("parseQty: unidades de COTO 'Paq 1 Kgm' y '750 Grm'", () => {
  assert.deepEqual(parseQty("Harina Para Masa Madre Chacabuco Paq 1 Kgm"), { amount: 1, unit: "kg" });
  assert.deepEqual(parseQty("Harina Integral + Semillas Chacabuco Paq 750 Grm"), { amount: 0.75, unit: "kg" });
});

test("modaPrecios: gana el precio más repetido entre sucursales, no el outlier", () => {
  assert.equal(modaPrecios([1039, 1039, 9.19, 989, 1039]), 1039);
  assert.equal(modaPrecios([989, 1039]), 989); // empate → el más barato
  assert.equal(modaPrecios([]), null);
});

test("promoCoto: lee las ofertas de discounts[] (directas y 'llevando N')", () => {
  assert.deepEqual(promoCoto({ discountText: "15%Dto", discountPrice: "$14956.60", takingText: null }, 17596), { precio: 14956.6, txt: null });
  assert.deepEqual(promoCoto({ discountText: "25%Dto", discountPrice: "$3298.81", takingText: "Llevando 3" }, 4399), { precio: 3298.81, txt: "-25% llevando 3" });
  assert.deepEqual(promoCoto({ discountText: "2x1", discountPrice: "$3999.50", takingText: "Llevando 2" }, 7999), { precio: 3999.5, txt: "2x1 llevando 2" });
  assert.deepEqual(promoCoto({ discountText: "20%Dto", discountPrice: null, takingText: null }, 1000), { precio: 800, txt: null }); // sin precio: se calcula
  assert.equal(promoCoto(null, 1000), null);
  assert.equal(promoCoto({ discountText: "Precio Contado", discountPrice: "$1000" }, 1000), null); // no es rebaja
});

test("paresDesdeCoto: la oferta directa reemplaza el precio; 'llevando N' suma un candidato aparte", () => {
  const pares = paresDesdeCoto({ response: { results: [
    { value: "Pollo Entero Fresco X Uni (4 Kg) Refrigerado", data: { price: [{ store: "200", listPrice: 17596 }], discounts: [{ discountText: "15%Dto", discountPrice: "$14956.60", takingText: null }] } },
    { value: "Pollo Congelado X Kg", data: { price: [{ store: "200", listPrice: 4399 }], discounts: [{ discountText: "25%Dto", discountPrice: "$3298.81", takingText: "Llevando 3" }] } },
  ] } });
  assert.deepEqual(pares, [
    { nombre: "Pollo Entero Fresco X Uni (4 Kg) Refrigerado", precio: 14956.6, lista: 17596 },
    { nombre: "Pollo Congelado X Kg", precio: 4399, lista: 4399 },
    { nombre: "Pollo Congelado X Kg · -25% llevando 3", precio: 3298.81, lista: 4399 },
  ]);
});

test("Pollo entero: con la oferta de COTO la nota muestra la rebaja y el $/kg efectivo", () => {
  const el = elegir(itemCoto("Pollo entero"), [{ nombre: "Pollo Entero Fresco X Uni (4 Kg) Refrigerado", precio: 14956.6, lista: 17596 }]);
  assert.equal(el.p, 14957);
  assert.match(el.n, /oferta -15%/);
  assert.match(el.n, /\$3\.739\/kg/);
});

test("paresDesdeCoto: listPrice por sucursal con respaldo formatPrice; sin precio se descarta", () => {
  const pares = paresDesdeCoto({ response: { results: [
    { value: "Falda X KG", data: { price: [{ store: "220", listPrice: 7699 }, { store: "060", listPrice: 5549 }, { store: "065", listPrice: 7699 }] } },
    { value: "Marucha X KG", data: { price: [{ store: "220", listPrice: null, formatPrice: 10999 }] } },
    { value: "Sin precio X KG", data: { price: [] } },
  ] } });
  assert.deepEqual(pares, [
    { nombre: "Falda X KG", precio: 7699, lista: 7699 },
    { nombre: "Marucha X KG", precio: 10999, lista: 10999 },
  ]);
});

test("paresDesdeCoto: arma la URL de la página del producto y descarta los SKUs fantasma (sin sucursales)", () => {
  const pares = paresDesdeCoto({ response: { results: [
    { value: "Cebolla A Granel X Kg", data: { url: "_/R-00000602-00000602-200", store_availability: ["090", "200"], price: [{ store: "090", listPrice: 2499 }, { store: "200", listPrice: 2499 }] } },
    // con precio en todas las sucursales pero disponible en NINGUNA: no está en el sitio ni en la góndola
    { value: "Cebolla Premium Xkg 1 Kgm", data: { url: "_/R-00012711-00012711-200", store_availability: [], price: [{ store: "090", listPrice: 999 }] } },
    { value: "Cebolla Roja Bolsa X 1 Kgm", data: { url: "_/R-00010991-00010991-200", store_availability: [], price: [{ store: "090", listPrice: 299 }] } },
    // la oferta "llevando N" hereda la misma página; sin campo store_availability no se filtra
    { value: "Sémola Bonalma 500 Grm", data: { url: "_/R-00512345-00512345-200", price: [{ store: "090", listPrice: 3580 }], discounts: [{ discountText: "2x1", discountPrice: "$1790.00", takingText: "Llevando 2" }] } },
  ] } });
  assert.deepEqual(pares, [
    // formato del sitio: /productos/<slug del nombre>/_/R-… (sin tilde, con guion final como lo arma COTO)
    { nombre: "Cebolla A Granel X Kg", precio: 2499, lista: 2499, url: "https://www.coto.com.ar/productos/cebolla-a-granel-x-kg-/_/R-00000602-00000602-200" },
    { nombre: "Sémola Bonalma 500 Grm", precio: 3580, lista: 3580, url: "https://www.coto.com.ar/productos/semola-bonalma-500-grm-/_/R-00512345-00512345-200" },
    { nombre: "Sémola Bonalma 500 Grm · 2x1 llevando 2", precio: 1790, lista: 3580, url: "https://www.coto.com.ar/productos/semola-bonalma-500-grm-/_/R-00512345-00512345-200" },
  ]);
});

test("elegir(): el ganador conserva la url de su página (y no inventa una si el candidato no la trae)", () => {
  const con = elegir(itemCoto("Sémola"), [
    { nombre: "Sémola De Trigo Pureza 500g", precio: 2030, lista: 2030, url: "https://www.coto.com.ar/productos/_/R-00000001-00000001-200" },
    { nombre: "Semola Bonalma 500 Grm", precio: 3580, lista: 3580, url: "https://www.coto.com.ar/productos/_/R-00000002-00000002-200" },
  ]);
  assert.equal(con.url, "https://www.coto.com.ar/productos/_/R-00000001-00000001-200");
  const sin = elegir(itemCoto("Sémola"), [{ nombre: "Sémola De Trigo Pureza 500g", precio: 2030, lista: 2030 }]);
  assert.equal("url" in sin, false);
});

test("Carnicería: cada corte lleva el link a su página (y si no hay, no viaja el campo)", () => {
  const U = (n) => `https://www.coto.com.ar/productos/_/R-${n}-${n}-200`;
  const roast = elegirCorte(corteCarne("Roast beef"), [{ nombre: "Roast Beef Estancias Coto X KG", precio: 13299, lista: 13299, cat: BOV, url: U("00000010") }]);
  assert.equal(roast.url, U("00000010"));
  assert.equal("url" in elegirCorte(corteCarne("Falda"), [{ nombre: "Falda X KG", precio: 7699, lista: 7699, cat: BOV }]), false);
});

const HARINAS = [
  { nombre: "Harina De Trigo CHACABUCO 000 Paquete 1 Kg", precio: 1039, lista: 1039 },
  { nombre: "Harina De Trigo CHACABUCO 0000 Paquete 1 Kg", precio: 1369, lista: 1369 },
  { nombre: "Harina De Trigo CHACABUCO Leudante Paquete 1 Kg", precio: 1579, lista: 1579 },
  { nombre: "Harina Para Masa Madre Chacabuco Paq 1 Kgm", precio: 1999, lista: 1999 },
  { nombre: "Harina Trigo 00 Chacabuco 1kg", precio: 2649, lista: 2649 },
  { nombre: "Harina Integral Fina CHACABUCO Paq 1 Kgm", precio: 1699, lista: 1699 },
  { nombre: "Harina Integral + Semillas Chacabuco Paq 750 Grm", precio: 2129, lista: 2129 },
  { nombre: "Premezcla Blend Masa Madre Chacabuco 400g", precio: 3599, lista: 3599 },
];

test("Harinas: 000, 0000 y 00 no se pisan entre sí", () => {
  assert.match(elegir(itemCoto("Harina 000"), HARINAS).n, /CHACABUCO 000 /);
  assert.equal(elegir(itemCoto("Harina 000"), HARINAS).p, 1039);
  assert.match(elegir(itemCoto("Harina 0000"), HARINAS).n, /CHACABUCO 0000 /);
  assert.equal(elegir(itemCoto("Harina 0000"), HARINAS).p, 1369);
});

test("Harinas de fuerza: W300 = 'Masa Madre' y Napolitana = '00' (identificadas por foto)", () => {
  assert.match(elegir(itemCoto("Harina 000 de fuerza"), HARINAS).n, /Masa Madre/);
  assert.match(elegir(itemCoto("Harina 0000 de fuerza"), HARINAS).n, /Trigo 00 /);
});

test("Harina integral: rechaza la de semillas y elige la integral fina", () => {
  const el = elegir(itemCoto("Harina integral"), HARINAS);
  assert.match(el.n, /Integral Fina/);
});

test("Caballa en lata: manda Ciudad del Lago aunque otra lata sea más barata, y la nota avisa cuál sigue en precio", () => {
  const CONS = "Categorias / Almacén / Conservas / Conservas de Pescado";
  const U = (n) => `https://www.coto.com.ar/productos/x-/_/R-${n}-${n}-200`;
  const cand = [
    { nombre: "Caballa Al Natural La Campagnola Lat 300 Grm", precio: 4512, lista: 4512, cat: CONS, url: U(1) },   // más barata por lata, $15.040/kg
    { nombre: "Caballa Ciudad del Lago en Agua y Aceite 425g", precio: 4799, lista: 4799, cat: CONS, url: U(2) },  // ← manda, y encima $11.292/kg
    { nombre: "Caballa Natural Gomes Da Costa 380 Gr", precio: 6549, lista: 6549, cat: CONS, url: U(3) },
    { nombre: "Caballa En Aceite Gomes Da Costa 380 Gr", precio: 6549, lista: 6549, cat: CONS, url: U(4) },        // en aceite: afuera
    { nombre: "Caballa Al Natural La Campagnola Lat 300 Grm", precio: 1, lista: 1, cat: "Categorias / Congelados" }, // otra sección: afuera
  ];
  const el = elegir(itemCoto("Caballa en lata"), cand);
  assert.equal(el.p, 4799);
  assert.equal(el.n, "Caballa Ciudad del Lago en Agua y Aceite 425g · $11.292/kg · si no hay: Caballa Al Natural La Campagnola Lat 300 Grm $4.512 ($15.040/kg, +33%)");
  assert.deepEqual(el.urls, [{ url: U(2) }, { n: "la que sigue", url: U(1) }]);
  // sin Ciudad del Lago en el catálogo: la que sigue en precio POR KILO, sin nota de reemplazo
  const sinCDL = elegir(itemCoto("Caballa en lata"), cand.filter((c) => !/ciudad del lago/i.test(c.nombre)));
  assert.equal(sinCDL.p, 4512);
  assert.equal(sinCDL.n, "Caballa Al Natural La Campagnola Lat 300 Grm · $15.040/kg");
  assert.equal("urls" in sinCDL, false);
  assert.equal(segundaOpcion(itemCoto("Caballa en lata"), cand, el), null); // con `manda` la nota ya dice cuál sigue
});

/* ---------- La que sigue en precio (alt, pedido 11/12/2026) ---------- */
test("claveProducto: el mismo producto en otro tamaño o con promo da la misma clave", () => {
  assert.equal(claveProducto("Aceite de Girasol Natura 900 Ml."), claveProducto("Aceite de Girasol Natura 1,5 Lt · 2x1 llevando 2"));
  assert.equal(claveProducto("Rollo de Cocina 120 Paños 2 Ud."), claveProducto("Rollo de Cocina 60 Paños 3 Ud"));
  assert.notEqual(claveProducto("Aceite de Girasol Natura 900 Ml."), claveProducto("Aceite de Girasol Cocinero 900 Ml."));
  assert.equal(claveProducto("Aceite de Girasol Cañuelas 1 L"), "aceite de girasol canuelas"); // sin tildes ni eñes
});

test("segundaOpcion: OTRO producto (ni la misma página con promo ni otro tamaño), por el mismo criterio, con % contra la ganadora", () => {
  const aceite = { name: "Aceite de girasol", unit: "un", qty: 1, comparaPor: "l", must: [/aceite/i, /girasol/i], reject: [/spray/i] };
  const U = (n) => `https://diaonline.supermercadosdia.com.ar/${n}/p`;
  const cand = [
    { nombre: "Aceite de Girasol Cocinero 1,5 Lt", precio: 3600, lista: 3600, url: U("cocinero-15") },                       // $2.400/L
    { nombre: "Aceite de Girasol Cocinero 1,5 Lt · 2x1 llevando 2", precio: 1800, lista: 3600, url: U("cocinero-15") },     // ← gana: $1.200/L
    { nombre: "Aceite de Girasol Cocinero 900 Ml", precio: 1440, lista: 1440, url: U("cocinero-900") },                    // mismo producto, otro tamaño: $1.600/L
    { nombre: "Aceite de Girasol Natura 900 Ml", precio: 1620, lista: 1620, url: U("natura-900") },                        // ← la que sigue: $1.800/L
    { nombre: "Aceite de Girasol Cañuelas 1 L", precio: 2100, lista: 2100, url: U("canuelas-1") },
  ];
  const el = elegir(aceite, cand);
  assert.equal(el.url, U("cocinero-15"));
  assert.deepEqual(segundaOpcion(aceite, cand, el), { p: 1620, n: "Aceite de Girasol Natura 900 Ml · $1.800/L", url: U("natura-900"), dif: 50 }); // +50 % por litro
  // sin otro producto que cumpla: no hay segunda
  assert.equal(segundaOpcion(aceite, cand.slice(0, 3), elegir(aceite, cand.slice(0, 3))), null);
  assert.equal(segundaOpcion(aceite, cand, null), null);
  // elegir() no cambia para el resto del robot (vc solo con { valor: true })
  assert.equal("vc" in el, false);
});

test("segundaOpcion: sin `comparaPor` compara el paquete; la marca preferida no se cuela en la nota; COTO trae su stock por sucursal", () => {
  const yerba = { name: "Yerba", unit: "kg", qty: 1, must: [/yerba/i], reject: [], marca: { re: /playadito/i, nombre: "Playadito" } };
  const U = (n) => `https://www.coto.com.ar/productos/${n}-/_/R-${n}-${n}-200`;
  const cand = [
    { nombre: "Yerba Mate Taragui 1 Kg", precio: 4000, lista: 4000, url: U(1), suc: [1] },
    { nombre: "Yerba Mate Union 500 Gr", precio: 2300, lista: 2300, url: U(2), suc: [] },     // 2× = $4.600
    { nombre: "Yerba Mate Playadito 1 Kg", precio: 5200, lista: 5200, url: U(3), suc: [1, 2] },
  ];
  const el = elegir(yerba, cand);
  assert.match(el.n, /Playadito/);
  assert.deepEqual(segundaOpcion(yerba, cand, el), { p: 4600, n: "2× Yerba Mate Union 500 Gr", url: U(2), dif: 15, suc: [] });
});

test("Champiñones en lata: UNA lata, la más barata POR KILO, y la nota compara siempre con la mejor de enteros (también por kilo)", () => {
  const CONS = "Categorias / Almacén / Conservas / Conservas Vegetal / Champignon";
  const U = (n) => `https://www.coto.com.ar/productos/x-/_/R-${n}-${n}-200`;
  const cand = [
    { nombre: "Champignon En Trozos CIUDAD DEL LAGO Lata 400 Gr", precio: 2277, lista: 2277, cat: CONS, url: U(1) }, // $5.693/kg ← gana
    { nombre: "Champignon Enteros Bahia 184 Grm", precio: 2450, lista: 2450, cat: CONS, url: U(2) },                // más barata que la de 400 por lata, pero $13.315/kg
    { nombre: "Champignon Enteros CIUDAD DEL LAGO Lata 400 Gr", precio: 2999, lista: 2999, cat: CONS, url: U(3) },   // $7.498/kg ← la referencia de enteros
    { nombre: "Champignon En Trozos Inca 350g", precio: 3435, lista: 3435, cat: CONS, url: U(4) },
    { nombre: "Champignon Blanco Laminado PORTO X 200 Gr", precio: 999, lista: 999, cat: "Categorias / Frescos / Frutas y Verduras / Champignones" }, // fresco: otra sección
    { nombre: "Salsa De Champignones Alicante Sob 35 Grm", precio: 2127, lista: 2127, cat: "Categorias / Almacén / Especias / Salsas en Polvo" },
  ];
  const el = elegir(itemCoto("Champiñones en lata"), cand);
  assert.equal(el.p, 2277);
  assert.equal(el.n, "Champignon En Trozos CIUDAD DEL LAGO Lata 400 Gr · $5.693/kg · enteros $2.999 ($7.498/kg, +32%)");
  assert.deepEqual(el.urls, [{ url: U(1) }, { n: "enteros", url: U(3) }]); // dos links: la elegida y la de enteros
  // si la de enteros es la más barata por kilo, gana ella y no hace falta comparar
  const soloEnteros = elegir(itemCoto("Champiñones en lata"), [cand[2], { ...cand[0], precio: 3500 }]);
  assert.equal(soloEnteros.n, "Champignon Enteros CIUDAD DEL LAGO Lata 400 Gr · $7.498/kg");
  assert.equal("urls" in soloEnteros, false);
  // sin categoría (otra fuente) no entra: la sección es obligatoria para este ítem
  assert.equal(elegir(itemCoto("Champiñones en lata"), [{ ...cand[0], cat: undefined }]), null);
});

test("Marca preferida sin comparaPor: sigue comparando el paquete, como Agua Glaciar y Yerba Playadito", () => {
  const el = elegir({ name: "x", unit: "kg", qty: 1, marca: { re: /playadito/i, nombre: "Playadito" }, must: [/yerba/i], reject: [] }, [
    { nombre: "Yerba Mate Dia 1 Kg", precio: 3000, lista: 3000 },
    { nombre: "Yerba Playadito 1 Kg", precio: 3600, lista: 3600 },
  ]);
  assert.equal(el.n, "Yerba Mate Dia 1 Kg · Playadito $3.600 (+20%)");
});

test("Sémola: solo Pureza o Bonalma; ni fideos de sémola ni la marca COTO aunque esté en 2x1", () => {
  const el = elegir(itemCoto("Sémola"), [
    { nombre: "Fid.Semola De Trig Spaghetti Arcor Paq 500 Grm", precio: 1485, lista: 1485 },
    { nombre: "Sémola COTO Bolsa 400 Gr · 2x1 llevando 2", precio: 745, lista: 1490 },
    { nombre: "Sémola De Trigo Pureza 500g", precio: 2030, lista: 2030 },
    { nombre: "Semola Bonalma 500 Grm", precio: 3580, lista: 3580 },
  ]);
  assert.equal(el.p, 2030);
  assert.match(el.n, /Pureza/);
});

/* ---------- Carnicería: todos los cortes, para la recomendación por comida (05/12/2026) ---------- */
test("normalCoto: lee el precio normal de 'Precio Contado: $…' solo si es mayor que el de hoy", () => {
  assert.equal(normalCoto([{ discountText: null, discountPrice: "$11599.00", regularPriceText: "Precio Contado: $12999" }], 11599), 12999);
  assert.equal(normalCoto([{ regularPriceText: "Precio Contado: $12.999,00" }], 11599), 12999);
  assert.equal(normalCoto([{ regularPriceText: "Precio Contado: $21999.00" }], 15990), 21999);
  assert.equal(normalCoto([{ regularPriceText: "Precio Contado: $11599" }], 11599), null); // sin rebaja
  assert.equal(normalCoto([], 11599), null);
  assert.equal(normalCoto(undefined, 11599), null);
});

test("paresDesdeCoto: la rebaja de carnicería ya viene en listPrice y el candidato lleva `normal`", () => {
  const pares = paresDesdeCoto({ response: { results: [
    { value: "Marucha X KG", data: { url: "_/R-00043060-00043060-200", store_availability: ["185"], product_weighable: 1,
      price: [{ store: "185", listPrice: 11599, saleImage2: "NoAcumulable.png" }, { store: "078", listPrice: 11599 }, { store: "090", listPrice: 9199 }],
      discounts: [{ takingText: null, discountText: null, discountPrice: "$11599.00", regularPriceText: "Precio Contado: $12999" }],
      groups: [{ display_name: "Bovinos", path_list: [{ display_name: "Categorias" }, { display_name: "Frescos" }, { display_name: "Carniceria" }, { display_name: "Carnes" }] }] } },
    { value: "Arañita X KG", data: { url: "_/R-00042660-00042660-200", store_availability: ["185"], product_weighable: 1, price: [{ store: "185", listPrice: 17899 }], discounts: [],
      groups: [{ display_name: "Bovinos", path_list: [{ display_name: "Carniceria" }] }] } },
  ] } });
  assert.equal(pares.length, 2);
  assert.equal(pares[0].precio, 11599); // la moda entre sucursales
  assert.equal(pares[0].normal, 12999);
  assert.equal("normal" in pares[1], false);
  const el = elegirCorte(corteCarne("Marucha"), pares);
  assert.deepEqual(el, { p: 11599, n: "Marucha", pn: 12999, url: "https://www.coto.com.ar/productos/marucha-x-kg-/_/R-00043060-00043060-200" });
  assert.deepEqual(Object.keys(elegirCorte(corteCarne("Arañita"), pares)).sort(), ["n", "p", "url"]); // sin rebaja no viaja `pn`
});

test("elegirCorte: el más barato por kilo, solo de Bovinos, sin elaborados ni promos 'llevando N'", () => {
  const cand = [
    { nombre: "Roast Beef Estancias Coto X KG", precio: 13299, lista: 13299, cat: BOV },
    { nombre: "Empanadas De Roast Beef X6 Empanadas Zen 600g", precio: 3875, lista: 3875, cat: "Categorias / Congelados" },
    { nombre: "Roast Beef Braseado X KG", precio: 9000, lista: 9000, cat: BOV },
    { nombre: "Roast Beef X KG · 2x1 llevando 2", precio: 6650, lista: 13299, cat: BOV },
    { nombre: "Roast Beef Feedlot X KG", precio: 15999, lista: 15999 }, // sin categoría: afuera
  ];
  assert.deepEqual(elegirCorte(corteCarne("Roast beef"), cand), { p: 13299, n: "Roast Beef Estancias Coto" });
  assert.equal(elegirCorte(corteCarne("Roast beef"), []), null);
});

test("elegirCorte: no confunde cortes de nombre parecido (cuadril/colita/picaña, nalga/tapa, lomo/bola, peceto/cerdo, vacío)", () => {
  const cand = [
    { nombre: "Colita De Cuadril Estancias Coto X KG", precio: 20499, cat: BOV },
    { nombre: "Tapa De Cuadril X KG", precio: 19000, cat: BOV },
    { nombre: "Picanha Estancias Coto X KG", precio: 19999, cat: BOV },
    { nombre: "Cuadril Selección X KG", precio: 18499, cat: BOV },
    { nombre: "Tapa De Nalga Estancias Coto X KG", precio: 15499, cat: BOV },
    { nombre: "Nalga Estancias Coto X KG", precio: 19499, cat: BOV },
    { nombre: "Bola De Lomo Estancias Coto X KG", precio: 17499, cat: BOV },
    { nombre: "Bife Con Lomo Estancias Coto X KG", precio: 17499, cat: BOV },
    { nombre: "Lomo Medallon X KG", precio: 20000, cat: BOV },
    { nombre: "Lomo Estancias Coto X KG", precio: 25499, cat: BOV },
    { nombre: "Peceto De Cerdo X KG", precio: 10000, cat: "Categorias / Frescos / Carniceria / Carnes / Porcinos" },
    { nombre: "Peceto Feteado X KG", precio: 19000, cat: BOV },
    { nombre: "Peceto Estancias Coto X KG", precio: 20999, cat: BOV },
    { nombre: "Picanha Envasado Al Vacío (Peso Aproximado De La Unidad 1,440kg) X Kg", precio: 9000, cat: BOV },
    { nombre: "Vacío Del Centro Estancias Coto X KG", precio: 18499, cat: BOV },
    { nombre: "Asado (peso Aproximado De La Unidad 2.170 Kg) X KG", precio: 9000, cat: BOV },
    { nombre: "Asado Del Medio Estancias Coto X KG", precio: 12999, cat: BOV },
  ];
  const p = (nombre) => elegirCorte(corteCarne(nombre), cand).p;
  assert.equal(p("Cuadril"), 18499);
  assert.equal(p("Colita de cuadril"), 20499);
  assert.equal(p("Tapa de cuadril (picaña)"), 9000); // la envasada también es picaña: gana la más barata por kilo
  assert.equal(p("Nalga"), 19499);
  assert.equal(p("Tapa de nalga"), 15499);
  assert.equal(p("Lomo"), 25499);
  assert.equal(p("Bola de lomo"), 17499);
  assert.equal(p("Bife con lomo (T-bone)"), 17499);
  assert.equal(p("Peceto"), 20999);
  assert.equal(p("Vacío"), 18499);
  assert.equal(p("Asado de tira"), 12999);
});

test("elegirCorte: una oferta directa (15%Dto) también deja el precio normal en `pn`", () => {
  const el = elegirCorte(corteCarne("Osobuco"), [{ nombre: "Osobuco De Garron X KG", precio: 8414, lista: 9899, cat: BOV, online: true }]);
  assert.deepEqual(el, { p: 8414, n: "Osobuco De Garron", pn: 9899, online: true });
});

test("armarCarnes: con error de red el corte conserva lo anterior; sin match, sale; si no se leyó nada, queda todo lo previo", () => {
  const previo = { f: "04/12/2026", cortes: { "Falda": { p: 6999, n: "Falda" }, "Osobuco": { p: 9899, n: "Osobuco De Garron" }, "Marucha": { p: 12999, n: "Marucha" } } };
  const hoy = armarCarnes([["Falda", { p: 7200, n: "Falda" }, false], ["Osobuco", null, true], ["Marucha", null, false]], previo, "05/12/2026");
  // `l` = última lectura buena: hoy lo leído; lo conservado, la fecha de la foto anterior si no tenía
  assert.deepEqual(hoy, { f: "05/12/2026", cortes: { "Falda": { p: 7200, n: "Falda", l: "05/12/2026" }, "Osobuco": { p: 9899, n: "Osobuco De Garron", l: "04/12/2026" } } });
  assert.equal(armarCarnes([["Falda", null, true]], previo, "05/12/2026"), previo);
  assert.equal(armarCarnes([], undefined, "05/12/2026"), null);
});

test("CORTES_CARNE: los nombres son los cortes de las tablas de la app (src/carnes.js), sin faltantes ni sobrantes", async () => {
  const { COMIDAS, CALDO, CARNES_SNAPSHOT } = await import("../src/carnes.js");
  const enTablas = [...new Set([...COMIDAS, CALDO].flatMap((c) => c.filas.map((f) => f[0])))].sort(); // + hueso, espinazo y chiquizuela (solo caldo)
  assert.deepEqual(CORTES_CARNE.map((c) => c.name).sort(), enTablas);
  assert.deepEqual(Object.keys(CARNES_SNAPSHOT.cortes).sort(), enTablas);
});

test("Hueso, Espinazo y Chiquizuela (solo para «Caldo y fondo»): por kilo, de Bovinos, con su precio normal si están rebajados", () => {
  const BOV = "Categorias / Frescos / Carniceria / Carnes / Bovinos";
  const cand = [
    { nombre: "Hueso X KG", precio: 3999, lista: 3999, normal: 4499, cat: BOV, pesable: true },
    { nombre: "Carré De Cerdo Sin Hueso X KG", precio: 1000, lista: 1000, cat: "Categorias / Frescos / Carniceria / Carnes / Porcinos", pesable: true },
    { nombre: "Bife Ancho Con Hueso X KG", precio: 2000, lista: 2000, cat: BOV, pesable: true },   // no empieza con «hueso»
    { nombre: "Espinazo X KG", precio: 3499, lista: 3499, normal: 3990, cat: BOV, pesable: true },
    { nombre: "Chiquizuela X KG", precio: 6499, lista: 6499, cat: BOV, pesable: true },
    { nombre: "Chinchulin X Kg", precio: 6500, lista: 6500, cat: "Categorias / Frescos / Carniceria / Carnes / Menudencias", pesable: true },
  ];
  assert.deepEqual(elegirCorte(corteCarne("Hueso"), cand), { p: 3999, n: "Hueso", pn: 4499 });
  assert.deepEqual(elegirCorte(corteCarne("Espinazo"), cand), { p: 3499, n: "Espinazo", pn: 3990 });
  assert.deepEqual(elegirCorte(corteCarne("Chiquizuela"), cand), { p: 6499, n: "Chiquizuela" });
  assert.equal(elegirCorte(corteCarne("Hueso"), cand.slice(1)), null); // sin el hueso suelto no vale ningún «con hueso»
});

test("Pollo entero: SOLO refrigerado al mejor $/kg; congelado y elaborados afuera", () => {
  const el = elegir(itemCoto("Pollo entero"), [
    { nombre: "Pollo Congelado X Kg", precio: 4399, lista: 4399 },
    { nombre: "Pollo Entero Fresco X Uni (4 Kg) Refrigerado", precio: 17596, lista: 17596 }, // $4.399/kg
    { nombre: "Pollo Al Spiedo X Kg", precio: 14990, lista: 14990 },
    { nombre: "Pollo Relleno X Kg", precio: 14999, lista: 14999 },
  ]);
  assert.equal(el.p, 17596);
  assert.match(el.n, /Refrigerado/);
  assert.match(el.n, /\$4\.399\/kg/);
});

/* ---------- Sucursales de COTO (COTO_SUCURSALES, 05/12/2026) ----------
   Los códigos de estos tests son inventados. En la SALIDA del robot nunca va un código: todo se
   nombra por la posición en la lista (sucursal 1, sucursal 2…). */
test("leerSucursales: acepta comas, espacios y saltos; completa con ceros a 3 dígitos; vacío = sin lista", () => {
  assert.deepEqual(leerSucursales("501, 78  603;501\n9"), ["501", "078", "603", "009"]);
  // con corchetes o comillas, como una lista, también vale: solo cuentan los números
  assert.deepEqual(leerSucursales("[501, 78]"), ["501", "078"]);
  assert.deepEqual(leerSucursales('["501","78"]'), ["501", "078"]);
  assert.deepEqual(leerSucursales(" 501,78 "), ["501", "078"]);
  assert.deepEqual(leerSucursales(""), []);
  assert.deepEqual(leerSucursales("[]"), []);
  assert.deepEqual(leerSucursales(undefined), []);
});

const bovinos = [{ display_name: "Bovinos", path_list: [{ display_name: "Carniceria" }] }];
const CATALOGO_SUC = { response: { results: [
  { value: "Marucha X KG", data: { url: "_/R-1-1-200", store_availability: ["056", "501"], product_weighable: 1, price: [{ store: "501", listPrice: 11599 }], discounts: [], groups: bovinos } },
  { value: "Marucha Feedlot X KG", data: { url: "_/R-2-2-200", store_availability: ["603"], product_weighable: 1, price: [{ store: "603", listPrice: 9999 }], discounts: [], groups: bovinos } },
  { value: "Arañita X KG", data: { url: "_/R-3-3-200", store_availability: ["603"], product_weighable: 1, price: [{ store: "603", listPrice: 17899 }], discounts: [], groups: bovinos } },
  { value: "Falda X KG", data: { url: "_/R-4-4-200", product_weighable: 1, price: [{ store: "603", listPrice: 6999 }], discounts: [], groups: bovinos } },
  { value: "Osobuco De Garron X KG", data: { url: "_/R-5-5-200", store_availability: ["501", "702"], product_weighable: 1, price: [{ store: "501", listPrice: 9899 }], discounts: [], groups: bovinos } },
] } };

test("Sucursales: con la lista vacía nada cambia (ningún candidato lleva `suc`)", () => {
  const pares = paresDesdeCoto(CATALOGO_SUC, []);
  assert.equal(pares.some((c) => "sinStock" in c || "suc" in c), false);
  const marucha = elegirCorte(corteCarne("Marucha"), pares);
  assert.equal(marucha.p, 9999); // la más barata, como siempre
  assert.equal("suc" in marucha, false);
});

test("Sucursales: cada candidato dice en qué POSICIONES de la lista hay stock; el código no sale por ningún lado", () => {
  // el ejemplo del usuario: con la lista [A, B], si A tiene stock es la sucursal 1; si es B, la 2
  const pares = paresDesdeCoto(CATALOGO_SUC, ["501", "702"]);
  const suc = Object.fromEntries(pares.map((c) => [c.nombre, c.suc]));
  assert.deepEqual(suc["Marucha X KG"], [1]);              // está en la primera de la lista
  assert.deepEqual(suc["Osobuco De Garron X KG"], [1, 2]); // en las dos
  assert.deepEqual(suc["Arañita X KG"], []);               // en ninguna
  assert.equal(suc["Falda X KG"], undefined);              // el catálogo no trae el dato: no se marca
  assert.deepEqual(paresDesdeCoto(CATALOGO_SUC, ["702", "501"]).find((c) => c.nombre === "Marucha X KG").suc, [2]); // misma sucursal, otra posición
  const salida = JSON.stringify([pares, CORTES_CARNE.map((c) => elegirCorte(c, pares))]);
  assert.doesNotMatch(salida, /501|702/, "un código de sucursal quedó en la salida");
});

test("Sucursales: el stock NO cambia qué se elige (se recomienda todo igual); solo se informa dónde hay", () => {
  const pares = paresDesdeCoto(CATALOGO_SUC, ["501", "702"]);
  assert.equal(pares.some((c) => "sinStock" in c), false);
  const marucha = elegirCorte(corteCarne("Marucha"), pares);
  assert.equal(marucha.p, 9999);                  // gana la más barata aunque no esté en las sucursales…
  assert.deepEqual(marucha.suc, []);              // …y el aviso es el vacío: no está en ninguna
  assert.equal(marucha.p, elegirCorte(corteCarne("Marucha"), paresDesdeCoto(CATALOGO_SUC, [])).p, "misma elección con y sin lista");
  assert.deepEqual(elegirCorte(corteCarne("Osobuco"), pares).suc, [1, 2]);
  assert.deepEqual(elegirCorte(corteCarne("Arañita"), pares).suc, []);
  assert.equal("suc" in elegirCorte(corteCarne("Falda"), pares), false); // sin el dato de disponibilidad no se marca
});

test("conSucursales (ítems de la lista de COTO): elige como siempre y le anota al elegido dónde hay; la nota no se toca", () => {
  const elige = (cand) => { const c = [...cand].sort((a, b) => a.precio - b.precio)[0]; return c ? { p: c.precio, n: "el más barato", url: c.url } : null; };
  const A = { nombre: "A", precio: 100, url: "u/a", suc: [] };
  const B = { nombre: "B", precio: 150, url: "u/b", suc: [2] };
  assert.deepEqual(conSucursales([A, B], elige), { p: 100, n: "el más barato", url: "u/a", suc: [] });   // el más barato, aunque no haya
  assert.deepEqual(conSucursales([B], elige), { p: 150, n: "el más barato", url: "u/b", suc: [2] });
  assert.deepEqual(conSucursales([{ nombre: "C", precio: 90, url: "u/c" }], elige), { p: 90, n: "el más barato", url: "u/c" }); // sin lista: como siempre
  assert.equal(conSucursales([], elige), null);
});

/* ---------- Achuras (05/12/2026): mismas recomendaciones según las ofertas ---------- */
const MENUD = "Categorias / Frescos / Carniceria / Carnes / Menudencias";
const EMBUT = "Categorias / Frescos / Carniceria / Embutidos";
const achura = (name) => ACHURAS_CARNE.find((c) => c.name === name);

test("Achuras: una por cada opción del ítem de la app; por kilo, de su categoría, con precio normal si está rebajada", async () => {
  const { ACHURAS } = await import("../src/carnes.js");
  assert.deepEqual(ACHURAS_CARNE.map((c) => c.name), ["Molleja", "Chinchulín", "Riñón", "Chorizo", "Lengua", "Morcilla", "Hígado", "Mondongo"]);
  assert.deepEqual(ACHURAS_CARNE.map((c) => c.name).sort(), ACHURAS.filas.map((f) => f[0]).sort()); // las mismas que puntúa src/carnes.js
  const cand = [
    { nombre: "Molleja X KG", precio: 25000, lista: 25000, cat: MENUD, pesable: true },
    { nombre: "Chinchulin X Kg", precio: 6500, lista: 6500, cat: MENUD, pesable: true },
    { nombre: "Riñón X KG", precio: 4800, lista: 4800, cat: MENUD, pesable: true },
    { nombre: "Riñonada Novillito Estancias COTO X Kg", precio: 18499, lista: 18499, cat: BOV, pesable: true },
    { nombre: "Chorizo Coto X Uni", precio: 1559, lista: 2399, cat: "Categorias / Comidas Elaboradas / X Unidad - Porción" },
    { nombre: "Chorizo Fresco Paladini Tradicional 360g", precio: 7700, lista: 7700, cat: EMBUT },
    { nombre: "Chorizo De Cerdo Bombon CIUDAD DEL LAGO X Kg", precio: 8500, normal: 10900, lista: 8500, cat: EMBUT, pesable: true },
    { nombre: "Chorizo De Cerdo CIUDAD DEL LAGO X Kg", precio: 8999, normal: 10800, lista: 8999, cat: EMBUT, pesable: true },
    { nombre: "Chorizo Colorado X Kg", precio: 5000, lista: 5000, cat: EMBUT, pesable: true },
    { nombre: "Lengua X Kg", precio: 10000, lista: 10000, cat: MENUD, pesable: true },
    { nombre: "Lengua Cong. Xkg", precio: 9000, lista: 9000, cat: MENUD, pesable: true },
    { nombre: "Lengua Vinagreta Xkg", precio: 14299, lista: 21999, cat: "Categorias / Comidas Elaboradas / X Kg", pesable: true },
    { nombre: "Filete De Lenguado Congelado X Kg", precio: 23199, lista: 28999, cat: "Categorias / Pescadería / Filete", pesable: true },
    { nombre: "Morcilla Cocida Coto X Unidad", precio: 1130, lista: 1739, cat: "Categorias / Comidas Elaboradas / X Unidad - Porción" },
    { nombre: "Morcilla La Divisa 400g", precio: 7700, lista: 7700, cat: EMBUT },
    { nombre: "Morcilla Bombon CIUDAD DEL LAGO X Kg", precio: 8000, lista: 8000, cat: EMBUT, pesable: true },
    { nombre: "Morcilla Vasca CIUDAD DEL LAGO X Kg", precio: 8300, lista: 8300, cat: EMBUT, pesable: true },
    { nombre: "Higado X KG", precio: 2099, normal: 4000, lista: 2099, cat: MENUD, pesable: true },
    { nombre: "Higado De Pollo X Kg", precio: 1500, lista: 1500, cat: "Categorias / Frescos / Carniceria / Pollo", pesable: true },
    { nombre: "Pate De Higado X Kg", precio: 1900, lista: 1900, cat: MENUD, pesable: true },
    { nombre: "Mondongo X Kg", precio: 8500, lista: 8500, cat: MENUD, pesable: true },
    { nombre: "Mondongo Cong. Xkg", precio: 7000, lista: 7000, cat: MENUD, pesable: true },
    { nombre: "Guiso De Mondongo Xkg", precio: 6000, lista: 9000, cat: "Categorias / Comidas Elaboradas / X Kg", pesable: true },
  ];
  const el = Object.fromEntries(ACHURAS_CARNE.map((c) => [c.name, elegirCorte(c, cand)]));
  assert.deepEqual(el["Molleja"], { p: 25000, n: "Molleja" });
  assert.deepEqual(el["Chinchulín"], { p: 6500, n: "Chinchulin" });
  assert.deepEqual(el["Riñón"], { p: 4800, n: "Riñón" });                                   // no la riñonada (un corte vacuno)
  assert.deepEqual(el["Chorizo"], { p: 8999, n: "Chorizo De Cerdo CIUDAD DEL LAGO", pn: 10800 }); // por kilo, fresco y común: ni envasado, ni colorado, ni bombón
  assert.deepEqual(el["Lengua"], { p: 10000, n: "Lengua" });                                 // ni congelada, ni elaborada, ni lenguado
  assert.deepEqual(el["Morcilla"], { p: 8300, n: "Morcilla Vasca CIUDAD DEL LAGO" });
  assert.deepEqual(el["Hígado"], { p: 2099, n: "Higado", pn: 4000 });                        // el vacuno de Menudencias, con su rebaja: ni de pollo ni paté
  assert.deepEqual(el["Mondongo"], { p: 8500, n: "Mondongo" });                              // ni congelado ni el guiso ya hecho
  assert.equal(elegirCorte(achura("Molleja"), [{ nombre: "Molleja X KG", precio: 25000, cat: BOV, pesable: true }]), null); // otra categoría: afuera
});

test("armarCarnes: las achuras viajan en `carnes.achuras`; si hoy no se leyó ninguna, quedan las anteriores", () => {
  const cortes = [["Falda", { p: 7200, n: "Falda" }, false]];
  const hoy = armarCarnes(cortes, null, "05/12/2026", 0, [["Molleja", { p: 25000, n: "Molleja" }, false], ["Lengua", null, false]]);
  assert.deepEqual(hoy, { f: "05/12/2026", cortes: { "Falda": { p: 7200, n: "Falda", l: "05/12/2026" } }, achuras: { "Molleja": { p: 25000, n: "Molleja", l: "05/12/2026" } } });
  const previo = { f: "04/12/2026", cortes: {}, achuras: { "Chorizo": { p: 8999, n: "Chorizo" } } };
  assert.deepEqual(armarCarnes(cortes, previo, "05/12/2026", 0, [["Chorizo", null, true]]).achuras, { "Chorizo": { p: 8999, n: "Chorizo", l: "04/12/2026" } });
  assert.deepEqual(armarCarnes(cortes, previo, "05/12/2026", 0, []).achuras, { "Chorizo": { p: 8999, n: "Chorizo", l: "04/12/2026" } });
  assert.equal("achuras" in armarCarnes(cortes, null, "05/12/2026"), false); // sin achuras leídas ni previas, no viaja el campo
});

test("Log y precios.json: el stock se nombra por posición en la lista, y `carnes` dice cuántas sucursales hay", () => {
  assert.equal(txtSucursales([1]), "sucursal 1");
  assert.equal(txtSucursales([1, 2]), "sucursales 1 y 2");
  assert.equal(txtSucursales([1, 2, 3]), "sucursales 1, 2 y 3");
  assert.equal(stockLog({ p: 1, suc: [2] }), "  · stock en sucursal 2");
  assert.equal(stockLog({ p: 1, suc: [] }), "  ⚠ SIN STOCK en tus sucursales"); // el aviso: el producto se publica igual
  assert.equal(stockLog({ p: 1 }), ""); // sin sucursales configuradas, el log queda como siempre
  const res = [["Falda", { p: 7200, n: "Falda", suc: [2] }, false]];
  assert.deepEqual(armarCarnes(res, null, "05/12/2026", 2), { f: "05/12/2026", sucursales: 2, cortes: { "Falda": { p: 7200, n: "Falda", suc: [2], l: "05/12/2026" } } });
  assert.equal("sucursales" in armarCarnes(res, null, "05/12/2026", 0), false);
});

/* ---------- DIA: los dos casos que estaban siempre sin match ---------- */
import { ITEMS } from "./actualizar-precios.mjs";
const itemDia = (name) => ITEMS.find((i) => i.name === name);

test("Suavizante: UNA botella de la más barata POR LITRO (como el aceite), nunca 2× para 'cubrir' un litro", () => {
  const el = elegir(itemDia("Suavizante"), [
    { nombre: "Suavizante Para Ropa Héroe Premium 900 Ml.", precio: 2390, lista: 2390 }, // la más barata en $ ($2.656/L); antes ganaba 2× de esta
    { nombre: "Suavizante Ropa Clásico Dia 900 Ml.", precio: 2590, lista: 2590 },
    { nombre: "Suavizante Flores Frutales Doypack 3 Lt.", precio: 7490, lista: 7490 },  // $2.497/L ← gana
    { nombre: "Suavizante Concentrado Comfort Brisa Elegante Doypack 1 Lt.", precio: 13920, lista: 13920 },
  ]);
  assert.equal(el.p, 7490);
  assert.equal(el.n, "Suavizante Flores Frutales Doypack 3 Lt. · $2.497/L");
  assert.doesNotMatch(el.n, /×/);
});

test("Aceite de girasol: UNA botella de la más barata POR LITRO (no la más barata en $); la promo llevando 2 cuenta", () => {
  const sin = elegir(itemDia("Aceite de girasol"), [
    { nombre: "Aceite de Girasol Dia 1,5 Lt.", precio: 5745, lista: 5745 },   // $3.830/L ← gana aunque la botella cueste más
    { nombre: "Aceite de Girasol Natura 900 Ml.", precio: 4000, lista: 4000 }, // $4.444/L
  ]);
  assert.equal(sin.p, 5745);
  assert.match(sin.n, /1,5 Lt.*\$3\.830\/L/);
  const con = elegir(itemDia("Aceite de girasol"), [
    { nombre: "Aceite de Girasol Dia 1,5 Lt.", precio: 5745, lista: 5745 },
    { nombre: "Aceite de Girasol Dia 1,5 Lt. · 2x1 llevando 2", precio: 2872.5, lista: 5745 },
    { nombre: "Aceite de Girasol Natura 900 Ml.", precio: 4000, lista: 4000 },
  ]);
  assert.equal(con.p, 2873);
  assert.match(con.n, /2x1 llevando 2/);
});

test("Sal fina: la ENTREfina no es sal fina aunque esté más barata (listado real de DIA, 08/09/2026)", () => {
  const el = elegir(itemDia("Sal fina 500 g"), [
    { nombre: "Sal Fina DIA 500 Gr.", precio: 1050, lista: 1050 },                       // ← gana
    { nombre: "Sal Fina Estuche Celusal 500 Gr.", precio: 1785, lista: 1785 },
    { nombre: "Sal Fina Light Celusal 235 Gr.", precio: 5578, lista: 5578 },
    { nombre: "Sal Fina en Paquete Celusal 500 Gr.", precio: 1160, lista: 1549 },
    { nombre: "Sal Entrefina DIA Parrillera 500 Gr.", precio: 900, lista: 900 },         // más barata, pero es otra sal
    { nombre: "Sal Entrefina Paquete Celusal 500 Gr.", precio: 1119, lista: 1490 },
    { nombre: "Celusal Fina Salero 250 Gr.", precio: 3172, lista: 3172 },
    { nombre: "Pan de molde Salvado DIA rodajas finas 360 Gr.", precio: 3375, lista: 3375 },
    { nombre: "Salame Milan Feteado Fetas Mas Finas Dia 180 Gr.", precio: 7650, lista: 7650 },
  ]);
  assert.equal(el.p, 1050);
  assert.match(el.n, /^Sal Fina DIA 500 Gr\./);
  // Sin la fina de DIA tampoco cae en la entrefina: pasa a la siguiente sal fina
  const sinDia = elegir(itemDia("Sal fina 500 g"), [
    { nombre: "Sal Entrefina DIA Parrillera 500 Gr.", precio: 900, lista: 900 },
    { nombre: "Sal Fina en Paquete Celusal 500 Gr.", precio: 1160, lista: 1549 },
  ]);
  assert.equal(sinDia.p, 1160);
  assert.equal(elegir(itemDia("Sal fina 500 g"), [{ nombre: "Sal Entrefina DIA Parrillera 500 Gr.", precio: 900, lista: 900 }]), null);
});

test("Lavandinas: la de cocina es SOLO DIA Tradicional, Ayudín Original u Odex Común; la de limpieza, cualquiera (listado real de DIA, 09/12/2026)", () => {
  const listado = [
    { nombre: "Lavandina Clasica Heroe 1 Lt.", precio: 1160, lista: 1160 },            // aditivada (lo confirmó el usuario): no
    { nombre: "Lavandina Clasica Heroe 2 Lt.", precio: 2290, lista: 2290 },
    { nombre: "Lavandina Ayudín Antisplash 1 Lt.", precio: 1790, lista: 1790 },
    { nombre: "Lavandina Original Ayudin 4 Lt.", precio: 6290, lista: 6290 },
    { nombre: "Lavandina Común Odex 2 Lts.", precio: 2000, lista: 2000 },               // ← gana: $1.000/L
    { nombre: "Lavandina Tradicional Dia 2 Lt.", precio: 2290, lista: 2290 },
    { nombre: "Lavandina Concentrada Querubín 2 Lts.", precio: 2500, lista: 2500 },
    { nombre: "Lavandina DIA Tradicional 4 Lt.", precio: 4190, lista: 4190 },
    { nombre: "Lavandina Ayudín Original 1 Lt.", precio: 1660, lista: 1660 },
    { nombre: "Lavandina Original Ayudin 2 Lt.", precio: 3160, lista: 3160 },
    { nombre: "Lavandina En Gel Vim Original 700 Ml.", precio: 3500, lista: 3500 },     // "original" pero en gel y de otra marca
    { nombre: "Lavandina Ayudín Triple Acción 1 Lt.", precio: 894, lista: 1500 },       // en oferta: la más barata, pero lleva detergente
    { nombre: "Lavandina en Gel Ayudín Lavanda 700 Ml.", precio: 800, lista: 3850 },
  ];
  // UNA botella, la más barata POR LITRO de hasta 2 L → Odex Común 2 L ($1.000/L); las de 4 L no cuentan
  const cocina = elegir(itemDia("Lavandina para cocina"), listado);
  assert.match(cocina.n, /^Lavandina Común Odex 2 Lts\./);
  assert.equal(cocina.p, 2000);
  const limpieza = elegir(itemDia("Lavandina para limpieza"), listado);
  assert.match(limpieza.n, /Triple Acción/);
  // Las otras dos de la lista también valen (en cualquier orden de palabras)…
  const sinOdex = listado.filter((c) => !/Odex/.test(c.nombre));
  assert.match(elegir(itemDia("Lavandina para cocina"), sinOdex).n, /^Lavandina Tradicional Dia 2 Lt\./); // $1.145/L
  assert.match(elegir(itemDia("Lavandina para cocina"), sinOdex.filter((c) => !/Tradicional/.test(c.nombre))).n, /^Lavandina Original Ayudin 2 Lt\./); // $1.580/L, mejor que la de 1 L
  // …y sin ninguna de las tres, no cae en la Héroe Clásica ni en otra con aditivos (ni en la Vim "Original" en gel)
  assert.equal(elegir(itemDia("Lavandina para cocina"), sinOdex.filter((c) => !/Tradicional|Original Ayudin|Ayudín Original/.test(c.nombre))), null);
});

test("Lavandina para cocina: el bidón de 4 L no cuenta aunque sea el más barato por litro (tope `hasta: 2`)", () => {
  const listado = [
    { nombre: "Lavandina DIA Tradicional 4 Lt.", precio: 3000, lista: 3000 },   // $750/L, pero 4 L
    { nombre: "Lavandina Original Ayudin 4 Lt.", precio: 2900, lista: 2900 },   // $725/L, pero 4 L
    { nombre: "Lavandina Tradicional Dia 2 Lt.", precio: 2290, lista: 2290 },   // ← gana: $1.145/L
    { nombre: "Lavandina Ayudín Original 1 Lt.", precio: 1660, lista: 1660 },
  ];
  const el = elegir(itemDia("Lavandina para cocina"), listado);
  assert.match(el.n, /^Lavandina Tradicional Dia 2 Lt\./);
  assert.equal(el.p, 2290);
  assert.equal(elegir(itemDia("Lavandina para cocina"), listado.slice(0, 2)), null); // solo bidones grandes: nada
});

test("Guantes grandes: solo talle grande, el paquete más barato (listado real de DIA, 08/09/2026)", () => {
  const el = elegir(itemDia("Guantes grandes"), [
    { nombre: "Guantes Dia Medianos 2 Ud.", precio: 2690, lista: 2690 },   // otro talle
    { nombre: "Guantes Dia Grandes 2 Ud.", precio: 2690, lista: 2690 },    // ← gana
    { nombre: "Guante Mapa Grande 1 Ud.", precio: 5450, lista: 5450 },
    { nombre: "Guante Mapa Mediano Plisse 2 Ud.", precio: 5450, lista: 5450 },
  ]);
  assert.equal(el.p, 2690);
  assert.match(el.n, /^Guantes Dia Grandes 2 Ud\./);
  assert.equal(elegir(itemDia("Guantes grandes"), [{ nombre: "Guantes Dia Medianos 2 Ud.", precio: 2690, lista: 2690 }]), null);
});

test("Atún: solo entero al natural y al mejor precio POR LATA (el pack x3 cuenta)", () => {
  const el = elegir(itemDia("Atún"), [
    { nombre: "Alimento Humedo Para Gatos Sabor Atun Felix 85 Gr.", precio: 1450, lista: 1450 },
    { nombre: "Atún Desmenuzado Al Natural Dia 170 Gr.", precio: 1490, lista: 1490 },
    { nombre: "Lomitos de Atún en Aceite Dia 170 Gr.", precio: 2260, lista: 2260 },
    { nombre: "Lomitos de Atún al Natural Dia 170 Gr.", precio: 2260, lista: 2260 },
    { nombre: "Lomitos de Atún Al Natural Dia x 3 Ud.", precio: 3990, lista: 3990 }, // $1.330/lata ← gana
  ]);
  assert.equal(el.p, 3990);
  assert.match(el.n, /x 3 Ud\./);
  assert.match(el.n, /\$1\.330\/un/);
});

test("Vinagre de manzana 500 ml: una botella, el envase real", () => {
  const el = elegir(itemDia("Vinagre de manzana 500 ml"), [
    { nombre: "Vinagre de Manzana Dia 500 Ml.", precio: 2030, lista: 2030 },
    { nombre: "Vinagre de Manzana Menoyo 500 Ml.", precio: 2525, lista: 2525 },
  ]);
  assert.equal(el.p, 2030);
  assert.doesNotMatch(el.n, /^2×/);
});

test("Esponja salvauñas: solo las salvauñas", () => {
  const el = elegir(itemDia("Esponja salvauñas"), [
    { nombre: "Esponja Salvauñas Virulana 1 Ud.", precio: 480, lista: 480 },
    { nombre: "Esponja Salvauñas Dia 1 Ud.", precio: 1205, lista: 1205 },
  ]);
  assert.equal(el.p, 480);
});

test("Trapo rejilla: la Rejilla Pastelera de metal no es un trapo", () => {
  const el = elegir(itemDia("Trapo rejilla"), [
    { nombre: "Rejilla Pastelera x Un", precio: 480, lista: 480 },
    { nombre: "Trapo Rejilla Dia Multiuso Ecoamigable 1 Ud.", precio: 1460, lista: 1460 },
  ]);
  assert.equal(el.p, 1460);
  assert.match(el.n, /Trapo Rejilla/);
});

test("Papel higiénico: UN paquete, el más barato POR METRO (4 × 30 m = 120 m), no el más barato en $", () => {
  const pares = [
    { nombre: "Papel Higiénico Simple Hoja 50 mts 2 Ud.", precio: 1556, lista: 1556 },  // 100 m → $15,6/m: el más barato en $
    { nombre: "Papel Higiénico Simple Hoja 30 mts 4 Ud.", precio: 2151, lista: 2151 },  // 120 m → $17,9/m
    { nombre: "Papel Higiénico Simple Hoja 80mts 4 Ud.", precio: 4800, lista: 4800 },   // 320 m → $15/m ← gana
    { nombre: "Papel Higiénico Doble Hoja Fusion Higienol 4 Ud.", precio: 900, lista: 900 }, // no dice los metros: no compite
    { nombre: "Papel Higiénico Húmedo 10 m", precio: 10, lista: 10 },
  ];
  const el = elegir(itemDia("Papel higiénico"), pares);
  assert.equal(el.p, 4800);
  assert.equal(el.n, "Papel Higiénico Simple Hoja 80mts 4 Ud. · 320 m · $15/m");
  // la promo "llevando 2" compite con su precio por paquete
  const promo = elegir(itemDia("Papel higiénico"), [...pares, { nombre: "Papel Higiénico Higienol Fresh hoja simple 30 m 4 Ud. · 2x1 llevando 2", precio: 1320, lista: 2640 }]);
  assert.equal(promo.p, 1320);
  assert.match(promo.n, /2x1 llevando 2 · oferta -50% · 120 m · \$11\/m$/);
});

test("metrosRollo: rollos × paños × largo del paño (o los metros, si el nombre los dice)", () => {
  const m = (n) => { const q = metrosRollo(n); return q && q.unit === "m" ? q.amount : q; };
  assert.equal(m("Rollo de Cocina 120 Paños 2 Ud."), 48);
  assert.equal(m("Rollo de Cocina 120 Paños 2 Ud. · 2da unidad -80% llevando 2"), 48);
  assert.equal(m("Rollo de Cocina 50 paños 3 Ud."), 30);
  assert.equal(m("Rollo de Cocina 60 Paños 2 Ud."), 21);                   // paños de 17,5 cm
  assert.equal(m("Rollo Cocina Sussex Clásico 50 paños 3 Ud."), 30.75);    // de 20,5 cm
  assert.equal(m("Rollo de Cocina Clasico Megarrollo Sussex 1 Ud."), 38);  // 200 de 19 cm: el nombre no lo dice
  assert.equal(m("Mega Rollo De Cocina Dia 200 Paños 1 Ud."), 31);         // de 15,5 cm
  assert.equal(m("Rollo Cocina Doble Hoja Con Extracto Algodon Elite 3 Ud."), 36);
  assert.equal(m("Rollo De Cocina Golf 3 Ud. 40 Mt."), 24);                // DIA escribe "40 Mt." y son 40 PAÑOS por rollo
  assert.equal(m("Rollo de Cocina Marca Nueva 12 m 3 Ud."), 36);           // metros creíbles: se respetan
  assert.equal(m("Rollo de Cocina 3 x 50 Paños"), 30);
  assert.equal(m("Rollo de Cocina Misterioso 3 Ud."), null);               // ni paños ni metros: no se puede comparar
});

test("Rollo de cocina: UN paquete, el más barato por metro; el 'Golf 40 Mt.' no gana por el error del nombre", () => {
  const pares = [
    { nombre: "Rollo De Cocina Golf 3 Ud. 40 Mt.", precio: 1649, lista: 1649 },                              // 24 m → $68,7/m
    { nombre: "Rollo de Cocina 120 Paños 2 Ud.", precio: 3415, lista: 3415 },                                // 48 m → $71,1/m
    { nombre: "Rollo de Cocina Misterioso 3 Ud.", precio: 100, lista: 100 },
  ];
  assert.equal(elegir(itemDia("Rollo de cocina"), pares).n, "Rollo De Cocina Golf 3 Ud. 40 Mt. · 24 m · $68,7/m");
  const el = elegir(itemDia("Rollo de cocina"), [...pares, { nombre: "Rollo de Cocina 120 Paños 2 Ud. · 2da unidad -80% llevando 2", precio: 2049, lista: 3415 }]);
  assert.equal(el.p, 2049);
  assert.match(el.n, /· 48 m · \$42,7\/m$/);
});

test("Bolsa de basura baño: la más barata de las chicas; ni consorcio, ni de 60 cm o más, ni otra cosa que aparezca al buscar 'residuos'", () => {
  const el = elegir(itemDia("Bolsa de basura baño"), [
    { nombre: "Bolsas Residuo 60x90 Rollo Dia 10 Ud.", precio: 1500, lista: 1500 },
    { nombre: "Bolsa Residuo 80X110 Dia 10 Ud.", precio: 1400, lista: 1400 },
    { nombre: "Bolsa Consorcio Residuos 10 Ud.", precio: 1300, lista: 1300 },
    { nombre: "Tacho De Basura 1 Ud.", precio: 1200, lista: 1200 },
    { nombre: "Bolsa Residuos 45x55 Mortimer 15 Ud.", precio: 3190, lista: 3190 },
    { nombre: "Bolsas Residuo 45X60 Dia 20 Ud. · 2da unidad -70% llevando 2", precio: 2242.5, lista: 3450 }, // ← gana
  ]);
  assert.equal(el.p, 2243);
  assert.match(el.n, /^Bolsas Residuo 45X60 Dia 20 Ud\./);
});

test("Film, aluminio y manteca: gana el rollo más barato, sin comparar por metro (pedido del usuario)", () => {
  const el = elegir(itemDia("Film transparente"), [
    { nombre: "Film Transparente Dia 30 Mt.", precio: 3225, lista: 3225 },
    { nombre: "Film Adherente Económico 10 Mt.", precio: 2000, lista: 2000 }, // ← gana: es el rollo más barato
  ]);
  assert.equal(el.p, 2000);
  assert.doesNotMatch(el.n, /\/m/);
});

test("Extracto de tomate (COTO): la lata más barata; el importado caro no gana", () => {
  const el = elegir(itemCoto("Extracto de tomate"), [
    { nombre: "Extracto De Tomate INCA 150 Gr", precio: 1518, lista: 1518 },
    { nombre: "Extracto De Tomate Doppio Concentrado MUTTI 130 Grm", precio: 9198, lista: 9198 },
    { nombre: "Extracto De Tomate Doble Vigente Lat 150 Grm", precio: 1429, lista: 1429 },
  ]);
  assert.equal(el.p, 1429);
  assert.match(el.n, /Vigente/);
});

test("Papel manteca: exige ambas palabras (la manteca de verdad no cuenta)", () => {
  const el = elegir(itemDia("Papel manteca"), [
    { nombre: "Manteca La Serenísima 200 Gr.", precio: 3650, lista: 3650 },
    { nombre: "Rollo Papel Manteca 5 Mts Dia 1 Ud.", precio: 3187.5, lista: 3187.5 },
  ]);
  assert.equal(el.p, 3188);
  assert.match(el.n, /Rollo Papel Manteca/);
});

test("Marca preferida: si no gana por precio, la nota muestra la diferencia para decidir", () => {
  const el = elegir(itemDia("Yerba 1 kg"), [
    { nombre: "Yerba Mate Dia Elaborado Con Palo 1 Kg.", precio: 2891, lista: 2891 },
    { nombre: "Yerba Mate Playadito Suave 1 Kg.", precio: 3990, lista: 3990 },
    { nombre: "Yerba Mate Playadito Suave 500 Gr.", precio: 2835, lista: 2835 }, // 2× = $5.670, pierde contra el kilo
  ]);
  assert.equal(el.p, 2891);
  assert.match(el.n, /· Playadito \$3\.990 \(\+38%\)/);
});

test("Marca preferida: si la marca ES la más barata, no hay nota duplicada", () => {
  const el = elegir(itemDia("Agua mineral bidón"), [
    { nombre: "Bidón de Agua Sin Gas Glaciar 6,3 Lt.", precio: 3000, lista: 3000 },
    { nombre: "Agua Mineral Sin Gas Dia 6,25 Lt.", precio: 3600, lista: 3600 },
  ]);
  assert.equal(el.p, 3000);
  assert.doesNotMatch(el.n, /· Glaciar \$/);
});

test("Agua: las botellas compiten contra el bidón por litro cubierto", () => {
  const el = elegir(itemDia("Agua mineral bidón"), [
    { nombre: "Agua Mineral Sin Gas Dia 6,25 Lt.", precio: 3600, lista: 3600 },
    { nombre: "Agua Mineral Sin Gas Valle Del Sol 2 Lt.", precio: 850, lista: 850 }, // 3× = $2.550 ← gana
    { nombre: "Agua Mineral con Gas Glaciar 1,5 Lt.", precio: 2267, lista: 2267 },   // con gas: afuera
  ]);
  assert.equal(el.p, 3 * 850);
  assert.match(el.n, /^3× Agua Mineral Sin Gas Valle Del Sol/);
});

test("Grasa bovina: también cuenta si el envase dice 'vacuna'", () => {
  const el = elegir(itemDia("Grasa bovina 1 kg"), [
    { nombre: "Grasa Vacuna Dia 1 Kg.", precio: 7300, lista: 7300 },
    { nombre: "Grasa Bovina Dia 500 Gr.", precio: 3690, lista: 3690 }, // 2× = $7.380
    { nombre: "Bizcochos de grasa 9 de Oro Clásico 200 Gr.", precio: 1389, lista: 1389 },
  ]);
  assert.equal(el.p, 7300);
  assert.match(el.n, /Vacuna/);
});

test("Harina de maíz: matchea la Morixe para arepas (el nombre no dice maíz)", () => {
  const el = elegir(itemDia("Harina de maíz 1 kg"), [{ nombre: "Harina Morixe para Arepas 1 Kg.", precio: 3650, lista: 3650 }]);
  assert.equal(el.p, 3650);
  assert.match(el.n, /Arepas/);
});

test("Arvejas en lata: las 'Secas Remojadas' valen; las congeladas no", () => {
  const el = elegir(itemDia("Arvejas en lata"), [
    { nombre: "Arvejas Congeladas Dia 300 Gr.", precio: 500, lista: 500 },
    { nombre: "Arvejas Secas Remojadas Dia 300 Gr.", precio: 729, lista: 729 },
    { nombre: "Arvejas Secas Remojadas Dia 340 Gr.", precio: 820, lista: 820 },
  ]);
  assert.equal(el.p, 729);
  assert.match(el.n, /Secas Remojadas/);
});

/* ---------- Dietética (Frutos del Are) ---------- */
test("normalizarPeso: formatos de PESO de WooCommerce", () => {
  assert.equal(normalizarPeso("500GS"), "500 g");
  assert.equal(normalizarPeso("250 GR"), "250 g");
  assert.equal(normalizarPeso("1KG"), "1 kg");
  assert.equal(normalizarPeso("1k"), "1 kg");
});

test("paresVariacionesFa: junta el PESO del padre con el precio de la variación", () => {
  const padre = { name: "Comino Molido", variations: [
    { id: 45807, attributes: [{ name: "PESO", value: "500GS" }] },
    { id: 45806, attributes: [{ name: "PESO", value: "250GS" }] },
  ] };
  const variaciones = [
    { id: 45806, prices: { price: "3468", currency_minor_unit: 0 } },
    { id: 45807, prices: { price: "6426", currency_minor_unit: 0 } },
  ];
  assert.deepEqual(paresVariacionesFa(padre, variaciones), [
    { nombre: "Comino Molido 250 g", precio: 3468, lista: 3468 },
    { nombre: "Comino Molido 500 g", precio: 6426, lista: 6426 },
  ]);
});

test("paresProductoFa: producto simple con entidades HTML y sin precio", () => {
  assert.deepEqual(paresProductoFa({ name: "Or&#233;gano x 20 gr", prices: { price: "907", currency_minor_unit: 0 } }),
    [{ nombre: "Orégano x 20 gr", precio: 907, lista: 907 }]);
  assert.deepEqual(paresProductoFa({ name: "Sin precio", prices: { price: "0" } }), []);
});

test("cercano: gana el paquete de tamaño más parecido, no el kilo más barato por kg", () => {
  const el = elegir(itemDiet("Comino 100 g"), [
    { nombre: "Comino en grano 100 Gr", precio: 3300, lista: 3300 },   // $33.000/kg, tamaño exacto
    { nombre: "Comino en Grano x 1 kg", precio: 28050, lista: 28050 }, // $28.050/kg, más barato por kg
  ]);
  assert.equal(el.p, 3300);
  assert.match(el.n, /100 Gr/);
});

test("Comino y canela: en grano/en rama, nunca molidos", () => {
  assert.equal(elegir(itemDiet("Comino 100 g"), [{ nombre: "Comino Molido 100 g", precio: 2500, lista: 2500 }]), null);
  const canela = elegir(itemDiet("Canela 15 g"), [
    { nombre: "Canela molida 250 g", precio: 2973, lista: 2973 },
    { nombre: "Canela en Rama Partida 100 g", precio: 4700, lista: 4700 },
  ]);
  assert.equal(canela.p, Math.round(0.015 * 47000));
  assert.match(canela.n, /Rama/);
});

test("cercano: en la misma banda de tamaño sí gana el más barato por kg (bicarbonato)", () => {
  const el = elegir(itemDiet("Bicarbonato de sodio 200 g"), [
    { nombre: "Bicarbonato de Sodio x 50 gs", precio: 865, lista: 865 },      // ratio 4 → banda 2
    { nombre: "Bicarbonato De Sodio x 1KG", precio: 2648, lista: 2648 },      // ratio 5 → banda 2, $2.648/kg
  ]);
  assert.equal(el.p, Math.round(0.2 * 2648));
  assert.match(el.n, /1KG/);
});

test("cercano: si el tamaño coincide, la referencia es el precio exacto del paquete", () => {
  const el = elegir(itemDiet("Almendras 500 g"), [{ nombre: "Almendras Carmel Grande 500 g", precio: 14112, lista: 14112 }]);
  assert.equal(el.p, 14112);
});

test("mantener cantidades: Maní 2 kg = 2× la bolsa de 1 kg", () => {
  const el = elegir(itemDiet("Maní 2 kg"), [{ nombre: "Mani Repelado Crudo 1 kg", precio: 3698, lista: 3698 }]);
  assert.equal(el.p, 2 * 3698);
});

test("RECHAZO_DIET: frascos de especiero y marcas caras no cuentan como referencia", () => {
  const el = elegir(itemDiet("Canela 15 g"), [
    { nombre: "Canela En Rama En Especiero X 20Gr ( Castillo )", precio: 5241, lista: 5241 },
    { nombre: "Canela en Rama x 100 g", precio: 8600, lista: 8600 },
  ]);
  assert.match(el.n, /Canela en Rama x 100 g/);
  assert.equal(el.p, Math.round(0.015 * 86000));
});

test("Avena: ni bocaditos ni salvado; la referencia es la avena tradicional", () => {
  const el = elegir(itemDiet("Avena 500 g"), [
    { nombre: "Bocaditos De Avena (Granix) 500 g", precio: 5231, lista: 5231 },
    { nombre: "Salvado De Avena x 1KG", precio: 2637, lista: 2637 },
    { nombre: "Avena Tradicional x 1KG", precio: 2677, lista: 2677 },
  ]);
  assert.equal(el.p, Math.round(0.5 * 2677));
  assert.match(el.n, /Avena Tradicional/);
});

test("Té: ítem por unidad → precio del paquete tal cual", () => {
  const el = elegir(itemDiet("Té negro"), [{ nombre: "Té Negro Orgánico en Hebras x 80gr (Inti Zen)", precio: 4731, lista: 4731 }]);
  assert.equal(el.p, 4731);
});

/* ---------- New Garden (respaldo de la dietética) ---------- */
test("paresDesdeNewGarden: filtra sin stock y toma final/regular price", () => {
  const pares = paresDesdeNewGarden({ data: { products: { items: [
    { name: "Comino en grano 100 Gr", stock_status: "IN_STOCK", price_range: { minimum_price: { final_price: { value: 3300 }, regular_price: { value: 3500 } } } },
    { name: "Agotado", stock_status: "OUT_OF_STOCK", price_range: { minimum_price: { final_price: { value: 100 } } } },
  ] } } });
  assert.deepEqual(pares, [{ nombre: "Comino en grano 100 Gr", precio: 3300, lista: 3500 }]);
});

test("Pimienta negra: solo en grano, 50 g, aunque la molida esté más barata", () => {
  const el = elegir(itemDiet("Pimienta negra 50 g + 50 g"), [
    { nombre: "Pimienta Negra Molida 250 g", precio: 4437, lista: 4437 },
    { nombre: "Pimienta Negra En Grano 250 g", precio: 8060, lista: 8060 },
  ]);
  assert.equal(el.p, Math.round(0.05 * (8060 / 0.25)));
  assert.match(el.n, /Grano/);
});

test("Vainilla: la chaucha, nunca la esencia", () => {
  const el = elegir(itemDiet("Vainilla"), [
    { nombre: "Esencia De Vainilla x 1L", precio: 5030, lista: 5030 },
    { nombre: "Chaucha de Vainilla x 1 unidad", precio: 11500, lista: 11500 },
  ]);
  assert.equal(el.p, 11500);
  assert.match(el.n, /Chaucha/);
});

test("Piñones: referencia del paquete de 50 g, no el kilo", () => {
  const el = elegir(itemDiet("Piñones"), [
    { nombre: "Piñones x 1 kg", precio: 117000, lista: 117000 },
    { nombre: "Piñones 50g", precio: 6500, lista: 6500 },
  ]);
  assert.equal(el.p, 6500);
});

test("Salsa de pescado: ya no se busca en la dietética (es la Squid de Asia Oriental, 09/12/2026)", () => {
  assert.equal(itemDiet("Salsa de pescado"), undefined);
});

test("Laurel: 25 g de referencia desde el paquete de 100 g", () => {
  const el = elegir(itemDiet("Laurel 15 hojas"), [{ nombre: "Laurel en Hojas 100 gr", precio: 2800, lista: 2800 }]);
  assert.equal(el.p, 700);
});

/* ---------- Descuentos adicionales por comercio ---------- */
test("DESCUENTOS: config editable con forma válida (días reales, % / tope / exclusiones)", () => {
  const validos = ["domingo", "lunes", "martes", "miercoles", "miércoles", "jueves", "viernes", "sabado", "sábado"];
  const tiendas = ["dia", "coto", "farma", "puente", "diet", "otros"];
  for (const [tienda, cfg] of Object.entries(DESCUENTOS)) {
    assert.ok(tiendas.includes(tienda), `id de comercio desconocido: ${tienda}`);
    const promos = Array.isArray(cfg) ? cfg : cfg.promos;
    assert.ok(Array.isArray(promos) && promos.length > 0, tienda);
    for (const d of promos) {
      const dias = d.dias || (d.dia ? [d.dia] : []);
      assert.ok(dias.length > 0, `promo sin días en ${tienda}`);
      for (const dd of dias) assert.ok(validos.includes(String(dd).toLowerCase()), `día raro: ${dd}`);
      assert.ok(d.pct >= 1 && d.pct <= 99, `porcentaje raro: ${d.pct}`);
      if (d.tope !== undefined) assert.ok(d.tope > 0, `tope raro: ${d.tope}`);
    }
    if (!Array.isArray(cfg) && cfg.sin) {
      for (const nombre of [...(cfg.sin.secciones || []), ...(cfg.sin.items || [])]) {
        assert.ok(typeof nombre === "string" && nombre.length > 1, `exclusión rara: ${nombre}`);
      }
    }
  }
});

test("DESCUENTOS: El Puente es lun a vie -20% con tope de $6.000", () => {
  const [dto] = DESCUENTOS.puente;
  assert.equal(dto.dias.length, 5);
  assert.equal(dto.pct, 20);
  assert.equal(dto.tope, 6000);
});

test("opcionesElPuente: precio de CADA queso del pick, con los nombres de la app", () => {
  const cand = [
    { nombre: "Sardo El Puente por kg fraccionado", precio: 29100, lista: 29100 },
    { nombre: "Sardo D70 por kg fracc.", precio: 22400, lista: 22400 },              // otra marca: afuera
    { nombre: "Reggianito El Puente por kg fraccionado", precio: 29400, lista: 29400 },
    { nombre: "Romanito El Puente x kg fraccionado", precio: 29300, lista: 29300 },  // "Romano" en la app
    { nombre: "Provolone El Puente por kg fraccionado", precio: 29590, lista: 29590 },
    { nombre: "Provolone El Puente por kg por horma (aprox. 4,5 kg)", precio: 23700, lista: 23700 }, // horma: afuera
  ];
  const ops = opcionesElPuente(ITEMS_ELPUENTE.find((i) => i.name === "Queso para rayar"), cand);
  assert.deepEqual(ops, {
    "Sardo": Math.round(0.3 * 29100),
    "Reggianito": Math.round(0.3 * 29400),
    "Romano": Math.round(0.3 * 29300),
    "Provolone": Math.round(0.3 * 29590),
  });
});

test("DESCUENTOS: COTO es mar/mié/jue/vie, sin carnicería ni harinas comunes", () => {
  const porDia = Object.fromEntries(DESCUENTOS.coto.promos.map((d) => [d.dia, d.pct]));
  assert.deepEqual(porDia, { martes: 20, "miércoles": 15, jueves: 30, viernes: 25 });
  assert.deepEqual(DESCUENTOS.coto.sin, { secciones: ["Carnicería"], items: ["Harina 000", "Harina 0000"] });
});

/* ---------- Variación diaria (campo d) ---------- */
test("mediana: el valor del medio; con cantidad par, el promedio de los dos del medio", () => {
  assert.equal(mediana([3, 1, 2]), 2);
  assert.equal(mediana([1000, 1200, 1000, 1000]), 1000);
  assert.equal(mediana([1000, 1200]), 1100);
  assert.equal(mediana([]), null);
  assert.equal(VENTANA_DIAS, 14);
});

test("conDelta: entradas sin historial (las de antes) — fecha cada variación, la conserva y arranca el historial", () => {
  const HOY = "12/08/2026";
  assert.deepEqual(conDelta({ p: 900, n: "x" }, { p: 1000, n: "x" }, HOY), { p: 900, n: "x", h: { "11/08/2026": 1000, [HOY]: 900 }, d: -100, dv: HOY }); // bajó hoy
  assert.deepEqual(conDelta({ p: 1200, n: "x" }, { p: 1000, n: "x" }, HOY), { p: 1200, n: "x", h: { "11/08/2026": 1000, [HOY]: 1200 }, d: 200, dv: HOY }); // subió hoy
  // mismo precio: conserva la variación anterior con su fecha (el precio de antes del cambio queda como habitual)
  assert.deepEqual(conDelta({ p: 1000, n: "x" }, { p: 1000, n: "x", d: -50, dv: "10/08/2026" }, HOY), { p: 1000, n: "x", h: { "09/08/2026": 1050, "10/08/2026": 1000 }, d: -50, dv: "10/08/2026" });
  // entrada vieja sin fecha: hereda la variación fechándola hoy
  assert.deepEqual(conDelta({ p: 1000, n: "x" }, { p: 1000, n: "x", d: 30 }, HOY), { p: 1000, n: "x", h: { "11/08/2026": 970, [HOY]: 1000 }, d: 30, dv: HOY });
  // sin cambios: solo el historial, sin variación
  assert.deepEqual(conDelta({ p: 1000, n: "x" }, { p: 1000, n: "x" }, HOY), { p: 1000, n: "x", h: { "11/08/2026": 1000 } });
  assert.deepEqual(conDelta({ p: 1000, n: "x" }, undefined, HOY), { p: 1000, n: "x", h: { [HOY]: 1000 } }); // ítem nuevo
  assert.deepEqual(conDelta({ p: 0, n: "sin referencia" }, { p: 1000, n: "x", h: { "01/08/2026": 1000 } }, HOY), { p: 0, n: "sin referencia" }); // sin precio: nada
  assert.equal(conDelta(null, { p: 1000 }, HOY), null);
});

/* Corre el robot día por día: `precios` = el precio de cada día desde el 01/08/2026; devuelve lo que publica cada día */
const dias = (precios, prev = undefined) => {
  const out = [];
  precios.forEach((p, i) => { prev = conDelta({ p, n: "x" }, prev, `${String(i + 1).padStart(2, "0")}/08/2026`); out.push(prev); });
  return out;
};
const estable = (n, p = 1000) => Array(n).fill(p);

test("conDelta: una suba de 1 o 2 días que vuelve NO da un ▼ (volvió a su precio habitual)", () => {
  const r = dias([...estable(15), 1200, 1000]);
  assert.deepEqual([r[15].d, r[15].dv], [200, "16/08/2026"]); // la suba se avisa
  assert.equal("d" in r[16], false);                          // la vuelta, no
  const r2 = dias([...estable(15), 1200, 1200, 1000]);
  assert.deepEqual([r2[16].d, r2[16].dv], [200, "16/08/2026"]); // el segundo día sigue avisando la misma suba
  assert.equal("d" in r2[17], false);
});

test("conDelta: una oferta corta se avisa ▼, y cuando termina NO da un ▲ 'sobreprecio'", () => {
  const r = dias([...estable(15), 800, 800, 1000]);
  assert.deepEqual([r[15].d, r[16].d, r[16].dv], [-200, -200, "16/08/2026"]);
  assert.equal("d" in r[17], false);
});

test("conDelta: un cambio que se sostiene se avisa y en una semana pasa a ser el precio habitual", () => {
  const r = dias([...estable(15), ...estable(10, 1200)]);
  assert.deepEqual([r[15].d, r[15].dv], [200, "16/08/2026"]);
  assert.deepEqual([r[19].d, r[19].dv], [200, "16/08/2026"]); // a los 4 días sigue igual (la app ya lo deja de mostrar)
  assert.equal("d" in r[24], false);                          // a los 9 días ya es lo habitual
  // si después baja a lo de antes, es una baja de verdad
  const r2 = dias([...estable(15), ...estable(10, 1200), 1000]);
  assert.deepEqual([r2[25].d, r2[25].dv], [-200, "26/08/2026"]);
});

test("conDelta: el historial guarda solo los cambios de la ventana (más el que regía al empezar) y dos corridas el mismo día no duplican", () => {
  const r = dias([1000, 1100, ...estable(20, 1100), 1300]);
  assert.deepEqual(r[22].h, { "02/08/2026": 1100, "23/08/2026": 1300 }); // el 1000 del primer día ya no hace falta
  // segunda corrida el mismo día con otro precio: reemplaza el de hoy
  const otra = conDelta({ p: 1250, n: "x" }, r[22], "23/08/2026");
  assert.deepEqual([otra.h, otra.d, otra.dv], [{ "02/08/2026": 1100, "23/08/2026": 1250 }, 150, "23/08/2026"]);
  // …y si la segunda vuelve al de ayer, no queda rastro del cambio
  const vuelta = conDelta({ p: 1100, n: "x" }, r[22], "23/08/2026");
  assert.deepEqual([vuelta.h, "d" in vuelta], [{ "02/08/2026": 1100 }, false]);
});

/* ---------- Farmacity ---------- */
const itemFarma = (name) => ITEMS_FARMACITY.find((i) => i.name === name);
test("Gel de limpieza: es facial; el limpiador de inodoro que aparece al paginar queda afuera", () => {
  const el = elegir(itemFarma("Gel de limpieza"), [
    { nombre: "Limpiador Inodoro Gel Removedor Sarro Pato Marina x 500 ml", precio: 4955, lista: 7623 },
    { nombre: "Gel de Limpieza Get The Look x 130 ml", precio: 5495, lista: 10990 },
    { nombre: "Gel de Limpieza Facial Neutrogena Deep Clean Grapefruit x 150 g", precio: 8236, lista: 8236 },
  ]);
  assert.equal(el.p, 5495);
  assert.match(el.n, /^Gel de Limpieza Get The Look/);
});
test("Protector solar corporal: un envase, el más barato POR LITRO (el tubo de 50 ml pierde), sin líneas infantiles", () => {
  const el = elegir(itemFarma("Protector solar corporal"), [
    { nombre: "Protector Solar Dermaglós Emulsión Fps 50 x 50 ml", precio: 7461, lista: 9948 },            // $149.220/L: el más barato en $
    { nombre: "Protector Solar VN Efecto Seco Fps 30 x 190 ml", precio: 8824, lista: 17648 },              // $46.442/L
    { nombre: "Protector Solar VN Aerosol Fps 30 x 250 ml", precio: 11206, lista: 11206 },                 // $44.824/L ← gana
    { nombre: "Protector Solar en Spray Nivea Kids Protect & Play 5 en 1 Fps 60 x 270 ml", precio: 15369, lista: 15369 }, // kids
    { nombre: "Protector Solar Rayito de Sol Pediatric Fps 65 x 90 g", precio: 16966, lista: 16966 },       // pediátrico
  ]);
  assert.equal(el.p, 11206);
  assert.equal(el.n, "Protector Solar VN Aerosol Fps 30 x 250 ml · $44.824/L");
});

test("Cepillo de dientes: 'Cepillo Dental' de Farmacity cuenta y gana por unidad (pack x4); ni 2x1 de Colgate, ni infantiles, interdentales o portátiles", () => {
  const el = elegir(itemFarma("Cepillo de dientes"), [
    { nombre: "Cepillo de Dientes Colgate Max White Charcoal Cerdas Medianas Blanqueamiento x 2 un", precio: 7455, lista: 7455 },
    { nombre: "Cepillo de Dientes Colgate Max White Charcoal Cerdas Medianas Blanqueamiento x 2 un · 2x1 llevando 2", precio: 3727.5, lista: 7455 }, // $1.864/un: ganaba antes
    { nombre: "Cepillo Dental Farmacity con Capuchón x 4 un", precio: 4910, lista: 9820 },              // $1.228/un ← gana
    { nombre: "Cepillo Dental Farmacity Cerdas Ultra Finas con Capuchón", precio: 1850, lista: 3700 }, // $1.850/un
    { nombre: "Cepillo Dental Infantil Farmacity Suave x 2 un", precio: 1925, lista: 3850 },           // $962/un pero infantil
    { nombre: "Cepillo Interdental Gum Proxabrush ultra fino x 4 Un", precio: 8567, lista: 8567 },
    { nombre: "Cepillo Dental Farmacity Suave Portátil · 2x1 llevando 2", precio: 2050, lista: 4100 },
    { nombre: "Cepillo Dental Colgate Smiles Minions x 2 un", precio: 4023, lista: 6190 },
    { nombre: "Cepillo Dental de Dedo Farmacity Bebé Silicona", precio: 1995, lista: 3990 },
  ]);
  assert.equal(el.p, 4910);
  assert.equal(el.n, "Cepillo Dental Farmacity con Capuchón x 4 un · oferta -50% · $1.228/un");
});

test("promoVtex: detecta 2x1, 3x2 y '2da unidad al X%' en los Teasers", () => {
  const teaser = (n) => ({ PromotionTeasers: [{ Name: n, Conditions: { MinimumQuantity: 2 } }] });
  assert.deepEqual(promoVtex(teaser("2x1 Tu Farmacity#01/08 - 24/08")), { factor: 0.5, txt: "2x1 llevando 2" });
  assert.deepEqual(promoVtex(teaser("3x2 Solo Web")), { factor: 2 / 3, txt: "3x2 llevando 3" });
  assert.deepEqual(promoVtex(teaser("70% en la 2da unidad")), { factor: 0.65, txt: "2da unidad -70% llevando 2" });
  // El formato viejo de VTEX ("<Name>k__BackingField") también cuenta
  assert.deepEqual(promoVtex({ Teasers: [{ "<Name>k__BackingField": "2x1#01/08 - 24/08" }] }), { factor: 0.5, txt: "2x1 llevando 2" });
});

test("promoVtex: los descuentos ya aplicados al precio (DiscountHighLight) no se duplican", () => {
  assert.equal(promoVtex({ DiscountHighLight: [{ "<Name>k__BackingField": "-50% Solo Web" }] }), null);
  assert.equal(promoVtex({}), null);
});

await test("buscarVtex: recorre todas las páginas de 50 (header resources) y para en la última", async () => {
  const producto = (i) => ({ productName: `Pasta Dental ${i} x 90 g`, link: `https://www.farmacity.com/p${i}/p`, items: [{ sellers: [{ commertialOffer: { Price: 1000 + i, AvailableQuantity: 1 } }] }] });
  const pedidas = [];
  const fetchReal = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const desde = Number(url.match(/_from=(\d+)/)[1]);
    pedidas.push(desde);
    const total = 147;
    const data = Array.from({ length: Math.min(50, total - desde) }, (_, i) => producto(desde + i));
    return { ok: true, status: 206, headers: new Headers({ resources: `${desde}-${desde + data.length - 1}/${total}` }), json: async () => data };
  };
  try {
    const pares = await buscarVtex("https://www.farmacity.com", "pasta dental");
    assert.equal(pares.length, 147);
    assert.deepEqual(pedidas, [0, 50, 100]);           // tres páginas, ni una más
    assert.equal(pares[146].nombre, "Pasta Dental 146 x 90 g");
    pedidas.length = 0;
    await buscarVtex("https://www.farmacity.com", "x", 100); // tope: como mucho 2 páginas
    assert.deepEqual(pedidas, [0, 50]);
  } finally { globalThis.fetch = fetchReal; }
});

test("Solo online (VTEX): el highlight 'Solo Web' marca el descuento aplicado; el teaser 'Solo Web' marca solo la promo", () => {
  const T = (n) => ({ "<Name>k__BackingField": n });
  const pares = paresDesdeVtex([
    { productName: "Enjuague Bucal Colgate Total Antisarro x 500 ml", items: [{ sellers: [{ commertialOffer: { Price: 4685, ListPrice: 9370, AvailableQuantity: 1, DiscountHighLight: [T("-50% Solo Web#01/09 - 30/09")] } }] }] },
    { productName: "Enjuague Bucal Colgate Plax Odor Control x 500 ml", items: [{ sellers: [{ commertialOffer: { Price: 7840, ListPrice: 7840, AvailableQuantity: 1, Teasers: [T("2x1 Solo Web#01/09 - 30/09")], PromotionTeasers: [T("2x1 Solo Web#01/09 - 30/09")] } }] }] },
    { productName: "Enjuague Bucal Farmacity Menthol x 250 ml", items: [{ sellers: [{ commertialOffer: { Price: 5150, ListPrice: 5150, AvailableQuantity: 1, Teasers: [T("2x1 Tu Farmacity#01/09 - 21/09")] } }] }] },
    { productName: "Pasta Dental Fluorogel Protect x 60 g", items: [{ sellers: [{ commertialOffer: { Price: 6649, ListPrice: 9499, AvailableQuantity: 1, DiscountHighLight: [T("-30%#01/09 - 30/09")] } }] }] },
  ]);
  assert.equal(pares[0].online, true);                       // -50% Solo Web ya aplicado al precio
  assert.equal("online" in pares[1], false);                 // el precio regular no es online…
  assert.equal(pares[2].online, true);                       // …pero su 2x1 Solo Web sí
  assert.equal("online" in pares[3], false);                 // 2x1 "Tu Farmacity": vale en el local
  assert.equal("online" in pares[4], false);                 // -30% a secas
  const el = elegir({ name: "x", unit: "un", qty: 1, comparaPor: "l", must: [/enjuague/i], reject: [] }, pares.slice(0, 2));
  assert.equal(el.online, true);
  assert.match(el.n, /· solo online$/);
});

test("Solo online (COTO): sale_type 'Exclusivas' o imagen ExclusivoDigital/OfertaDigital marcan la oferta; NoAcumulable no", () => {
  const pares = paresDesdeCoto({ response: { results: [
    { value: "Bocaditos De Pollo Congelados Coto Uni 400 Grm", data: { url: "_/R-1-1-200", store_availability: ["090"], sale_type: ["Exclusivas", "Todas las Ofertas"], price: [{ store: "090", listPrice: 7999, saleImage1: "OfertaDigital.png", saleImage2: "ExclusivoDigital.png" }], discounts: [{ discountText: "2x1", discountPrice: "$3999.50", takingText: "Llevando 2" }] } },
    { value: "Harina De Trigo CHACABUCO Leudante Paquete 1 Kg", data: { url: "_/R-2-2-200", store_availability: ["090"], sale_type: ["Hasta 30% DTO!!", "Todas las Ofertas"], price: [{ store: "090", listPrice: 1579, saleImage1: "NoAcumulable.png" }], discounts: [{ discountText: "25%Dto", discountPrice: "$1183.78", takingText: null }] } },
  ] } });
  assert.deepEqual(pares.map((c) => [c.nombre, !!c.online]), [["Bocaditos De Pollo Congelados Coto Uni 400 Grm", true], ["Bocaditos De Pollo Congelados Coto Uni 400 Grm · 2x1 llevando 2", true], ["Harina De Trigo CHACABUCO Leudante Paquete 1 Kg", false]]);
  const corte = elegirCorte(corteCarne("Falda"), [{ nombre: "Falda X KG", precio: 6999, lista: 6999, cat: BOV, online: true }]);
  assert.deepEqual(corte, { p: 6999, n: "Falda", online: true });
  const FV = "Frescos / Frutas y Verduras / Hortalizas";
  const v = mejorVerdura("Cebolla", null, [{ nombre: "Cebolla A Granel X Kg", precio: 2499, lista: 2499, cat: FV, online: true }]);
  assert.deepEqual(v, { p: 2499, n: "Cebolla A Granel · $2.499/kg · solo online · COTO", s: "coto", u: "kg", online: true });
});

test("paresDesdeVtex: cada candidato lleva el link de su página en DIA/Farmacity (la promo también)", () => {
  const pares = paresDesdeVtex([
    { productName: "Cebolla Elegida Premium x kg", link: "https://diaonline.supermercadosdia.com.ar/cebolla-elegida-premium-x-kg-90141/p",
      items: [{ sellers: [{ commertialOffer: { Price: 2199, ListPrice: 2199, AvailableQuantity: 1, Teasers: [{ "<Name>k__BackingField": "2x1#01/09 - 24/09" }] } }] }] },
    { productName: "Sin stock", link: "https://diaonline.supermercadosdia.com.ar/x/p", items: [{ sellers: [{ commertialOffer: { Price: 100, AvailableQuantity: 0 } }] }] },
    { productName: "Sin link", items: [{ sellers: [{ commertialOffer: { Price: 100, AvailableQuantity: 5 } }] }] },
  ]);
  assert.deepEqual(pares, [
    { nombre: "Cebolla Elegida Premium x kg", precio: 2199, lista: 2199, url: "https://diaonline.supermercadosdia.com.ar/cebolla-elegida-premium-x-kg-90141/p" },
    { nombre: "Cebolla Elegida Premium x kg · 2x1 llevando 2", precio: 1099.5, lista: 2199, url: "https://diaonline.supermercadosdia.com.ar/cebolla-elegida-premium-x-kg-90141/p" },
    { nombre: "Sin link", precio: 100, lista: 100 },
  ]);
});

test("mejor precio con 2x1: el candidato promo gana si el efectivo por unidad es menor", () => {
  const el = elegir(itemFarma("Enjuague bucal"), [
    { nombre: "Enjuague Bucal Colgate Plax Menta Fresca x 500 ml", precio: 4566, lista: 7610 },              // $9.132/L
    { nombre: "Enjuague Bucal Farmacity Menthol x 250 ml · 2x1 llevando 2", precio: 2575, lista: 5150 },     // $10.300/L
    { nombre: "Enjuague Bucal Colgate Total Antisarro x 500 ml · 2x1 llevando 2", precio: 2342.5, lista: 9370 }, // $4.685/L ← gana
  ]);
  assert.equal(el.p, 2343);
  assert.match(el.n, /2x1 llevando 2/);
});

test("Alcohol: 96° para limpieza; el 70% ya diluido no cuenta aunque sea más barato", () => {
  const el = elegir(itemFarma("Alcohol"), [
    { nombre: "Alcohol Etílico Bialcohol Desinfectante 70% x 500 ml", precio: 3438, lista: 4912 },
    { nombre: "Alcohol Etílico Bialcohol 96% Uso Medicinal x 500ml", precio: 3684, lista: 4912 },
  ]);
  assert.equal(el.p, 3684);
  assert.match(el.n, /96%/);
});

test("Alcohol en gel: gana el más barato POR LITRO, ni el de bolsillo ni el kids", () => {
  const el = elegir(itemFarma("Alcohol en gel"), [
    { nombre: "Alcohol en Gel Farmacity Neutro x 65 ml", precio: 2160, lista: 2700 },                    // $33.230/L
    { nombre: "Alcohol en Gel Farmacity Kids Sandía x 25 g", precio: 3192, lista: 3990 },
    { nombre: "Alcohol en Gel Neutro Bialcohol con Válvula Dosificadora x 500ml", precio: 3819, lista: 5876 }, // $7.638/L ← gana
    { nombre: "Alcohol en Gel Farmacity Neutro Dosificador x 980 ml", precio: 8200, lista: 8200 },       // $8.367/L
  ]);
  assert.equal(el.p, 3819);
  assert.match(el.n, /Bialcohol/);
});

test("Desodorante: solo Old Spice en barra; aerosoles y shampoo afuera", () => {
  const el = elegir(itemFarma("Desodorante"), [
    { nombre: "Desodorante para Hombre AXE Gold Vainilla en Aerosol x 150 ml", precio: 4785, lista: 4785 },
    { nombre: "Shampoo Head & Shoulders Old Spice Para Hombres x 180 ml", precio: 5434, lista: 7763 },
    { nombre: "Desodorante Old Spice Fresh x 50 g", precio: 7238, lista: 10340 },
    { nombre: "Desodorante en Barra Old Spice Leña x 50 g", precio: 10340, lista: 10340 },
  ]);
  assert.equal(el.p, 7238);
  assert.match(el.n, /Old Spice Fresh/);
  assert.match(el.n, /oferta -30%/);
});

test("Máquina de afeitar: 3 filos al mejor precio POR UNIDAD (no el pack más chico)", () => {
  const el = elegir(itemFarma("Máquina de afeitar"), [
    { nombre: "Máquina de Afeitar Enjoy Mujer 3 Filos x 2 un", precio: 2625, lista: 5250 },       // $1.313/un
    { nombre: "Máquina de Afeitar Descartable Enjoy 3 Filos Mujer x 5 un", precio: 4025, lista: 8050 }, // $805/un ← gana
    { nombre: "Máquina de Afeitar para Mujer Gillette Venus Original con 3 Hojas", precio: 12075, lista: 17250 },
    { nombre: "Máquina de Afeitar Gillette del Cuerpo x 4 un", precio: 17288, lista: 17288 },     // sin "3 filos"
  ]);
  assert.equal(el.p, 4025);
  assert.match(el.n, /\$805\/un/);
});

test("Preservativos: Prime Mega ('Preservativo de Látex Mega'); los Skyn no", () => {
  const el = elegir(itemFarma("Preservativos"), [
    { nombre: "Preservativos Prime Skyn Extra Large x 3 un", precio: 6300, lista: 7875 },
    { nombre: "Preservativo de Látex Mega x 3 un", precio: 5874, lista: 5874 },
  ]);
  assert.equal(el.p, 5874);
  assert.match(el.n, /Mega/);
});

test("Enjuague bucal: gana el más barato POR LITRO aunque el total sea mayor", () => {
  const el = elegir(itemFarma("Enjuague bucal"), [
    { nombre: "Enjuague Bucal Listerine Whitening x 236 ml", precio: 6692, lista: 6692 },  // $28.356/L
    { nombre: "Enjuague Bucal Listerine Whitening x 473 ml", precio: 9739, lista: 9739 },  // $20.590/L ← gana
  ]);
  assert.equal(el.p, 9739);
  assert.match(el.n, /473 ml/);
});

test("parseQty: 'x 2 un x 50 m' del hilo dental = 100 m", () => {
  assert.deepEqual(parseQty("Hilo Dental Farmacity Sabor Menta x 2 un x 50 m"), { amount: 100, unit: "m" });
});

test("Pasta dental: normaliza por kg", () => {
  const el = elegir(itemFarma("Pasta dental"), [
    { nombre: "Pasta Dental Meraki x 50 g", precio: 4760, lista: 4760 },              // $95.200/kg
    { nombre: "Pasta Dental Colgate Ultra Blanco x 90 g", precio: 3315, lista: 3315 }, // $36.833/kg ← gana
  ]);
  assert.equal(el.p, 3315);
  assert.match(el.n, /\$36\.833\/kg/);
});

/* ---------- Frigorífico Pesce (TiendaNube) ---------- */
const itemPesce = (name) => ITEMS_PESCE.find((i) => i.name === name);

test("parseQty: 'x kilo' sin dígito es 1 kg; '1.5 kilos' también parsea", () => {
  assert.deepEqual(parseQty("MEJILLÓN PELADO x kilo"), { amount: 1, unit: "kg" });
  assert.deepEqual(parseQty("SALMÓN AHUMADO REBANADO x 1.5 kilos"), { amount: 1.5, unit: "kg" });
});

test("paresDesdeTiendaNube: lo agotado queda afuera, salvo que se pida como referencia", () => {
  const html = `<script type="application/ld+json">${JSON.stringify({
    "@type": "ItemList",
    itemListElement: [
      { item: { "@type": "Product", name: "LANGOSTINO PELADO CRUDO x kilo", offers: { price: 30200, availability: "https://schema.org/InStock" } } },
      { item: { "@type": "Product", name: "SALMÓN CONGELADO PORCIONADO X 1 KG", offers: { price: 32000, availability: "https://schema.org/OutOfStock" } } },
    ],
  })}</script>`;
  assert.deepEqual(paresDesdeTiendaNube(html), [{ nombre: "LANGOSTINO PELADO CRUDO x kilo", precio: 30200, lista: 30200 }]);
  assert.equal(paresDesdeTiendaNube(html, true).length, 2); // con agotados, para la referencia SIN STOCK
});

test("Langostinos: el más barato POR KILO sin importar tamaño (la caja de 2 kg gana)", () => {
  const el = elegir(itemPesce("Langostinos"), [
    { nombre: "WOK DE LANGOSTINOS X 500 GR", precio: 24500, lista: 24500 },
    { nombre: "LANGOSTINOS EMPANADOS x 1 kg.", precio: 52800, lista: 52800 },
    { nombre: "LANGOSTINO ENTERO CRUDO NACIONAL x 1 kg.", precio: 24500, lista: 24500 }, // $24.500/kg
    { nombre: "LANGOSTINO ENTERO ECUADOR CAJA x 2 kg.", precio: 26400, lista: 26400 },   // $13.200/kg ← gana
  ]);
  assert.equal(el.p, 26400);
  assert.match(el.n, /CAJA x 2 kg/);
  assert.match(el.n, /\$13\.200\/kg/);
});

test("Mejillones: SOLO pelados, aunque el entero esté más barato", () => {
  const el = elegir(itemPesce("Mejillones"), [
    { nombre: "MEJILLÓN PELADO x kilo", precio: 15300, lista: 15300 },
    { nombre: "MEJILLÓN ENTERO ENVASADOS EN SU JUGO x kilo", precio: 10900, lista: 10900 },
  ]);
  assert.equal(el.p, 15300);
  assert.match(el.n, /PELADO/);
});

test("Salmón: el mejor $/kg aunque sea el combo de 4 kg; ahumado/pasta/blanco afuera", () => {
  const el = elegir(itemPesce("Salmón"), [
    { nombre: "PASTA DE SALMÓN ROSADO PARA RELLENO x kilo", precio: 13200, lista: 13200 },
    { nombre: "SALMÓN REBANADO SABOR AHUMADO x 200grs.", precio: 12700, lista: 12700 },
    { nombre: "SALMÓN CONGELADO PORCIONADO X 1 KG", precio: 32000, lista: 32000 },  // $32.000/kg
    { nombre: "COMBO DE SALMON ROSADO X 2KG", precio: 59000, lista: 59000 },        // $29.500/kg
    { nombre: "COMBO DE SALMON ROSADO X 4KG", precio: 104000, lista: 104000 },      // $26.000/kg ← gana
  ]);
  assert.equal(el.p, 104000);
  assert.match(el.n, /X 4KG/);
  assert.match(el.n, /\$26\.000\/kg/);
});

/* ---------- Verdulería: referencia DIA vs COTO ---------- */
test("regexVerdu: tolera tildes y plurales, respeta palabras (papa ≠ papaya)", () => {
  assert.ok(regexVerdu("Papa").test("Papa Negra x Kg."));
  assert.ok(!regexVerdu("Papa").test("Papaya X Kg"));
  assert.ok(regexVerdu("Limón").test("Limon x Kg."));
  assert.ok(regexVerdu("Verdeo (calor)").test("Cebolla De Verdeo X Uni"));
  assert.ok(regexVerdu("Zapallo anco").test("Zapallo Anco X Kg"));
});

const V = "/Frescos/Frutas y Verduras/Verduras/"; // sección de verdulería de DIA
test("elegirVerdura: $/kg del fresco más barato; conservas, sobrecitos y precios basura afuera", () => {
  const el = elegirVerdura("Tomate", [
    { nombre: "Puré de Tomate Dia 520 Gr.", precio: 690, lista: 690, cat: V },                 // conserva
    { nombre: "Tomate Cubeteado alco 400 Gr.", precio: 1535, lista: 1535, cat: V },            // conserva
    { nombre: "Tomate Comercial en bolsa malla x 1 Kg.", precio: 1990, lista: 1990, cat: V },  // ← gana
    { nombre: "Tomate Redondo x Kg.", precio: 6490, lista: 6490, cat: V },
    { nombre: "Tomate Deshidratado Sobre 30 Gr.", precio: 900, lista: 900, cat: V },           // sobrecito
  ]);
  assert.equal(el.p, 1990);
  assert.equal(el.u, "kg");
  assert.match(el.n, /bolsa malla x 1 Kg\. · \$1\.990\/kg/);
});

test("Verdulería: solo lo que el súper vende en Frutas y Verduras; el nombre no alcanza y sin categoría no entra", () => {
  const H = "Categorias / Frescos / Frutas y Verduras / Hortalizas / Pimientos Morrones";
  const el = elegirVerdura("Morrón", [
    { nombre: "Fetuccini Morrón Don Vicente 500g", precio: 3080, lista: 3080, cat: "Categorias / Almacén / Pasta Seca, Lista y Rellenas" }, // el más barato por kg, pero es Almacén
    { nombre: "Pimientos Morrones Comunes Ciudad Del Lago 210g", precio: 1200, lista: 1200, cat: "Categorias / Almacén / Conservas Vegetal / Pimientos" },
    { nombre: "Morrón Seleccionado SOLIMENO 500g", precio: 2500, lista: 2500, cat: "Categorias / Congelados / Vegetales Congelados" },
    { nombre: "Pimiento Rojo Xkg", precio: 6999, lista: 6999, cat: H },   // ← el fresco
    { nombre: "Pimiento Verde Xkg", precio: 7499, lista: 7499, cat: H },
    { nombre: "Pimiento Amarillo Xkg", precio: 5999, lista: 5999 },       // sin categoría: no se puede asegurar de dónde sale
  ]);
  assert.equal(el.p, 6999);
  assert.match(el.n, /^Pimiento Rojo · \$6\.999\/kg/);
  // COTO mete en Frutas y Verduras elaborados de "cuarta gama" y hasta cereales: ahí sigue actuando RECHAZO_VERDU
  const FV = "Categorias / Frescos / Frutas y Verduras / Verduras";
  assert.equal(elegirVerdura("Ajo", [{ nombre: "Papines Con Ajo Y Romero Cocidos Al Vacío Sueño Verde 400g", precio: 8299, lista: 8299, cat: FV }]), null);
  assert.equal(elegirVerdura("Calabaza", [{ nombre: "Calabaza Cocida Al Vacío Sueño Verde 400g", precio: 7299, lista: 7299, cat: FV }]), null);
  assert.equal(elegirVerdura("Frutilla", [{ nombre: "Almohaditas Frutilla Nutrifoods Xkg 1 Kgm", precio: 10999, lista: 10999, cat: FV }]), null);
  assert.equal(elegirVerdura("Ajo", [{ nombre: "Ajo Gigante X Uni", precio: 1299, lista: 1299, cat: FV }]).u, "un"); // el fresco por unidad sí
  assert.equal(elegirVerdura("Espinaca", [{ nombre: "Ñoquis DIA Espinaca 500 Gr.", precio: 2200, lista: 2200, cat: "/Frescos/Pastas Frescas/Ñoquis/ /Frescos/" }]), null); // "Frescos" a secas no es verdulería
  assert.equal(esDeVerduleria({ cat: "/Frescos/Frutas y Verduras/Frutas/" }), true);
  assert.equal(esDeVerduleria({}), false);
});

test("COTO pesable: el precio es por kilo aunque el nombre diga 'Bolsa Entre 1,5 Kg A 2 Kg' (la papa, 08/09/2026)", () => {
  const H = "Categorias / Frescos / Frutas y Verduras / Hortalizas";
  const groups = [{ group_id: "x", display_name: "Hortalizas", path_list: [{ id: "c", display_name: "Categorias" }, { id: "f", display_name: "Frescos" }, { id: "v", display_name: "Frutas y Verduras" }] }];
  const pares = paresDesdeCoto({ response: { results: [
    { value: "Papa Blanca (Bolsa Entre 1,5 Kg A 2 Kg)", data: { url: "_/R-1-1-200", groups, store_availability: ["090"], product_weighable: 1, product_unit_of_measure: "KGS", price: [{ store: "090", listPrice: 2899 }] } },
    { value: "Papa Asterix X Kg", data: { url: "_/R-2-2-200", groups, store_availability: ["090"], product_weighable: 1, product_unit_of_measure: "KGS", price: [{ store: "090", listPrice: 1999 }] } },
    { value: "Papas Baby HUERTOS DEL RANCO 500g", data: { url: "_/R-3-3-200", groups, store_availability: ["090"], product_weighable: 0, product_unit_of_measure: "UNI", price: [{ store: "090", listPrice: 3999 }] } },
  ] } });
  assert.equal(pares[0].pesable, true);
  assert.equal("pesable" in pares[2], false);
  const el = elegirVerdura("Papa", pares.map((c) => ({ ...c, cat: H })));
  assert.equal(el.p, 1999);                                   // Asterix $1.999/kg; la bolsa NO es $2.899 ÷ 1,5 = $1.933
  assert.equal(elegirVerdura("Papa", [{ ...pares[0], cat: H }]).p, 2899);
  // en elegir() también: un pesable de COTO vale como 1 kg
  assert.equal(elegir({ name: "x", unit: "kg", qty: 1, must: [/papa/i], reject: [] }, [pares[0]]).p, 2899);
});

test("Morrón: SOLO rojo (nunca verde ni amarillo); 'Especial' no es 'especia'", () => {
  const H = "Categorias / Frescos / Frutas y Verduras / Hortalizas";
  const el = elegirVerdura("Morrón", [
    { nombre: "Pimiento Verde Xkg", precio: 4999, lista: 4999, cat: H },     // el más barato, pero verde
    { nombre: "Morrón Verde x Kg.", precio: 8490, lista: 8490, cat: H },
    { nombre: "Pimiento Rojo Xkg", precio: 8499, lista: 8499, cat: H },      // ← gana
    { nombre: "Pimiento Rojo Especial Xkg", precio: 9499, lista: 9499, cat: H },
    { nombre: "Morrón Rojo x Kg.", precio: 9900, lista: 9900, cat: H },
    { nombre: "Pimiento Amarillo Xkg", precio: 8999, lista: 8999, cat: H },
  ]);
  assert.equal(el.p, 8499);
  assert.match(el.n, /^Pimiento Rojo · \$8\.499\/kg/);
  assert.equal(elegirVerdura("Morrón", [{ nombre: "Pimiento Rojo Especial Xkg", precio: 9499, lista: 9499, cat: H }]).p, 9499);
  assert.equal(elegirVerdura("Morrón", [{ nombre: "Pimiento Verde Xkg", precio: 4999, lista: 4999, cat: H }]), null);
});

test("Ajo: se mide POR UNIDAD (cabeza), como se compra en el minorista; la bandeja de dientes por kg no es referencia", () => {
  assert.deepEqual(parseQty("Ajo en malla 2u"), { amount: 2, unit: "un" });
  assert.deepEqual(parseQty("Ajo Malla X 3 Uni"), { amount: 3, unit: "un" });
  const FV = "/Frescos/Frutas y Verduras/Verduras/";
  const el = elegirVerdura("Ajo", [
    { nombre: "Dientes de Ajo Seleccionados 120 Gr.", precio: 2690, lista: 2690, cat: FV }, // $22.417/kg: antes ganaba por ser "por kilo"
    { nombre: "Ajo X 2 Ud.", precio: 2490, lista: 2490, cat: FV },                        // $1.245/un
    { nombre: "Ajo Malla X 3 Uni", precio: 1249, lista: 1249, cat: FV },                  // $416/un ← gana
    { nombre: "Ajo en malla 2u", precio: 1149, lista: 1149, cat: FV },                    // $575/un ("ajo en" ya no lo rechaza)
    { nombre: "Ajo Gigante X Uni", precio: 999, lista: 999, cat: FV },
    { nombre: "Ajo en polvo La Parmesana 15g", precio: 900, lista: 900, cat: FV },        // sigue rechazado
  ]);
  // el precio del ítem es el PRODUCTO (la malla completa, lo que se paga); el $/unidad queda en la nota
  assert.deepEqual(el, { p: 1249, n: "Ajo Malla X 3 Uni · $416/un", u: "un", v: 1249 / 3 });
  // entre comercios se compara por unidad, no por paquete: DIA "x 2" a $1.245/un pierde contra la malla de 3 a $416/un
  const m = mejorVerdura("Ajo", [{ nombre: "Ajo X 2 Ud.", precio: 2490, lista: 2490, cat: FV }], [{ nombre: "Ajo Malla X 3 Uni", precio: 1249, lista: 1249, cat: FV }]);
  assert.deepEqual(m, { p: 1249, n: "Ajo Malla X 3 Uni · $416/un · COTO", s: "coto", u: "un" });
  const m2 = mejorVerdura("Ajo", [{ nombre: "Ajo X 2 Ud.", precio: 700, lista: 700, cat: FV }], [{ nombre: "Ajo Malla X 3 Uni", precio: 1249, lista: 1249, cat: FV }]);
  assert.equal(m2.p, 700); // $350/un en DIA: gana aunque… es el paquete más barato también; lo que se paga es $700
});

test("regexVerdu: límites de palabra con tildes (Ananá x Kg) y Calabaza = zapallo del súper, sin el anco ni el zapallito", () => {
  assert.ok(regexVerdu("Ananá").test("Ananá x Kg."));
  assert.ok(regexVerdu("Ananá").test("Anana Xkg"));
  assert.ok(!regexVerdu("Banana").test("Bananita Dolca"));
  assert.ok(regexVerdu("Calabaza").test("Zapallo x Kg."));
  assert.ok(!regexVerdu("Calabaza").test("Zapallo Anco X Kg"));
  assert.ok(!regexVerdu("Calabaza").test("Zapallito Redondo X Kg"));
  const FV = "/Frescos/Frutas y Verduras/Frutas/";
  const el = elegirVerdura("Frutilla", [
    { nombre: "Chis Buby Frutilla Nikitos Paq 80 Grm", precio: 959, lista: 959, cat: FV }, // cereal mal categorizado, más barato por kg
    { nombre: "Frutillas x 250g", precio: 3199, lista: 3199, cat: FV },
    { nombre: "Frutilla en Cubeta 250 Gr.", precio: 4590, lista: 4590, cat: FV },
  ]);
  assert.equal(el.p, 12796);
});

test("Categorías por fuente: DIA junta `categories`, COTO junta groups + path_list; la promo hereda la categoría", () => {
  const [d] = paresDesdeVtex([{ productName: "Cebolla Elegida Premium x Kg.", categories: ["/Frescos/Frutas y Verduras/Verduras/", "/Frescos/Frutas y Verduras/", "/Frescos/"],
    items: [{ sellers: [{ commertialOffer: { Price: 2199, ListPrice: 2199, AvailableQuantity: 1 } }] }] }]);
  assert.equal(d.cat, "/Frescos/Frutas y Verduras/Verduras/ /Frescos/Frutas y Verduras/ /Frescos/");
  const groups = [
    { group_id: "catv00003312", display_name: "Hortalizas", path_list: [{ id: "categoria", display_name: "Categorias" }, { id: "catv00001255", display_name: "Frescos" }, { id: "catv00003285", display_name: "Frutas y Verduras" }] },
    { group_id: "catv00003372", display_name: "Pimientos Morrones", path_list: [{ id: "categoria", display_name: "Categorias" }, { id: "catv00001255", display_name: "Frescos" }, { id: "catv00003285", display_name: "Frutas y Verduras" }, { id: "catv00003312", display_name: "Hortalizas" }] },
  ];
  assert.equal(catCoto(groups), "Categorias / Frescos / Frutas y Verduras / Hortalizas / Pimientos Morrones");
  assert.equal(catCoto(undefined), "");
  const pares = paresDesdeCoto({ response: { results: [{ value: "Pimiento Rojo Xkg", data: { url: "_/R-1-1-200", groups, store_availability: ["090"], price: [{ store: "090", listPrice: 6999 }], discounts: [{ discountText: "2x1", discountPrice: "$3499.50", takingText: "Llevando 2" }] } }] } });
  assert.equal(pares.length, 2);
  assert.ok(pares.every((c) => /Frutas y Verduras/.test(c.cat)));
});

test("mejorVerdura: gana el más barato entre DIA y COTO, y un COTO absurdo (<40 % de DIA) se descarta", () => {
  const dia = [{ nombre: "Cebolla Comercial en bolsa malla x Kg.", precio: 1990, lista: 1990, cat: V }];
  const cotoBasura = [{ nombre: "Cebolla Roja Bolsa X 1 Kgm", precio: 299, lista: 299, cat: "Categorias / Frescos / Frutas y Verduras / Hortalizas" }];
  const cotoReal = [{ nombre: "Cebolla A Granel X Kg", precio: 1499, lista: 1499, cat: "Categorias / Frescos / Frutas y Verduras / Hortalizas" }];
  assert.deepEqual(mejorVerdura("Cebolla", dia, cotoBasura), { p: 1990, n: "Cebolla Comercial en bolsa malla · $1.990/kg · DIA", s: "dia", u: "kg" });
  assert.deepEqual(mejorVerdura("Cebolla", dia, cotoReal), { p: 1499, n: "Cebolla A Granel · $1.499/kg · COTO", s: "coto", u: "kg" });
  assert.equal(mejorVerdura("Cebolla", null, null), null);
});

/* ---------- Otros lugares (Carmín / Laur / Asia Oriental) ---------- */
test("paresDesdeTiendaNube: productos desde JSON-LD (ItemList y Product sueltos)", () => {
  const html = `<script type="application/ld+json">{"@type":"ItemList","itemListElement":[
    {"@type":"ListItem","item":{"@type":"Product","name":"MIX DE HONGOS IQF (500G) - BIOMAC","offers":{"price":7702.39}}},
    {"@type":"ListItem","item":{"@type":"Product","name":"Sin precio","offers":{}}}
  ]}</script>`;
  assert.deepEqual(paresDesdeTiendaNube(html), [{ nombre: "MIX DE HONGOS IQF (500G) - BIOMAC", precio: 7702.39, lista: 7702.39 }]);
});

test("Frutos del Are, New Garden y TiendaNube: la página del producto viaja con el candidato", () => {
  assert.equal(paresProductoFa({ name: "Comino en grano x 50 gr", permalink: "https://frutosare.com.ar/producto/comino-en-grano/", prices: { price: "1200", currency_minor_unit: 0 } })[0].url,
    "https://frutosare.com.ar/producto/comino-en-grano/");
  const padre = { name: "Nueces mariposa", permalink: "https://frutosare.com.ar/producto/nueces-mariposa/", variations: [{ id: 7, attributes: [{ value: "500GS" }] }] };
  const [v] = paresVariacionesFa(padre, [{ id: 7, permalink: "https://frutosare.com.ar/producto/nueces-mariposa/?attribute_peso=500GS", prices: { price: "9000", currency_minor_unit: 0 } }]);
  assert.equal(v.url, "https://frutosare.com.ar/producto/nueces-mariposa/?attribute_peso=500GS");
  const [sinPermalinkPropio] = paresVariacionesFa(padre, [{ id: 7, prices: { price: "9000", currency_minor_unit: 0 } }]);
  assert.equal(sinPermalinkPropio.url, "https://frutosare.com.ar/producto/nueces-mariposa/"); // respaldo: la del padre
  const [ng] = paresDesdeNewGarden({ data: { products: { items: [{ name: "Piñones 50g", url_key: "pi-ones-x-50-g", url_suffix: ".html", price_range: { minimum_price: { final_price: { value: 5000 } } } }] } } });
  assert.equal(ng.url, "https://newgarden.com.ar/pi-ones-x-50-g.html");
  const html = '<script type="application/ld+json">' + JSON.stringify({ "@type": "Product", name: "MEJILLÓN PELADO x kilo", offers: { price: 12000, availability: "https://schema.org/InStock", url: "https://www.tiendapesce.com.ar/productos/mejillon-pelado-x-kilo/" } }) + "</script>";
  assert.equal(paresDesdeTiendaNube(html)[0].url, "https://www.tiendapesce.com.ar/productos/mejillon-pelado-x-kilo/");
});

test("referenciaVerdu: si DIA y COTO respondieron y ninguno la vende, p: 0 (se borra el precio viejo); si una búsqueda falló, null (se conserva)", () => {
  const soloFantasma = paresDesdeCoto({ response: { results: [{ value: "Cúrcuma X Kg", data: { url: "_/R-1-1-200", store_availability: [], price: [{ store: "090", listPrice: 1799 }] } }] } });
  assert.deepEqual(soloFantasma, []); // el único candidato era un SKU fantasma
  assert.deepEqual(referenciaVerdu("Cúrcuma", [{ nombre: "Cúrcuma Molida 50 g", precio: 1499, lista: 1499, cat: "/Almacén/Especias/" }], soloFantasma), { p: 0, n: "hoy ni DIA ni COTO la venden fresca" }); // la molida es especia de Almacén
  assert.equal(referenciaVerdu("Cúrcuma", null, soloFantasma), null);      // DIA no respondió: no se borra nada
  assert.equal(referenciaVerdu("Cúrcuma", [], null), null);                // COTO no respondió
  assert.equal(referenciaVerdu("Cebolla", [{ nombre: "Cebolla x kg", precio: 1990, lista: 1990, cat: V }], []).p, 1990); // con match, lo de siempre
  assert.equal("d" in conDelta({ p: 2499, n: "Cebolla" }, { p: 0, n: "sin referencia" }, "08/09/2026"), false); // volver a tener precio no es una "suba"
});

test("Verdulería: la referencia y cada opción del pick recuerdan la página del ganador", () => {
  const dia = [{ nombre: "Cebolla Comercial en bolsa malla 1 kg", precio: 1990, lista: 1990, url: "https://diaonline.supermercadosdia.com.ar/cebolla-1/p", cat: V }];
  const coto = [{ nombre: "Cebolla A Granel X Kg", precio: 1499, lista: 1499, url: "https://www.coto.com.ar/productos/_/R-00000602-00000602-200", cat: "Frescos / Frutas y Verduras / Hortalizas" }];
  assert.equal(elegirVerdura("Cebolla", dia).url, "https://diaonline.supermercadosdia.com.ar/cebolla-1/p");
  assert.deepEqual(mejorVerdura("Cebolla", dia, coto), { p: 1499, n: "Cebolla A Granel · $1.499/kg · COTO", s: "coto", u: "kg", url: "https://www.coto.com.ar/productos/_/R-00000602-00000602-200" });
  assert.deepEqual(mejorVerdura("Cebolla", dia, null), { p: 1990, n: "Cebolla Comercial en bolsa malla 1 kg · $1.990/kg · DIA", s: "dia", u: "kg", url: "https://diaonline.supermercadosdia.com.ar/cebolla-1/p" });
});

test("productoDePagina: el producto principal sale del bloque de analytics", () => {
  const p = productoDePagina('x{"item_id":"1","item_name":"Aceto Balsamico Millan","price":6240,"item_category2":"x"}');
  assert.deepEqual(p, { nombre: "Aceto Balsamico Millan", precio: 6240, lista: 6240 });
});

test("Laur: -15% pagando por transferencia, leído de la propia página (bloque de medios de pago de TiendaNube, 01/12/2026)", () => {
  // Tal cual viene en el HTML: el % y el texto separados por etiquetas, y los otros medios en 0%
  const pagos = `<div class="js-info-payment-method"> <span>0%</span> de descuento pagando con Tarjetas de crédito </div>
    <div class="js-info-payment-method"><span class="text-accent">15%</span> de descuento pagando con EFECTIVO UNICAMENTE RETIRO EN EL LOCAL</div>
    <div class="js-info-payment-method"><span class="text-accent">15%</span> de descuento <strong>pagando con Transferencia o depósito bancario</strong></div>`;
  assert.equal(dtoTransferencia(pagos), 15);
  assert.equal(dtoTransferencia("<span>0%</span> de descuento pagando con Transferencia"), 0);
  assert.equal(dtoTransferencia("sin medios de pago"), 0);
  const html = (nombre, precio) => `x{"item_name":"${nombre}","price":${precio}}x` + pagos;
  const item = (n) => ITEMS_OTROS.find((i) => i.name === n);
  for (const n of ["Aceite de oliva Laur 500 ml", "Aceto balsámico Millán 2 L", "Vinagre de manzana Lucaévivo", "Vinagre de vino blanco Lucaévivo", "Vinagre de vino tinto Lucaévivo"]) {
    assert.ok(item(n) && item(n).transferencia, `${n}: falta en el robot o sin transferencia`);
    assert.match(item(n).url, /^https:\/\/www\.laurbuenosaires\.com\/productos\//);
  }
  assert.deepEqual(precioDePagina(item("Aceite de oliva Laur 500 ml"), html("Aceite de Oliva Laur Virgen Extra 500ml", 16164)), {
    p: 13739, n: "Aceite de Oliva Laur Virgen Extra 500ml · -15% por transferencia (lista $16.164)",
    url: "https://www.laurbuenosaires.com/productos/laur-virgen-extra-500ml-sin-tacc/",
  });
  assert.equal(precioDePagina(item("Vinagre de vino tinto Lucaévivo"), html("Vinagre de vino tinto LUCA\\u00e9VIVO", 7400)).p, 6290);
  // Si Laur deja de anunciar el dto, vuelve al precio de lista (sin nota de transferencia)
  assert.deepEqual(precioDePagina(item("Vinagre de manzana Lucaévivo"), `x{"item_name":"Vinagre de manzana LUCAéVIVO","price":7400}x`),
    { p: 7400, n: "Vinagre de manzana LUCAéVIVO", url: "https://www.laurbuenosaires.com/productos/vinagre-de-manzana-lucaevivo/" });
  // La caja x3 o el otro vinagre no pasan por la botella pedida
  assert.equal(precioDePagina(item("Vinagre de manzana Lucaévivo"), html("Vinagres LUCAéVIVO", 22000)), null);
  assert.equal(precioDePagina(item("Vinagre de vino blanco Lucaévivo"), html("Vinagre de vino tinto LUCAéVIVO", 7400)), null);
  assert.equal(precioDePagina(item("Aceite de oliva Laur 500 ml"), html("Laur Virgen Extra 1L Sin Tacc Aceite de Oliva", 30000)), null);
});

test("Asia Oriental: Squid 300 ml y Kikkoman 500 ml por página fija, sin dto de transferencia; sin stock se avisa (09/12/2026)", () => {
  const item = (n) => ITEMS_OTROS.find((i) => i.name === n);
  const pescado = item("Salsa de pescado Squid 300 ml");
  const soja = item("Salsa de soja Kikkoman 500 ml");
  assert.ok(pescado && soja);
  assert.ok(!pescado.transferencia && !soja.transferencia);
  assert.equal(item("Salsa de soja Lee Kum Kee premium"), undefined);
  // Tal cual sirve la página TiendaNube: analytics + variantes del producto principal (escapadas en el atributo)
  const variantes = (disp) => `<div data-variants="${JSON.stringify([{ product_id: 1, price_number: 3800, stock: disp ? 27 : 0, available: disp }]).replace(/"/g, "&quot;")}"></div>`;
  const pagina = (nombre, precio, disp, extra = "") => `x{"item_name":"${nombre}","price":${precio}}x` + variantes(disp) + extra;
  // La página de la salsa de pescado no dice la marca en el nombre: vale si la página nombra a Squid
  assert.deepEqual(precioDePagina(pescado, pagina("SALSA DE PESCADO 300 ML.", 3800, true, "<p>la SALSA DE PESCADO de SQUID BREND</p>")),
    { p: 3800, n: "SALSA DE PESCADO 300 ML.", url: "https://asiabaires.mitiendanube.com/productos/salsa-de-pescado-300-ml/" });
  assert.equal(precioDePagina(pescado, pagina("SALSA DE PESCADO 300 ML.", 3800, true, "<p>Thai Dancer</p>")), null); // otra marca
  assert.equal(precioDePagina(pescado, pagina("SALSA DE PESCADO SQUID 725ML", 8800, true, "squid")), null);        // otro tamaño
  // Kikkoman: la de 500 (Asia Oriental la rotula "500 GR."), no la baja en sodio ni la teriyaki
  assert.deepEqual(precioDePagina(soja, pagina("SALSA DE SOJA KIKKOMAN 500 GR.", 8500, false)),
    { p: 8500, n: "SALSA DE SOJA KIKKOMAN 500 GR. · SIN STOCK hoy", url: "https://asiabaires.mitiendanube.com/productos/salsa-de-soja-kikkoman-500-ml/" });
  assert.equal(precioDePagina(soja, pagina("SALSA DE SOJA KIKKOMAN 500 GR.", 8500, true)).n, "SALSA DE SOJA KIKKOMAN 500 GR.");
  assert.equal(precioDePagina(soja, pagina("SALSA DE SOJA BAJA EN SODIO 500 ML KIKKOMAN", 8900, true)), null);
  assert.equal(precioDePagina(soja, pagina("SALSA DE SOJA KIKKOMAN 1 L.", 14000, true)), null);
  // sinStockDePagina: sin variantes, no se marca; con alguna disponible, hay stock
  assert.equal(sinStockDePagina("sin variantes"), false);
  assert.equal(sinStockDePagina(`<div data-variants="${JSON.stringify([{ available: false }, { available: true }]).replace(/"/g, "&quot;")}">`), false);
});

test("Aceto: el bidón de 2 L de Laur; si la página pasa a ser otro envase, no vale (01/12/2026)", () => {
  const aceto = ITEMS_OTROS.find((i) => i.name === "Aceto balsámico Millán 2 L");
  assert.match(aceto.url, /^https:\/\/www\.laurbuenosaires\.com\/productos\//);
  const vale = (nombre) => aceto.must.every((re) => re.test(nombre));
  const pagina = productoDePagina('x{"item_name":"Aceto Bals\\u00e1mico Millan 2L","price":36846,"item_brand":"Mill\\u00e1n"}'); // tal cual la sirve Laur
  assert.deepEqual(pagina, { nombre: "Aceto Balsámico Millan 2L", precio: 36846, lista: 36846 });
  assert.ok(vale(pagina.nombre));
  assert.ok(vale("Aceto Balsámico Millán 2 Lts"));
  assert.ok(!vale("Aceto Millan 250ml Sin Tacc"));       // la botella de antes
  assert.ok(!vale("Aceto Millan x 30ml"));
  assert.ok(!vale("Combo Aceto Balsámico Millan x6"));
});


/* ---------- Mercado Central: referencia mayorista para Verdulería ---------- */
const L = (variedad, moda) => ({ variedad, procedencia: "BS. AS.", envase: "CA", kg: 10, calidad: "1A", tamano: "", grado: "", bulto: {}, kilo: { max: moda + 100, moda, min: moda - 100 } });
const ULTIMO = {
  frutas: { fecha: "2026-09-04", especies: {
    "PALTA": { kilo: 4746.36, lineas: [L("HASS", 5000), L("TORRES", 4492.72)] },
    "MAMON": { kilo: 3300, lineas: [L("", 3300)] },
    "ARANDANO": { kilo: 18666.7, lineas: [L("", 18666.7)] },
  } },
  hortalizas: { fecha: "2026-09-03", especies: {
    "PAPA": { kilo: 1134.22, lineas: [L("AGATA", 1100), L("SPUNTA", 1168.44)] },
    "TOMATE": { kilo: 3008.89, lineas: [L("CHERRY", 6000), L("PERITA", 2100), L("REDONDO", 2000), L("REDONDO", 2400)] },
    "PIMIENTO": { kilo: 2910.42, lineas: [L("JALAPEÑO", 4000), { ...L("MORRON", 3500), grado: "R/I" }, { ...L("MORRON", 2125), grado: "V/I" }, { ...L("MORRON", 2875), grado: "R/I" }, L("VINAGRE", 3000)] }, // el color va en el grado
    "ZAPALLITO": { kilo: 1648.15, lineas: [L("REDONDO", 1648.15)] },   // sin LARGO ese día
    "CILANDRO": { kilo: 11000, lineas: [L("", 11000)] },
    "ACUSAY": { kilo: 765, lineas: [L("", 765)] },
    "PACK CHOY": { kilo: 3000, lineas: [L("", 3000)] },
    "REP.BRUSEL": { kilo: 4200, lineas: [L("", 4200)] },
  } },
};

test("Verdulería v32: el Apio va en Aromáticos (no en Crudos) y Sartén suma Pak choi y Repollitos de Bruselas", () => {
  assert.deepEqual(VERDU_PICKS["Aromáticos"], ["Apio", "Puerro (frío)", "Verdeo (calor)"]);
  assert.ok(!VERDU_PICKS["Crudos de ensalada"].includes("Apio"));
  assert.ok(VERDU_PICKS["Verduras de sartén"].includes("Pak choi") && VERDU_PICKS["Verduras de sartén"].includes("Repollitos de Bruselas"));
  assert.ok(!VERDU_PICKS["Aromáticos de cocción"]);
});
test("Verdulería v33: Crudos de ensalada suma las achicorias (Achicoria, Escarola, Radicchio) en orden alfabético", () => {
  assert.deepEqual(VERDU_PICKS["Crudos de ensalada"], ["Achicoria", "Berro", "Escarola", "Lechuga", "Rabanitos", "Radicchio", "Radicheta", "Rúcula"]);
});
test("regexVerdu: Radicchio (también 'Radiccio') no se confunde con la Radicheta", () => {
  const re = regexVerdu("Radicchio");
  assert.match("Radicchio X Kg", re);
  assert.match("Radiccio rojo", re);
  assert.doesNotMatch("Radicheta X Kg", re);
  assert.doesNotMatch("Radicchio X Kg", regexVerdu("Radicheta"));
  assert.match("Achicoria orgánica CIDEL x Kg", regexVerdu("Achicoria"));
});
test("regexVerdu: Pak choi con sus grafías (COTO: 'Acelga Hidroponica Pack Choi') y Repollitos de Bruselas en singular", () => {
  const pak = regexVerdu("Pak choi"), rep = regexVerdu("Repollitos de Bruselas");
  for (const t of ["Acelga Hidroponica Pack Choi Compostela 1u", "Pak Choi X Kg", "Bok Choy bandeja"]) assert.match(t, pak);
  assert.doesNotMatch("Acelga X Uni", pak);
  for (const t of ["Repollito De Bruselas X Kg", "Repollitos de Bruselas bandeja 500 g"]) assert.match(t, rep);
  assert.doesNotMatch("Repollo Blanco X Kg", rep);
});

test("MC_VERDU: todos los ítems simples y todas las opciones de los picks de Verdulería tienen especie del Mercado", () => {
  for (const n of [...VERDU_SIMPLES, ...Object.values(VERDU_PICKS).flat()]) assert.ok(MC_VERDU[n], `falta ${n}`);
});
test("mcParaVerdu: especie → $/kg de Prom.Esp. con fecha dd/mm/aaaa del rubro; sin etiqueta si se llama igual", () => {
  const m = mcParaVerdu(ULTIMO);
  assert.deepEqual(m["Papa"], { p: 1134, f: "03/09/2026" });
  assert.deepEqual(m["Palta"], { p: 4746, f: "04/09/2026" });
  assert.deepEqual(m["Arándanos"], { p: 18667, f: "04/09/2026" });        // plural de la app = ARANDANO
  assert.deepEqual(m["Pak choi"], { p: 3000, f: "03/09/2026", n: "Pack choy" });              // otra grafía: se aclara
  assert.deepEqual(m["Repollitos de Bruselas"], { p: 4200, f: "03/09/2026" });              // etiqueta fija = nombre de la app: sin "Rep.brusel"
});
test("mcParaVerdu: con `var` promedia SOLO esa variedad (Tomate redondo, no cherry) y etiqueta la diferencia", () => {
  const m = mcParaVerdu(ULTIMO);
  assert.deepEqual(m["Tomate"], { p: 2200, f: "03/09/2026", n: "Tomate redondo" });
  assert.deepEqual(m["Morrón"], { p: 3188, f: "03/09/2026", n: "Pimiento morron rojo" }); // solo las filas rojas (R/I): (3500 + 2875) / 2
  assert.deepEqual(m["Zapallito"], { p: 1648, f: "03/09/2026", n: "Zapallito redondo" });
  assert.equal(m["Zucchini"], undefined);                                  // no hubo ZAPALLITO LARGO ese día
});
test("mcParaVerdu: grafías alternativas del Mercado (MAMON = papaya, ACUSAY = hakusay, CILANDRO) y lo ausente queda afuera", () => {
  const m = mcParaVerdu(ULTIMO);
  assert.deepEqual(m["Papaya"], { p: 3300, f: "04/09/2026", n: "Mamon" });
  assert.deepEqual(m["Hakusay"], { p: 765, f: "03/09/2026", n: "Acusay" });
  assert.deepEqual(m["Cilantro"], { p: 11000, f: "03/09/2026", n: "Cilandro" });
  assert.equal(m["Caqui"], undefined);
  assert.equal(m["Banana"], undefined);
  assert.deepEqual(mcParaVerdu(null), {});
});
test("aplicarMC: pone mc en simples y en cada opción del pick (también sin precio minorista); lo que no cotizó hoy pierde el mc viejo", () => {
  const precios = {
    "Papa": { p: 2390, n: "Papa Negra · DIA", s: "dia", u: "kg" },
    "Tomate": { p: 1990, n: "Tomate · DIA", s: "dia", u: "kg", mc: { p: 9999, f: "01/01/2026" } },
    "Fruta": { p: 799, n: "la más barata hoy: Pomelo", s: "coto", u: "kg", op: { "Pomelo": { p: 799, s: "coto", u: "kg" }, "Banana": { p: 3990, s: "dia", u: "kg", mc: { p: 1, f: "01/01/2026" } } } },
  };
  const n = aplicarMC(precios, { "Papa": { p: 1134, f: "03/09/2026" }, "Papaya": { p: 3300, f: "04/09/2026", n: "Mamon" } }, {});
  assert.equal(n, 2);
  assert.deepEqual(precios["Papa"].mc, { p: 1134, f: "03/09/2026" });
  assert.equal(precios["Tomate"].mc, undefined);                           // mc viejo fuera: hoy no cotizó
  assert.equal(precios["Tomate"].p, 1990);                                 // el minorista no se toca
  assert.deepEqual(precios["Fruta"].op["Papaya"], { mc: { p: 3300, f: "04/09/2026", n: "Mamon" } });
  assert.deepEqual(precios["Fruta"].op["Pomelo"], { p: 799, s: "coto", u: "kg" });
  assert.deepEqual(precios["Fruta"].op["Banana"], { p: 3990, s: "dia", u: "kg" });
});
test("aplicarMC: si el Mercado falló (mapa null) se conservan los mc anteriores", () => {
  const previo = { "Papa": { p: 2000, mc: { p: 1100, f: "02/09/2026" } }, "Fruta": { p: 700, op: { "Banana": { p: 3990, s: "dia", u: "kg", mc: { p: 1458, f: "02/09/2026" } } } } };
  const precios = { "Papa": { p: 2390, n: "Papa Negra · DIA", s: "dia", u: "kg" }, "Fruta": { p: 799, op: { "Banana": { p: 3990, s: "dia", u: "kg" } } } };
  assert.equal(aplicarMC(precios, null, previo), 2);
  assert.deepEqual(precios["Papa"].mc, { p: 1100, f: "02/09/2026" });
  assert.deepEqual(precios["Fruta"].op["Banana"].mc, { p: 1458, f: "02/09/2026" });
});

/* ---------- DIA: stock por tienda (DIA_SUCURSALES, 12/2026) ----------
   Los números de tienda de estos tests son inventados. */
import { numeroDeTienda, tiendasDesdePuntos, juntarTiendas, coincide, REFERENCIAS } from "./sucursales-dia.mjs";

test("leerTiendasDia: toma los números tal cual (sin completar con ceros), en orden y sin repetir", () => {
  assert.deepEqual(leerTiendasDia("[9001, 77]"), ["9001", "77"]);
  assert.deepEqual(leerTiendasDia("9001,077 ; 9001"), ["9001", "77"]);
  assert.deepEqual(leerTiendasDia(""), []);
  assert.deepEqual(leerTiendasDia(undefined), []);
});

test("paresDesdeVtex: cada candidato lleva el SKU del producto (para preguntar el stock por tienda); sin itemId no viaja", () => {
  const prod = (itemId) => [{ productName: "Yerba X 1 Kg.", link: "https://dia/yerba/p", categories: ["/Almacén/"],
    items: [{ ...(itemId ? { itemId } : {}), sellers: [{ commertialOffer: { Price: 5208, ListPrice: 5208, AvailableQuantity: 9 } }] }] }];
  assert.equal(paresDesdeVtex(prod("269577"))[0].sku, "269577");
  assert.equal("sku" in paresDesdeVtex(prod(null))[0], false);
});

test("disponiblesDeSimulacion: del carrito de DIA a { sku: hay o no hay }; una tienda que no existe da null", () => {
  assert.deepEqual(disponiblesDeSimulacion({ items: [{ id: "1", availability: "available" }, { id: "2", availability: "withoutStock" }, { id: "3", availability: "cannotBeDelivered" }] }),
    { "1": true, "2": false, "3": false });
  assert.equal(disponiblesDeSimulacion({ items: [], messages: [{ code: "ORD027" }] }), null);
  assert.equal(disponiblesDeSimulacion(null), null);
});

test("sucDeTiendas: posiciones de la lista con stock; la tienda que no respondió no cuenta ni se da por 'sin stock'", () => {
  const A = { "1": true, "2": false, "3": true };
  const B = { "1": true, "2": false, "3": false };
  assert.deepEqual(sucDeTiendas(["1", "2", "3"], [A, B]), { suc: { "1": [1, 2], "2": [], "3": [1] }, fallidas: [] });
  // la segunda de la lista no respondió: se informa lo de las otras y se avisa cuál falló, por posición
  assert.deepEqual(sucDeTiendas(["1", "2"], [A, null, B]), { suc: { "1": [1, 3], "2": [] }, fallidas: [2] });
  // si no respondió ninguna no se publica nada (no se puede decir "sin stock")
  assert.deepEqual(sucDeTiendas(["1"], [null, null]), { suc: null, fallidas: [1, 2] });
  assert.doesNotMatch(JSON.stringify(sucDeTiendas(["1"], [A, B])), /9001|ardiaprod/);
});

test("sucursales-dia: de los puntos de retiro de DIA sale el número de cada tienda, sin repetir", () => {
  assert.equal(numeroDeTienda("ardiaprod9001_pup9001P"), "9001");
  assert.equal(numeroDeTienda("otra-cosa"), "");
  const tiendas = tiendasDesdePuntos({ items: [
    { distance: 0.12, pickupPoint: { id: "ardiaprod9001_pup9001P", friendlyName: "Retiro en Tienda Centro P", address: { street: "Av. Siempreviva", number: "742", neighborhood: "Centro", city: "Springfield", state: "Provincia de Buenos Aires" } } },
    { distance: 0.5, pickupPoint: { id: "ardiaprod9001_pup9001B", friendlyName: "Retiro en Tienda", address: { street: "Av. Siempreviva", number: "742", city: "Springfield" } } },
    { distance: 1.4, pickupPoint: { id: "ardiaprod77_pup77P", friendlyName: "Retiro en Tienda", address: { street: "Calle Falsa", number: "123", city: "Springfield" } } },
    { pickupPoint: { id: "sin-numero", address: {} } },
  ] });
  assert.deepEqual(tiendas, [
    { numero: "9001", nombre: "Centro P", direccion: "Av. Siempreviva 742", ciudad: "Centro, Springfield", provincia: "Buenos Aires", km: 0.12 },
    { numero: "77", nombre: "", direccion: "Calle Falsa 123", ciudad: "Springfield", provincia: "", km: 1.4 },
  ]);
  assert.deepEqual(tiendasDesdePuntos(null), []);
});

test("sucursales-dia --todas: junta lo de todos los puntos consultados sin repetir, ordena por provincia y ciudad, y filtra por texto", () => {
  const t = (numero, provincia, ciudad, direccion, nombre = "") => ({ numero, nombre, direccion, ciudad, provincia, km: 1 });
  const todas = juntarTiendas([
    [t("3", "Santa Fé", "Rosario", "San Martín 100"), t("1", "Buenos Aires", "Centro, Quilmes", "Mitre 50", "Quilmes P")],
    [t("1", "Buenos Aires", "Centro, Quilmes", "Mitre 50", "Quilmes P"), t("2", "Buenos Aires", "Bernal, Quilmes", "Belgrano 9"), t("4", "Buenos Aires", "Avellaneda", "Alsina 1")],
  ]);
  assert.deepEqual(todas.map((x) => x.numero), ["4", "2", "1", "3"]); // Buenos Aires (Avellaneda, Quilmes ×2) y después Santa Fé
  assert.deepEqual(todas.filter((x) => coincide(x, "QUILMES")).map((x) => x.numero), ["2", "1"]);
  assert.deepEqual(todas.filter((x) => coincide(x, "santa fe")).map((x) => x.numero), ["3"]);  // sin tildes
  assert.deepEqual(todas.filter((x) => coincide(x, "mitre")).map((x) => x.numero), ["1"]);     // por calle
  assert.equal(todas.filter((x) => coincide(x, "")).length, 4);
  assert.ok(REFERENCIAS.length > 50 && REFERENCIAS.every((cp) => /^\d{4}$/.test(cp)) && new Set(REFERENCIAS).size === REFERENCIAS.length);
});

/* ---------- COTO: listado de sucursales con dato de stock (npm run sucursales-coto) ----------
   Los códigos y las sucursales de estos tests son inventados. */
import * as sucCoto from "./sucursales-coto.mjs";

test("sucursales-coto: lee el listado SOURCE_DATA de la página (por zona, código con ceros a 3 cifras, comillas escapadas en el HTML)", () => {
  const html = `<script>
  const SOURCE_DATA = [
  { "heading": "ZONA SUR", "rows": [
      { "sucursal": "9", "nombre": "SPRINGFIELD", "direccion": "Av. Siempreviva 742 - ZONA SUR", "tipo": "HIPER", "iconsHTML": "<img src=\\"x.png\\" alt=\\"pickup]\\">" },
      { "sucursal": "", "nombre": "SIN CÓDIGO", "direccion": "", "tipo": "" } ] },
  { "heading": "CAPITAL FEDERAL", "rows": [ { "sucursal": "901", "nombre": "SHELBYVILLE", "direccion": "Calle Falsa 123 - CAPITAL FEDERAL", "tipo": "MINI" } ] }
  ];
  render(SOURCE_DATA);
  </script>`;
  assert.deepEqual(sucCoto.sucursalesDePagina(html), [
    { codigo: "009", nombre: "SPRINGFIELD", direccion: "Av. Siempreviva 742 - ZONA SUR", tipo: "HIPER", zona: "ZONA SUR" },
    { codigo: "901", nombre: "SHELBYVILLE", direccion: "Calle Falsa 123 - CAPITAL FEDERAL", tipo: "MINI", zona: "CAPITAL FEDERAL" },
  ]);
  assert.deepEqual(sucCoto.sucursalesDePagina("<html>sin listado</html>"), []);
  assert.deepEqual(sucCoto.sucursalesDePagina("SOURCE_DATA = [ roto"), []);
});

test("sucursales-coto: muestra SOLO las que tienen dato de stock en el catálogo, por zona, filtra por texto y avisa los códigos sin nombre", () => {
  const codigos = sucCoto.codigosDelCatalogo([
    { response: { results: [{ data: { store_availability: ["901", "009"] } }, { data: {} }] } },
    { response: { results: [{ data: { store_availability: ["9", "977"] } }] } },
    null,
  ]);
  assert.deepEqual([...codigos].sort(), ["009", "901", "977"]);
  const s = (codigo, nombre, zona, direccion = "Calle 1") => ({ codigo, nombre, direccion, tipo: "HIPER", zona });
  const pagina = [s("901", "SHELBYVILLE", "CAPITAL FEDERAL"), s("009", "SPRINGFIELD", "ZONA SUR", "Av. Siempreviva 742"), s("950", "OGDENVILLE", "ZONA SUR"), s("009", "REPETIDA", "ZONA SUR")];
  const todo = sucCoto.cruzar(pagina, codigos);
  assert.deepEqual(todo.lista.map((x) => x.codigo), ["901", "009"]); // la 950 existe pero sin dato de stock: no sale
  assert.equal(todo.total, 2);
  assert.deepEqual(todo.sinNombre, ["977"]);
  const filtrado = sucCoto.cruzar(pagina, codigos, "siempreviva");
  assert.deepEqual(filtrado.lista.map((x) => x.nombre), ["SPRINGFIELD"]);
  assert.deepEqual(filtrado.sinNombre, []);
  assert.deepEqual(sucCoto.cruzar(pagina, codigos, "ZONA sur").lista.map((x) => x.codigo), ["009"]);
  assert.ok(sucCoto.BUSQUEDAS.length >= 5);
});

import { DIAS_VIEJO, diasEntre, marcarLecturas, resumenCorrida, publicarResumen } from "./actualizar-precios.mjs";
import os from "node:os";
import fsT from "node:fs";
import pathT from "node:path";

test("diasEntre: días entre fechas dd/mm/aaaa, cruzando meses y años; null si no se entiende", () => {
  assert.equal(diasEntre("07/12/2026", "10/12/2026"), 3);
  assert.equal(diasEntre("30/11/2026", "02/12/2026"), 2);
  assert.equal(diasEntre("31/12/2026", "01/01/2027"), 1);
  assert.equal(diasEntre("", "10/12/2026"), null);
  assert.equal(diasEntre(undefined, "10/12/2026"), null);
});

test("marcarLecturas: `l` = hoy en lo leído; lo que falló conserva su fecha (o toma la de la foto anterior)", () => {
  const precios = {
    "Leído": { p: 100, n: "x", l: "01/12/2026" },
    "Falló con fecha": { p: 200, n: "y", l: "06/12/2026" },
    "Falló sin fecha": { p: 300, n: "z" },
    "Ajeno": { p: 400, n: "w" }, // no es de ninguna lista del robot: no se toca
  };
  marcarLecturas(precios, ["Leído", "Falló con fecha", "Falló sin fecha", "Nunca tuvo"], ["Falló con fecha", "Falló sin fecha", "Nunca tuvo"], "10/12/2026", "09/12/2026");
  assert.equal(precios["Leído"].l, "10/12/2026");
  assert.equal(precios["Falló con fecha"].l, "06/12/2026");
  assert.equal(precios["Falló sin fecha"].l, "09/12/2026");
  assert.equal("l" in precios["Ajeno"], false);
  assert.equal("Nunca tuvo" in precios, false);
});

test("resumenCorrida: comercio entero caído y precios viejos son ERROR; fallas sueltas recientes, aviso; sin precio, nota", () => {
  const hoy = "10/12/2026";
  const precios = {
    "Yerba": { p: 5000, l: "09/12/2026" },         // falló hoy, leída ayer → aviso
    "Atún": { p: 2000, l: "07/12/2026" },          // falló hoy, leída hace 3 días → error
    "Arroz": { p: 1500, l: hoy },
    "Lavandina": { p: 1000, l: "09/12/2026" },     // de un comercio caído entero
    "Cúrcuma": { p: 0, n: "sin referencia", l: hoy },
  };
  const grupos = [
    { nombre: "DIA", total: 3, fallaron: ["Yerba", "Atún"] },
    { nombre: "Farmacity", total: 1, fallaron: ["Lavandina"] },
    { nombre: "Dietética", total: 2, fallaron: ["Achiote 10 g"] },
    { nombre: "Verdulería", total: 2, fallaron: [] },
  ];
  const r = resumenCorrida({ grupos, precios, hoy, extras: ["Mercado Central: no se pudo leer"] });
  assert.equal(DIAS_VIEJO, 3);
  assert.deepEqual(r.errores, [
    "Farmacity: hoy no se pudo leer ningún ítem (quedan los precios anteriores)",
    "Precios sin poder leerse hace 3 días o más: Atún (del 07/12)",
  ]);
  assert.deepEqual(r.avisos, ["Mercado Central: no se pudo leer", "DIA: fallaron hoy Yerba (queda el precio anterior)"]);
  assert.deepEqual(r.notas, ["Dietética, sin precio (no se encontró o no hay referencia): Achiote 10 g"]);
  // todo bien: nada que avisar
  const ok = resumenCorrida({ grupos: [{ nombre: "DIA", total: 2, fallaron: [] }], precios, hoy });
  assert.deepEqual(ok, { errores: [], avisos: [], notas: [] });
});

test("resumenCorrida: cortes y achuras se miran en `carnes` (sin `l`, vale la fecha de la foto de carnes)", () => {
  const hoy = "10/12/2026";
  const carnes = { f: "06/12/2026", cortes: { "Falda": { p: 7000, l: hoy }, "Osobuco": { p: 9000, l: "09/12/2026" }, "Marucha": { p: 12000 } }, achuras: { "Molleja": { p: 25000, l: "05/12/2026" } } };
  const grupos = [{ nombre: "Carnicería COTO", total: 5, fallaron: ["Osobuco", "Marucha", "Molleja", "Lengua"], carnes: true }];
  const r = resumenCorrida({ grupos, precios: {}, carnes, hoy });
  assert.deepEqual(r.avisos, ["Carnicería COTO: fallaron hoy Osobuco (queda el precio anterior)"]);
  assert.deepEqual(r.errores, ["Precios sin poder leerse hace 3 días o más: Marucha (corte, del 06/12), Molleja (achura, del 05/12)"]);
  assert.deepEqual(r.notas, ["Carnicería COTO, sin precio (no se encontró o no hay referencia): Lengua"]);
});

test("publicarResumen: en GitHub deja anotaciones, el resumen de la corrida y `grave` para el workflow", () => {
  const dir = fsT.mkdtempSync(pathT.join(os.tmpdir(), "changuito-"));
  const env = { GITHUB_ACTIONS: "true", GITHUB_STEP_SUMMARY: pathT.join(dir, "resumen.md"), GITHUB_OUTPUT: pathT.join(dir, "salida") };
  const log = [];
  const orig = console.log;
  console.log = (x) => log.push(String(x));
  try {
    publicarResumen({ errores: ["Farmacity: hoy no se pudo leer ningún ítem"], avisos: ["DIA: fallaron hoy Yerba"], notas: ["Dietética, sin precio: Achiote 10 g"] }, env);
    publicarResumen({ errores: [], avisos: [], notas: [] }, { ...env, GITHUB_OUTPUT: pathT.join(dir, "salida2"), GITHUB_STEP_SUMMARY: pathT.join(dir, "r2.md") });
    publicarResumen({ errores: ["x"], avisos: [], notas: [] }, {}); // fuera de GitHub: solo el log
  } finally { console.log = orig; }
  assert.ok(log.includes("::error title=Precios::Farmacity: hoy no se pudo leer ningún ítem"));
  assert.ok(log.includes("::warning title=Precios::DIA: fallaron hoy Yerba"));
  assert.ok(!log.some((l) => l.startsWith("::notice"))); // las notas no son anotaciones
  assert.equal(log.filter((l) => l.startsWith("::")).length, 2);
  assert.equal(fsT.readFileSync(env.GITHUB_OUTPUT, "utf8"), "grave=true\n");
  assert.equal(fsT.readFileSync(pathT.join(dir, "salida2"), "utf8"), "grave=false\n");
  const md = fsT.readFileSync(env.GITHUB_STEP_SUMMARY, "utf8");
  assert.match(md, /### ✘ Para revisar\n- Farmacity/);
  assert.match(md, /### ⚠ Avisos\n- DIA: fallaron hoy Yerba/);
  assert.match(md, /### Notas\n- Dietética/);
  assert.match(fsT.readFileSync(pathT.join(dir, "r2.md"), "utf8"), /Todo se leyó bien/);
  fsT.rmSync(dir, { recursive: true });
});

console.log(`\n${pasan} tests OK`);
