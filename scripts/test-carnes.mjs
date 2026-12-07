#!/usr/bin/env node
/* Tests de la recomendación de carnicería (node scripts/test-carnes.mjs, sin framework).
   Prueban los criterios de src/carnes.js con precios armados a mano: la cuenta por porción,
   el orden por estación, qué cambia una rebaja, el aviso para el freezer y la estimación
   que usa el ítem "Carne de temporada". */

import assert from "node:assert/strict";
import {
  COMIDAS, CARNES_SNAPSHOT, ORDEN_COMIDAS, EVITAR, AVISOS, NOTA_MIN, REBAJA_AVISO, FREEZER_MESES,
  COMBOS, RECO, ACHURAS, CALDO, esInvernal, filasDe, recoComida, recomendar, canasta, compra, mesFreezer, txtSuc,
} from "../src/carnes.js";

let pasan = 0;
const test = (nombre, fn) => { fn(); pasan++; console.log("✔ " + nombre); };

const NORMAL = CARNES_SNAPSHOT.cortes; // precios normales del 04/12/2026
const con = (cambios) => ({ ...NORMAL, ...cambios });
const comida = (id) => COMIDAS.find((c) => c.id === id);
const titulos = (lista) => lista.map((r) => r.comida.t);
const r10 = (v) => Math.round(v / 10) * 10;

test("Datos: 16 comidas, cada una con su estación, y solo carne vacuna", () => {
  assert.equal(COMIDAS.length, 16);
  const enOrden = Object.values(ORDEN_COMIDAS).flat().sort();
  assert.deepEqual(COMIDAS.map((c) => c.id).sort(), enOrden);
  for (const c of COMIDAS) {
    assert.ok(ORDEN_COMIDAS[c.est].includes(c.id), `${c.id} no está en el orden de ${c.est}`);
    for (const [corte, sabor, seg, desc] of c.filas) {
      assert.doesNotMatch(corte, /cerdo|pollo/i);
      assert.ok(sabor >= 1 && sabor <= 10 && seg >= 1 && seg <= 10 && desc >= 0 && desc < 0.6, `${c.id}/${corte}`);
      assert.ok(NORMAL[corte] && NORMAL[corte].p > 0, `falta el precio de respaldo de ${corte}`);
    }
  }
});

test("Estaciones: parrilla va todo el año y el horno es de frío (decisión del usuario, 05/12/2026)", () => {
  assert.equal(comida("parrilla").est, "todo");
  assert.equal(comida("horno").est, "frio");
  assert.equal(comida("bife").est, "calor");
  assert.equal(comida("salteado").est, "calor");
  for (const id of ["braseado", "estofado", "guiso"]) assert.equal(comida(id).est, "frio");
  // poco frecuentes: solo de consulta, siempre al final; la carne cruda, última y con su advertencia
  assert.deepEqual(ORDEN_COMIDAS.raro, ["viteltone", "crudo"]);
  assert.deepEqual(ORDEN_COMIDAS.calor, ["bife", "salteado"]);
  assert.match(AVISOS.crudo, /no tiene controles bromatológicos/);
  assert.equal(esInvernal(4) && esInvernal(9) && !esInvernal(3) && !esInvernal(10), true);
});

test("La cuenta: $ por porción = precio × gramos ÷ (1 − descarte); nota 60/40; ordena por calidad/precio", () => {
  const filas = filasDe(comida("bife"), NORMAL);
  const marucha = filas.find((f) => f.corte === "Marucha");
  assert.equal(r10(marucha.costo), 3690);                 // 12.999 × 0,25 ÷ 0,88
  assert.equal(marucha.nota.toFixed(1), "7.5");           // 0,6 × 8,5 + 0,4 × 6
  assert.equal(marucha.val.toFixed(2), "2.03");
  assert.equal(marucha.rebaja, 0);
  assert.equal(filas[0].corte, "Marucha");
  assert.ok(filas.every((f, i) => i === 0 || filas[i - 1].val >= f.val));
});

