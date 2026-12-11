#!/usr/bin/env node
/* Lista las sucursales de COTO con el CÓDIGO que va en COTO_SUCURSALES, pero SOLO las que tienen
   dato de stock en el catálogo del sitio (las demás no le sirven al robot).

   Uso:  npm run sucursales-coto                   todas las que tienen dato de stock, por zona
         npm run sucursales-coto -- quilmes        solo las que tengan "quilmes" en el nombre, la
                                                   dirección o la zona (sin tildes ni mayúsculas)

   Corre en tu máquina y solo imprime en la terminal: no guarda nada ni toca precios.json. Los
   códigos que elijas van al secreto COTO_SUCURSALES del repo, separados por coma, en el orden en
   que querés verlos ("sucursal 1", "sucursal 2"…). No los escribas en el código ni en un commit.

   De dónde sale (verificado 11/12/2026):
   - Nombre y dirección: la página pública https://www.coto.com.ar/sucursales/ trae el listado
     entero (unas 120 sucursales) en un bloque `SOURCE_DATA = [...]`, por zona, con el número de
     cada una, sin ceros adelante. Es el mismo código del catálogo, completado con ceros a 3 cifras.
   - Dato de stock: el catálogo (buscador Constructor.io, el mismo que lee el robot) informa en
     qué sucursales está cada producto (`store_availability`), pero solo de unas 35: las que
     venden online. Una sucursal que no está ahí no tiene stock que mirar, aunque exista. */

const PAGINA = "https://www.coto.com.ar/sucursales/";
const COTO_KEY = "key_r6xzz4IAoTWcipni"; // key pública del buscador, la misma del robot
const CABECERAS = { "user-agent": "Mozilla/5.0 (compatible; ElChanguito/1.0)" };
/* Búsquedas variadas para juntar todos los códigos del catálogo: cada producto trae la lista de
   sucursales donde está, y con varios rubros aparecen todas las que tienen dato. */
export const BUSQUEDAS = ["leche", "harina", "arroz", "aceite", "yerba", "fideos", "asado", "pollo", "detergente", "galletitas"];

export const codigo = (n) => String(n || "").trim().padStart(3, "0");
const sinTildes = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/* Recorta el arreglo que empieza en `desde` (un "["), respetando lo que está entre comillas */
function arregloDesde(txt, desde) {
  let nivel = 0, enTexto = false, escape = false;
  for (let i = desde; i < txt.length; i++) {
    const ch = txt[i];
    if (enTexto) { if (escape) escape = false; else if (ch === "\\") escape = true; else if (ch === '"') enTexto = false; continue; }
    if (ch === '"') enTexto = true;
    else if (ch === "[") nivel++;
    else if (ch === "]" && --nivel === 0) return txt.slice(desde, i + 1);
  }
  return null;
}

/* HTML de la página de sucursales → [{ codigo, nombre, direccion, tipo, zona }]. Si el bloque no
   está o no se entiende, devuelve []. */
