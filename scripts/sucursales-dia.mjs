#!/usr/bin/env node
/* Lista las tiendas de DIA con el NÚMERO que va en DIA_SUCURSALES.

   Uso:  npm run sucursales-dia -- 1425            las 15 más cercanas a ese código postal
         npm run sucursales-dia -- 1425 40         las 40 más cercanas (hasta 300)
         npm run sucursales-dia -- --todas         TODAS las que publica DIA, por provincia y ciudad
         npm run sucursales-dia -- --todas quilmes todas las que tengan "quilmes" en la ciudad, el
                                                   barrio, la calle o el nombre (sin tildes ni mayúsculas)

   Corre en tu máquina y solo imprime en la terminal: no guarda nada ni toca precios.json. Los
   números que elijas van al secreto DIA_SUCURSALES del repo, separados por coma, en el orden en
   que querés verlos ("sucursal 1", "sucursal 2"…). No los escribas en el código ni en un commit.

   Solo existen las tiendas que venden online o tienen retiro (cada una es un vendedor del sitio,
   "ardiaprod<número>"); si tu DIA no está, el robot no puede consultarle el stock.

   Cómo se arma "--todas": DIA solo deja preguntar "las tiendas cerca de un código postal" (hasta
   300 por consulta, de a 100), así que el script pregunta desde muchos códigos postales de
   referencia repartidos por el país y junta lo que encuentra. Si en una zona muy densa DIA corta
   en 300, alguna tienda podría quedar afuera: el script lo avisa, y ahí conviene buscar por tu
   código postal. */

const DIA = "https://diaonline.supermercadosdia.com.ar";
const CABECERAS = { accept: "application/json", "user-agent": "Mozilla/5.0 (compatible; ElChanguito/1.0)" };
const TOPE_DIA = 300;   // máximo de tiendas que DIA devuelve para un código postal
const POR_PAGINA = 100; // máximo por consulta

/* Códigos postales de referencia para barrer el país: densos en el AMBA (donde DIA corta en 300)
   y uno por ciudad grande en el resto. Son puntos públicos de consulta, no dicen nada del usuario. */
export const REFERENCIAS = [
  // Ciudad de Buenos Aires
  "1004", "1085", "1181", "1263", "1406", "1416", "1425", "1429", "1437", "1440",
  // Gran Buenos Aires norte y oeste
  "1602", "1611", "1619", "1629", "1636", "1642", "1646", "1650", "1663", "1686", "1702", "1704", "1708", "1714", "1722", "1744", "1754", "1759", "1765",
  // Gran Buenos Aires sur y La Plata
  "1804", "1824", "1832", "1842", "1846", "1870", "1878", "1884", "1888", "1900", "1923", "1925",
  // interior de Buenos Aires
  "2700", "2800", "2900", "6000", "6500", "6620", "6700", "7000", "7130", "7300", "7400", "7500", "7600", "8000",
  // resto del país
  "2000", "2300", "2600", "3000", "3100", "3200", "3260", "2820", "3300", "3400", "3500", "3600", "4000", "4200", "4400", "4600", "4700",
  "5000", "5300", "5400", "5500", "5700", "5800", "6300", "8300", "8400", "9000", "9400",
];

/* "ardiaprod9001_pup9001P" → "9001" (número inventado) */
export const numeroDeTienda = (id) => (String(id || "").match(/^ardiaprod(\d+)/) || [])[1] || "";

/* Respuesta de /api/checkout/pub/pickup-points → [{ numero, nombre, direccion, ciudad, provincia, km }], sin repetir tienda */
export function tiendasDesdePuntos(data) {
  const out = [];
  for (const x of (data && data.items) || []) {
    const p = x.pickupPoint || {};
    const numero = numeroDeTienda(p.id);
    if (!numero || out.some((t) => t.numero === numero)) continue;
    const a = p.address || {};
    out.push({
      numero,
      nombre: String(p.friendlyName || "").replace(/^Retiro en Tienda\s*/i, "").trim(),
      direccion: [a.street, a.number].filter(Boolean).join(" "),
      ciudad: [a.neighborhood, a.city].filter(Boolean).join(", "),
      provincia: String(a.state || "").trim().replace(/^Provincia de Buenos Aires$/i, "Buenos Aires"), // DIA la escribe de las dos formas
      km: typeof x.distance === "number" ? x.distance : null,
    });
  }
  return out;
}

const sinTildes = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/* ¿La tienda coincide con el texto buscado? (ciudad, barrio, calle, nombre o provincia) */
export const coincide = (t, filtro) => !filtro || sinTildes([t.ciudad, t.direccion, t.nombre, t.provincia].join(" ")).includes(sinTildes(filtro).trim());