test("A precio normal la recomendación es la de la comparativa (mejor compra con nota 7 o más)", () => {
  const mejor = (id) => recoComida(comida(id), NORMAL).mejor.corte;
  assert.equal(NOTA_MIN, 7);
  assert.equal(mejor("bife"), "Marucha");
  assert.equal(mejor("salteado"), "Marucha");
  assert.equal(mejor("braseado"), "Azotillo");
  assert.equal(mejor("estofado"), "Azotillo");
  assert.equal(mejor("empanadas"), "Falda");
  assert.equal(mejor("crudo"), "Cuadril");               // palomita y tapa de nalga rinden más pero no llegan a 7
  assert.equal(mejor("viteltone"), "Palomita");
  assert.equal(recoComida(comida("bife"), NORMAL).sinRebaja, null);
});

test("Orden por estación: en diciembre primero bifes y salteados; en julio, braseados, estofados y guisos", () => {
  const dic = recomendar(NORMAL, 12);
  assert.equal(dic.frio, false);
  assert.deepEqual(titulos(dic.temporada), ["Bifes", "Salteados"]);
  assert.deepEqual(titulos(dic.siempre), ["Milanesas", "Hamburguesas", "Empanadas", "Asado a la parrilla"]);
  assert.equal(dic.fuera.length, 8);
  assert.ok(titulos(dic.fuera).includes("Carne al horno"));
  const jul = recomendar(NORMAL, 7);
  assert.equal(jul.frio, true);
  assert.deepEqual(titulos(jul.temporada).slice(0, 3), ["Braseados", "Estofados", "Guisos"]);
  assert.ok(titulos(jul.temporada).includes("Carne al horno"));
  assert.deepEqual(titulos(jul.siempre), titulos(dic.siempre));
  assert.deepEqual(titulos(jul.fuera), ["Bifes", "Salteados"]);
  assert.deepEqual([titulos(dic.raras), titulos(jul.raras)], [["Vitel toné", "Carne cruda"], ["Vitel toné", "Carne cruda"]]);
  assert.deepEqual([dic.rebajas, jul.rebajas], [[], []]); // sin rebajas no hay avisos
});

test("«Para subir»: el de más nota que cuesta hasta 35 % más por porción y saca 1 punto o más", () => {
  const normal = recoComida(comida("bife"), NORMAL);
  assert.equal(normal.subir.corte, "Bife ancho con hueso");  // $4.810 contra $3.690: +30 %
  // con el bife de chorizo y la marucha rebajados (4/12/2026) el bife ancho queda a +46 % y entra el de chorizo
  const r = recoComida(comida("bife"), con({ "Marucha": { p: 11599, pn: 12999 }, "Bife de chorizo": { p: 15990, pn: 21999 } }));
  assert.equal(r.mejor.corte, "Marucha");
  assert.equal(r10(r.mejor.costo), 3300);
  assert.equal(r.subir.corte, "Bife de chorizo");
  assert.equal(r10(r.subir.costo) - r10(r.mejor.costo), 1050);
  assert.equal(Math.round(r.subir.rebaja * 100), 27);
  assert.equal(recoComida(comida("salteado"), NORMAL).subir, null); // nada con 1 punto más queda a tiro
});

test("Una rebaja puede cambiar la mejor compra, y la app dice cuál sería sin ella", () => {
  const r = recoComida(comida("estofado"), con({ "Osobuco": { p: 7900, pn: 9899 } }));
  assert.equal(r.mejor.corte, "Osobuco");
  assert.equal(r.sinRebaja.corte, "Azotillo");
  assert.equal(Math.round(r.mejor.rebaja * 100), 20);
  assert.equal(r.mejor.pn, 9899);
  // si `pn` no es mayor que el precio de hoy, no hay rebaja
  assert.equal(filasDe(comida("estofado"), con({ "Osobuco": { p: 9899, pn: 9899 } })).find((f) => f.corte === "Osobuco").rebaja, 0);
});