export function sucursalesDePagina(html) {
  const txt = String(html || "");
  const m = /SOURCE_DATA\s*=\s*\[/.exec(txt);
  if (!m) return [];
  let datos;
  try { datos = JSON.parse(arregloDesde(txt, m.index + m[0].length - 1)); } catch { return []; }
  const out = [];
  for (const grupo of Array.isArray(datos) ? datos : []) {
    for (const s of (grupo && grupo.rows) || []) {
      if (!s || !/^\d+$/.test(String(s.sucursal || "").trim())) continue;
      out.push({ codigo: codigo(s.sucursal), nombre: String(s.nombre || "").trim(), direccion: String(s.direccion || "").trim(), tipo: String(s.tipo || "").trim(), zona: String(grupo.heading || "").trim() });
    }
  }
  return out;
}

/* Resultados del buscador → Set de códigos de sucursal con dato de stock */
export function codigosDelCatalogo(listas) {
  const out = new Set();
  for (const data of listas) for (const r of (data && data.response && data.response.results) || []) for (const c of (r.data && r.data.store_availability) || []) out.add(codigo(c));
  return out;
}

/* ¿La sucursal coincide con el texto buscado? (nombre, dirección o zona) */
export const coincide = (s, filtro) => !filtro || sinTildes([s.nombre, s.direccion, s.zona].join(" ")).includes(sinTildes(filtro).trim());

/* Cruza la página con el catálogo: solo las sucursales con dato de stock, por zona y nombre, y
   aparte los códigos del catálogo que la página no nombra. */
export function cruzar(sucursales, codigos, filtro = "") {
  const porCodigo = new Map();
  for (const s of sucursales) if (!porCodigo.has(s.codigo)) porCodigo.set(s.codigo, s);
  const conStock = [...porCodigo.values()].filter((s) => codigos.has(s.codigo));
  const clave = (s) => sinTildes(`${s.zona} | ${s.nombre}`);
  return {
    lista: conStock.filter((s) => coincide(s, filtro)).sort((a, b) => clave(a).localeCompare(clave(b), "es")),
    total: conStock.length,
    sinNombre: filtro ? [] : [...codigos].filter((c) => !porCodigo.has(c)).sort(),
  };
}

async function main() {
  const filtro = process.argv.slice(2).join(" ");
  process.stderr.write("Leyendo la página de sucursales y el catálogo de COTO…\n");
  const r = await fetch(PAGINA, { headers: CABECERAS });
  if (!r.ok) throw new Error(`la página de sucursales respondió HTTP ${r.status}`);
  const sucursales = sucursalesDePagina(await r.text());
  if (!sucursales.length) throw new Error("la página de sucursales cambió: no encontré el listado (SOURCE_DATA)");
  const listas = [];
  for (const q of BUSQUEDAS) {
    try {
      const res = await fetch(`https://ac.cnstrc.com/search/${encodeURIComponent(q)}?key=${COTO_KEY}&c=cioc-2.0&i=el-changuito&s=1&num_results_per_page=100`, { headers: CABECERAS });
      if (res.ok) listas.push(await res.json());
    } catch { /* una búsqueda sin respuesta no frena el resto */ }
  }
  const codigos = codigosDelCatalogo(listas);
  if (!codigos.size) throw new Error("el catálogo no devolvió ningún dato de stock por sucursal");
  const { lista, total, sinNombre } = cruzar(sucursales, codigos, filtro);
  if (!lista.length) { console.log(`Ninguna de las ${total} sucursales con dato de stock coincide con «${filtro}».`); return; }
  console.log(filtro
    ? `Sucursales de COTO con dato de stock que coinciden con «${filtro}»: ${lista.length} de ${total}\n`
    : `Sucursales de COTO con dato de stock en el catálogo: ${lista.length} (de ${sucursales.length} que publica la página)\n`);
  let zona = null;
  for (const s of lista) {
    if (s.zona !== zona) { zona = s.zona; console.log(zona || "(sin zona)"); }
    console.log(`  ${s.codigo}  ${s.nombre} · ${s.direccion.replace(/\s*-\s*[^-]*$/, "")}${s.tipo ? ` (${s.tipo.toLowerCase()})` : ""}`);
  }
  if (sinNombre.length) console.log(`\nAdemás el catálogo trae ${sinNombre.length === 1 ? "el código" : "los códigos"} ${sinNombre.join(", ")}, que la página de sucursales no nombra.`);
  console.log("\nEl código de la izquierda es el que va en el secreto COTO_SUCURSALES (por ejemplo: 123, 45).");
  console.log("Las sucursales que no aparecen acá existen, pero el catálogo no informa su stock: el robot no puede avisar nada de ellas.");
}

if (process.argv[1] && import.meta.url === new URL("file://" + process.argv[1]).href) {
  main().catch((e) => { console.error("No pude consultar a COTO: " + e.message); process.exit(1); });
}