/* Junta listas de tiendas sin repetir (por número) y las ordena por provincia, ciudad y dirección */
export function juntarTiendas(listas) {
  const porNumero = new Map();
  for (const lista of listas) for (const t of lista) if (!porNumero.has(t.numero)) porNumero.set(t.numero, t);
  const clave = (t) => sinTildes([t.provincia, t.ciudad.split(", ").pop(), t.ciudad, t.direccion].join(" | "));
  return [...porNumero.values()].sort((a, b) => clave(a).localeCompare(clave(b), "es"));
}

/* Las tiendas cerca de un código postal: hasta `maximo` (DIA corta en 300). Devuelve también el total que informa DIA. */
async function cercaDe(cp, maximo = TOPE_DIA) {
  const tiendas = [];
  let total = 0;
  for (let pagina = 1; tiendas.length < maximo; pagina++) {
    const porPagina = Math.min(POR_PAGINA, Math.max(1, maximo));
    const r = await fetch(`${DIA}/api/checkout/pub/pickup-points?countryCode=ARG&postalCode=${encodeURIComponent(cp)}&page=${pagina}&pageSize=${porPagina}`, { headers: CABECERAS });
    if (!r.ok) { if (pagina === 1) throw new Error("HTTP " + r.status); break; }
    const data = await r.json();
    total = (data.paging && data.paging.total) || 0;
    for (const t of tiendasDesdePuntos(data)) if (!tiendas.some((x) => x.numero === t.numero)) tiendas.push(t);
    if (!data.items || !data.items.length || !data.paging || pagina >= data.paging.pages) break;
    await new Promise((res) => setTimeout(res, 150));
  }
  return { tiendas: tiendas.slice(0, maximo), total };
}

const renglon = (t, conKm) => `  ${t.numero.padStart(5)}  ${[t.direccion, t.ciudad].filter(Boolean).join(" · ")}${t.nombre ? ` («${t.nombre}»)` : ""}${conKm && t.km !== null ? `  ~${t.km.toFixed(1)} km` : ""}`;
const PIE = "\nEl número de la izquierda es el que va en el secreto DIA_SUCURSALES (por ejemplo: 123, 45).";

async function listarTodas(filtro) {
  process.stderr.write(`Preguntando a DIA desde ${REFERENCIAS.length} puntos del país (tarda cerca de un minuto)…\n`);
  const listas = [];
  const cortadas = [];
  for (const cp of REFERENCIAS) {
    try {
      const { tiendas, total } = await cercaDe(cp);
      listas.push(tiendas);
      if (total >= TOPE_DIA) cortadas.push(cp);
    } catch (e) { /* un punto sin respuesta no frena el resto */ }
  }
  const todas = juntarTiendas(listas);
  const lista = todas.filter((t) => coincide(t, filtro));
  if (!lista.length) { console.log(filtro ? `Ninguna de las ${todas.length} tiendas coincide con «${filtro}».` : "DIA no devolvió tiendas."); return; }
  console.log(filtro ? `Tiendas de DIA que coinciden con «${filtro}»: ${lista.length} de ${todas.length}\n` : `Tiendas de DIA que venden online o tienen retiro: ${lista.length}\n`);
  let provincia = null;
  for (const t of lista) {
    if (t.provincia !== provincia) { provincia = t.provincia; console.log(`${provincia || "(sin provincia)"}`); }
    console.log(renglon(t, false));
  }
  console.log(PIE);
  if (cortadas.length) console.log(`\nOjo: cerca de ${cortadas.length} de los puntos consultados (los más densos, alrededor de Buenos Aires) DIA cortó la respuesta en ${TOPE_DIA} tiendas. Entre todos se cubren, pero si no encontrás la tuya probá con tu código postal: npm run sucursales-dia -- <código postal>`);
}

async function listarCerca(cp, cuantas) {
  const n = Math.min(TOPE_DIA, Math.max(1, Number(cuantas) || 15));
  const { tiendas } = await cercaDe(cp, n);
  if (!tiendas.length) { console.log("DIA no devolvió tiendas para ese código postal."); return; }
  console.log(`Tiendas de DIA cerca de ${cp} (de más cerca a más lejos):\n`);
  for (const t of tiendas) console.log(renglon(t, true));
  console.log(PIE);
}

async function main() {
  const args = process.argv.slice(2);
  if (args[0] === "--todas" || args[0] === "--todos") return listarTodas(args.slice(1).join(" "));
  const [cp, cuantas] = args;
  if (!cp || !/^[A-Za-z]?\d{4}[A-Za-z]{0,3}$/.test(cp)) {
    console.error("Pasame un código postal o --todas. Ejemplos:\n  npm run sucursales-dia -- 1425\n  npm run sucursales-dia -- --todas\n  npm run sucursales-dia -- --todas quilmes");
    process.exit(1);
  }
  return listarCerca(cp, cuantas);
}

if (process.argv[1] && import.meta.url === new URL("file://" + process.argv[1]).href) {
  main().catch((e) => { console.error("No pude consultar a DIA: " + e.message); process.exit(1); });
}