test("Rebajas: cada corte dice para qué conviene YA y para qué conviene congelarlo (comidas de la otra estación)", () => {
  const cortes = con({ "Osobuco": { p: 7900, pn: 9899 }, "Marucha": { p: 11599, pn: 12999 } });
  const de = (lista, corte) => lista.find((x) => x.corte === corte);
  const estDe = (t) => COMIDAS.find((c) => c.t === t).est;
  const dic = recomendar(cortes, 12);
  assert.deepEqual(dic.rebajas.map((x) => x.corte), ["Osobuco", "Marucha"]); // de mayor a menor rebaja
  for (const x of dic.rebajas) {
    assert.ok(x.comidas.every((t) => estDe(t) !== "frio"), "en diciembre, lo de frío no es para ya");
    assert.ok(x.freezer.every((t) => estDe(t) === "frio"), "al freezer solo va lo de la otra estación");
  }
  assert.ok(de(dic.rebajas, "Osobuco").comidas.includes("Empanadas"), "las empanadas son de todo el año");
  assert.ok(de(dic.rebajas, "Osobuco").freezer.includes("Braseados") && de(dic.rebajas, "Osobuco").freezer.includes("Estofados"));
  assert.ok(de(dic.rebajas, "Marucha").comidas.includes("Bifes"));
  // en julio se da vuelta: el osobuco es de estación y la marucha rebajada se congela para los bifes
  const jul = recomendar(cortes, 7);
  assert.ok(de(jul.rebajas, "Osobuco").comidas.includes("Braseados"));
  assert.deepEqual(de(jul.rebajas, "Osobuco").freezer, []);
  assert.ok(de(jul.rebajas, "Marucha").freezer.includes("Bifes"));
  // un corte que hoy solo rinde para la otra estación: carnaza (olla) en diciembre
  const soloFrio = recomendar(con({ "Carnaza": { p: 7000, pn: 10990 } }), 12).rebajas;
  assert.deepEqual(soloFrio.map((x) => [x.corte, x.comidas]), [["Carnaza", []]]);
  assert.ok(soloFrio[0].freezer.includes("Guisos"));
  assert.equal(FREEZER_MESES, 6);
  assert.equal(mesFreezer(12), 6); // lo que se compra en diciembre llega a junio
  assert.equal(mesFreezer(7), 1);
});

test("Poco frecuentes (vitel toné, carne cruda): se pueden consultar pero no generan avisos ni entran en la estimación", () => {
  // el peceto solo es buena compra para vitel toné y carne cruda: rebajado 33 %, no avisa nada
  const peceto = recomendar(con({ "Peceto": { p: 14000, pn: 20999 } }), 12);
  assert.deepEqual(peceto.rebajas, []);
  assert.equal(peceto.raras[0].mejor.corte, "Peceto"); // la consulta sí lo muestra
  // el bife de chorizo rebajado gana en carne cruda, pero el aviso no la nombra
  const chorizo = recomendar(con({ "Bife de chorizo": { p: 15990, pn: 21999 } }), 12);
  const aviso = chorizo.rebajas.find((x) => x.corte === "Bife de chorizo");
  assert.ok(aviso.comidas.includes("Bifes"));
  assert.ok(![...aviso.comidas, ...aviso.freezer].some((t) => /cruda|vitel/i.test(t)));
  assert.ok(!canasta(chorizo).lineas.some((l) => l.para.some((t) => /cruda|vitel/i.test(t))));
});

test("Falda en hamburguesas: viene con hueso y deshuesarla en crudo es engorroso, así que no se recomienda", () => {
  assert.match(EVITAR.hamburguesas["Falda"], /hueso/);
  const r = recoComida(comida("hamburguesas"), NORMAL);
  const falda = r.filas.find((f) => f.corte === "Falda");
  assert.equal(r.filas[0].corte, "Falda");       // en la cuenta sigue primera…
  assert.match(falda.evitar, /engorroso/);       // …pero queda marcada y con el motivo
  assert.equal(r.mejor.corte, "Azotillo");
  assert.notEqual(r.subir && r.subir.corte, "Falda");
  // rebajada tampoco se avisa para hamburguesas; para empanadas (se cocina con el hueso) sí
  const rebajada = recomendar(con({ "Falda": { p: 5000, pn: 6999 } }), 12).rebajas.find((x) => x.corte === "Falda");
  assert.ok(rebajada.comidas.includes("Empanadas"));
  assert.ok(!rebajada.comidas.includes("Hamburguesas"));
  assert.equal(recoComida(comida("empanadas"), NORMAL).mejor.corte, "Falda");
});

test("Rebajas chicas (menos de 10 %) o en cortes que no son buena compra no generan aviso", () => {
  assert.equal(REBAJA_AVISO, 0.1);
  assert.deepEqual(recomendar(con({ "Marucha": { p: 12499, pn: 12999 } }), 12).rebajas, []);  // -4 %
  assert.deepEqual(recomendar(con({ "Lomo": { p: 22949, pn: 25499 } }), 12).rebajas, []);     // -10 %, sigue siendo mala compra
});

test("Lo recomendado: la mejor compra de la primera comida de la estación + el corte «para subir»", () => {
  const dic = canasta(recomendar(NORMAL, 12));
  assert.equal(dic.p, 12999 + 14999);
  assert.equal(dic.n, "marucha $12.999/kg + bife ancho con hueso $14.999/kg · estimo 1 kg de c/u");
  assert.deepEqual(dic.lineas.map((l) => [l.corte, l.para, l.kg]), [["Marucha", ["Bifes"], 1], ["Bife ancho con hueso", ["Bifes (para subir)"], 1]]);
  const jul = canasta(recomendar(NORMAL, 7));
  assert.equal(jul.n, "azotillo $10.999/kg + osobuco $9.899/kg · estimo 1 kg de c/u");
  // con las rebajas del 4/12 el que vale la pena subir es el bife de chorizo: la recomendación sigue a la oferta
  const ofertas = canasta(recomendar(con({ "Marucha": { p: 11599, pn: 12999 }, "Bife de chorizo": { p: 15990, pn: 21999 } }), 12));
  assert.equal(ofertas.n, "marucha $11.599/kg (rebajada -11%, normal $12.999) + bife de chorizo $15.990/kg (rebajada -27%, normal $21.999) · estimo 1 kg de c/u");
});

test("Lo recomendado ya no fuerza un segundo corte distinto: la arañita salía por eso y no se sostenía", () => {
  // a precio normal la arañita cuesta 32 % más por porción que la marucha y en bifes le gana el bife ancho con hueso
  const bifes = filasDe(comida("bife"), NORMAL);
  const de = (c) => bifes.find((f) => f.corte === c);
  assert.ok(de("Arañita").costo > de("Marucha").costo * 1.3);
  assert.ok(de("Bife ancho con hueso").nota > de("Arañita").nota && de("Bife ancho con hueso").costo < de("Arañita").costo);
  assert.ok(!canasta(recomendar(NORMAL, 12)).lineas.some((l) => l.corte === "Arañita"));
  // sin un corte para subir a tiro (solo la marucha rebajada), no inventa otro: el mismo corte para las dos comidas
  const sola = canasta(recomendar(con({ "Marucha": { p: 11599, pn: 12999, url: "https://www.coto.com.ar/productos/marucha-x-kg-/_/R-1", online: true } }), 12));
  assert.deepEqual(sola.lineas.map((l) => [l.corte, l.kg, l.para]), [["Marucha", 2, ["Bifes", "Salteados"]]]);
  assert.equal(sola.p, 2 * 11599);
  assert.equal(sola.n, "marucha ×2 $11.599/kg (rebajada -11%, normal $12.999) (solo online) · estimo 1 kg por cada uso");
  assert.deepEqual(sola.links, [{ url: "https://www.coto.com.ar/productos/marucha-x-kg-/_/R-1", n: "marucha" }]);
  assert.equal(sola.online, true);
});

test("Asado a la parrilla: un corte con hueso (tira o falda) + uno estilo vacío, el mejor de cada parte y sus alternativas", () => {
  assert.deepEqual(COMBOS.parrilla.map((pt) => pt.t), ["Con hueso", "Estilo vacío"]);
  assert.deepEqual(COMBOS.parrilla[0].cortes, ["Asado de tira", "Falda"]);
  const r = recoComida(comida("parrilla"), NORMAL);
  assert.deepEqual(r.partes.map((pt) => [pt.t, pt.mejor.corte]), [["Con hueso", "Falda"], ["Estilo vacío", "Tapa de asado"]]);
  assert.deepEqual(r.partes[0].filas.map((f) => f.corte), ["Falda", "Asado de tira"]);              // la tira queda como alternativa
  assert.deepEqual(r.partes[1].filas.map((f) => f.corte), ["Tapa de asado", "Matambre", "Vacío", "Tapa de cuadril (picaña)"]);
  // la porción (250 g) se reparte mitad y mitad entre los dos cortes
  assert.equal(r10(r.costo), r10((r.partes[0].mejor.costo + r.partes[1].mejor.costo) / 2));
  assert.equal(r10(r.costo), 3580);
  assert.equal(r.filas.length, comida("parrilla").filas.length, "el ranking completo sigue disponible");
  // si la tira está muy rebajada, pasa a ser la de hueso
  const tira = recoComida(comida("parrilla"), con({ "Asado de tira": { p: 7000, pn: 12999 } }));
  assert.equal(tira.partes[0].mejor.corte, "Asado de tira");
  // sin precio para una parte, se arma con la otra
  const { "Asado de tira": _t, "Falda": _f, ...sinHueso } = NORMAL;
  assert.deepEqual(recoComida(comida("parrilla"), sinHueso).partes.map((pt) => pt.t), ["Estilo vacío"]);
});

test("Qué comprar: lo recomendado y/o comidas puntuales, varias a la vez; cada una suma su mejor compra", () => {
  const reco = recomendar(NORMAL, 12);
  // sin selección = solo lo recomendado
  assert.deepEqual(compra(reco), canasta(reco));
  assert.deepEqual(compra(reco, []), canasta(reco));
  assert.equal(RECO, "reco");
  // "quiero comprar lo recomendado, pero también hago un asado y empanadas"
  const c = compra(reco, [RECO, "parrilla", "empanadas"]);
  assert.deepEqual(c.lineas.map((l) => [l.corte, l.kg, l.para]), [
    ["Marucha", 1, ["Bifes"]], ["Bife ancho con hueso", 1, ["Bifes (para subir)"]],
    ["Falda", 2, ["Asado a la parrilla", "Empanadas"]], // el mismo corte para dos comidas: una línea, 2 kg
    ["Tapa de asado", 1, ["Asado a la parrilla"]],
  ]);
  assert.equal(c.p, 12999 + 14999 + 2 * 6999 + 13499);
  assert.equal(c.n, "marucha $12.999/kg + bife ancho con hueso $14.999/kg + falda ×2 $6.999/kg + tapa de asado $13.499/kg · estimo 1 kg por cada uso");
  // solo un antojo, sin lo recomendado: "me encantaría una hamburguesa"
  const h = compra(reco, ["hamburguesas"]);
  assert.deepEqual(h.lineas.map((l) => l.corte), ["Azotillo"]); // la falda no: viene con hueso
  assert.equal(h.n, "azotillo $10.999/kg · estimo 1 kg de c/u");
  // se puede elegir una comida de la otra estación o una poco frecuente
  assert.deepEqual(compra(reco, ["braseado", "viteltone"]).lineas.map((l) => l.corte), ["Azotillo", "Palomita"]);
  assert.equal(compra(reco, ["no-existe"]), null);
});

test("Stock por sucursal: NO cambia la recomendación (se recomienda todo igual); viaja como aviso corto", () => {
  // la marucha no figura en ninguna sucursal de la lista: se recomienda igual, con el aviso vacío
  const cortes = con({ "Marucha": { p: 12999, suc: [] }, "Bife ancho con hueso": { p: 14999, suc: [2] } });
  const r = recoComida(comida("bife"), cortes);
  assert.equal(r.mejor.corte, "Marucha");
  assert.deepEqual(r.mejor.suc, []);
  assert.deepEqual(recoComida(comida("bife"), NORMAL).mejor.suc, null); // sin sucursales configuradas no hay aviso
  assert.equal(recoComida(comida("bife"), cortes).mejor.corte, recoComida(comida("bife"), NORMAL).mejor.corte, "misma recomendación con y sin stock");
  // el aviso: solo el número, o el vacío
  assert.equal(txtSuc([2]), "suc. 2");
  assert.equal(txtSuc([1, 2]), "suc. 1·2");
  assert.equal(txtSuc([]), "suc. —");
  assert.equal(txtSuc(null), "");
  const c = compra(recomendar(cortes, 12));
  assert.deepEqual(c.lineas.map((l) => [l.corte, l.suc]), [["Marucha", []], ["Bife ancho con hueso", [2]]]);
  assert.equal(c.n, "marucha $12.999/kg (suc. —) + bife ancho con hueso $14.999/kg (suc. 2) · estimo 1 kg de c/u");
  // una rebaja se avisa igual aunque no esté en las sucursales, con su aviso de stock
  const rebajas = recomendar(con({ "Marucha": { p: 9000, pn: 12999, suc: [] } }), 12).rebajas;
  assert.deepEqual(rebajas.filter((x) => x.corte === "Marucha").map((x) => x.suc), [[]]);
});

test("Achuras: la misma cuenta que los cortes (nota por peso gastado en 100 g limpios), con rebajas y stock", () => {
  assert.deepEqual(ACHURAS.filas.map((f) => f[0]).sort(), ["Chinchulín", "Chorizo", "Hígado", "Lengua", "Molleja", "Mondongo", "Morcilla", "Riñón"]);
  assert.deepEqual(Object.keys(CARNES_SNAPSHOT.achuras).sort(), ACHURAS.filas.map((f) => f[0]).sort());
  assert.equal(recomendar(NORMAL, 12).achuras, null); // sin precios de achuras no hay recomendación
  const normal = recomendar(NORMAL, 12, CARNES_SNAPSHOT.achuras);
  // hígado y mondongo (06/12/2026): el hígado, lo más barato de la carnicería, queda primero a precio normal
  assert.deepEqual(normal.achuras.filas.map((f) => f.corte), ["Hígado", "Riñón", "Chinchulín", "Morcilla", "Chorizo", "Mondongo", "Lengua", "Molleja"]);
  const higado = normal.achuras.filas.find((f) => f.corte === "Hígado");
  assert.equal(r10(higado.costo), 440);                   // 4.000 × 0,1 ÷ 0,9
  assert.equal(higado.nota.toFixed(1), "7.0");            // justo en el mínimo para ser «buena compra»
  assert.equal(normal.achuras.mejor.corte, "Hígado");
  const molleja = normal.achuras.filas.find((f) => f.corte === "Molleja");
  assert.equal(r10(molleja.costo), 3330);                 // 25.000 × 0,1 ÷ 0,75
  assert.equal(molleja.nota.toFixed(1), "9.8");           // la más rica y, por precio, la que menos rinde
  assert.deepEqual(normal.rebajas.filter((x) => x.achura), []);
  // el chorizo rebajado 17 %: sube en el ranking y se avisa como rebaja de achuras, con su stock
  const hoy = recomendar(NORMAL, 12, { ...CARNES_SNAPSHOT.achuras, "Chorizo": { p: 8999, pn: 10800, suc: [2] } });
  assert.deepEqual(hoy.achuras.filas.map((f) => f.corte).slice(0, 4), ["Hígado", "Riñón", "Chinchulín", "Chorizo"]);
  // el hígado a $2.099 (normal $4.000), como el 06/12/2026: se avisa igual que cualquier rebaja
  const conHigado = recomendar(NORMAL, 12, { ...CARNES_SNAPSHOT.achuras, "Hígado": { p: 2099, pn: 4000 } });
  assert.deepEqual(conHigado.rebajas.filter((x) => x.achura).map((x) => [x.corte, Math.round(x.rebaja * 100)]), [["Hígado", 48]]);
  const aviso = hoy.rebajas.filter((x) => x.achura);
  assert.deepEqual(aviso.map((x) => [x.corte, Math.round(x.rebaja * 100), x.comidas, x.suc]), [["Chorizo", 17, ["Achuras"], [2]]]);
  // las achuras no se mezclan con lo de vaca: ni en la estimación ni como comida elegible
  assert.ok(!compra(hoy, [RECO, "achuras"]).lineas.some((l) => l.corte === "Chorizo"));
  assert.ok(!COMIDAS.some((c) => c.id === "achuras"));
});

test("Caldo y fondo: tabla aparte del puchero, por LITRO (medio kilo, sin descarte) y con huesos; solo de consulta", () => {
  // el usuario marcó que «Puchero y caldo» mezclaba dos cosas: el puchero queda como comida…
  assert.equal(comida("puchero").t, "Puchero");
  assert.ok(!COMIDAS.some((c) => /caldo/i.test(c.t) || c.id === "caldo"));
  assert.ok(!comida("puchero").filas.some(([c]) => ["Hueso", "Espinazo", "Chiquizuela"].includes(c)));
  // …y el caldo se mide por litro: 500 g de lo que sea, todo a la olla
  assert.equal(CALDO.g, 500);
  assert.ok(CALDO.filas.every(([corte, sabor, cuerpo, desc]) => desc === 0 && sabor >= 1 && sabor <= 10 && cuerpo >= 1 && cuerpo <= 10 && NORMAL[corte].p > 0));
  const r = recomendar(NORMAL, 7).caldo;
  assert.deepEqual(r.filas.map((f) => f.corte), ["Espinazo", "Hueso", "Falda", "Chiquizuela", "Osobuco", "Azotillo", "Asado de tira", "Carnaza", "Tortuguita", "Roast beef"]);
  assert.equal(r.mejor.corte, "Espinazo");
  assert.equal(r10(r.mejor.costo), 2000);                  // 3.990 × 0,5: el litro
  assert.equal(r.mejor.nota.toFixed(1), "7.9");
  const osobuco = r.filas.find((f) => f.corte === "Osobuco");
  assert.equal(osobuco.nota.toFixed(1), "9.5");            // el mejor caldo, a más del doble por litro
  assert.equal(r10(osobuco.costo), 4950);
  assert.equal(r.filas.find((f) => f.corte === "Chiquizuela").seg, 10); // gelatina pura: es para sumar cuerpo
  assert.equal(r.subir, null);                             // nada mejora un punto por hasta 35 % más
  // en el puchero el orden es otro: ahí se come la carne (el asado de tira, 2.º en nota; acá, caro para hervirlo)
  assert.equal(recoComida(comida("puchero"), NORMAL).filas.some((f) => f.corte === "Espinazo"), false);
  // solo de consulta: una rebaja del espinazo no genera aviso, y no es una comida elegible
  const rebajado = recomendar(con({ "Espinazo": { p: 2990, pn: 3990 }, "Hueso": { p: 3999, pn: 4499 } }), 7);
  assert.equal(rebajado.caldo.mejor.rebaja.toFixed(2), "0.25");
  assert.ok(!rebajado.rebajas.some((x) => ["Espinazo", "Hueso"].includes(x.corte)));
  assert.ok(!compra(rebajado, [RECO, "caldo"]).lineas.some((l) => ["Espinazo", "Hueso", "Chiquizuela"].includes(l.corte)));
  // es igual en verano (no tiene estación) y, sin los huesos en la foto de precios, quedan los cortes
  assert.equal(recomendar(NORMAL, 12).caldo.mejor.corte, "Espinazo");
  const { Espinazo, Hueso, Chiquizuela, ...sinHuesos } = NORMAL;
  assert.equal(recomendar(sinHuesos, 7).caldo.mejor.corte, "Falda");
  assert.equal(recomendar({}, 7).caldo, null);
});

test("Cortes sin precio hoy quedan afuera; sin ningún precio no hay recomendación", () => {
  const { Marucha, ...sinMarucha } = NORMAL;
  assert.equal(recoComida(comida("bife"), sinMarucha).mejor.corte, "Bife ancho con hueso");
  const vacio = recomendar({}, 12);
  assert.deepEqual([vacio.temporada, vacio.siempre, vacio.fuera], [[], [], []]);
  assert.equal(canasta(vacio), null);
  assert.equal(canasta(recomendar(undefined, 12)), null);
});

console.log(`\n${pasan} tests de carnes OK`);
