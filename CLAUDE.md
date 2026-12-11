# CLAUDE.md — El Changuito 🧺

Organizador de compras personal de Tomaguchi (La Plata, Argentina). PWA en React que
reemplaza un flujo previo en Trello: listas por comercio, modo compra, sugerencias de
estación y estimación de gasto con precios reales scrapeados. **Todo el proyecto (UI,
código, commits, respuestas) es en español rioplatense, con voseo.**

## Arquitectura

```
src/app.jsx                     ← FUENTE de la app (React, sin dependencias externas)
src/carnes.js                   ← criterios de carnicería (tablas por comida + recomendación); sin React, lo importa app.jsx
app.js                          ← bundle generado (npm run build) · NO editar a mano
index.html / styles.css         ← shell + utilidades CSS (subset tipo Tailwind escrito a mano)
sw.js                           ← service worker · CACHE = "changuito-vN" (ver Reglas de oro)
manifest.webmanifest / icon-*.png
precios.json                    ← foto de precios que la app descarga al abrir (red-primero en el SW)
scripts/actualizar-precios.mjs  ← robot de precios (Node 20, sin deps)
scripts/mercado-central.mjs     ← precios MAYORISTAS del Mercado Central (Node 20, sin deps); el robot lo importa
precios-mayoristas/ultimo.json  ← salida de ese script: último día publicado, todas las especies (+ .csv)
scripts/sucursales-dia.mjs      ← lista en la terminal las tiendas de DIA (cerca de un código postal, o todas); no guarda nada
scripts/sucursales-coto.mjs     ← lista en la terminal las sucursales de COTO que tienen dato de stock en el catálogo; no guarda nada
.github/workflows/precios.yml   ← corre el robot todos los días 6:00 AR + botón Run workflow
```

- **Persistencia**: `localStorage`, clave `el-changuito-v1`, forma `{ stores: [...] }`. Los
  descuentos por día que el usuario configura en la app van aparte, en
  `el-changuito-dtos-v1`, con forma `{ [storeId]: [{ dia, pct, min?, tope? }] }`.
- **Modelo**: `stores[] → sections[] → items[]`. Ítem: `{ id, name, note, have, spec, price,
  priceNote, priceD, priceV }` (`priceD` = variación en $ contra la foto anterior; la
  pinta `DeltaBadge` como ▲/▼ con porcentaje, y se limpia al editar a mano), `priceL` (fecha
  de la última lectura buena del robot, `l` de `precios.json`; ver "Fallas de lectura y avisos"), `priceMC`
  (solo Verdulería: `{ p: $/kg mayorista del Mercado Central, f: "dd/mm/aaaa", n?: etiqueta }`,
  lo pinta `MCLine` como línea aparte del precio minorista; en los picks va por opción en
  `priceOp[nombre].mc`), `priceLinks` (`[{ url, n? }]`: página del producto en el sitio de
  origen, desde `url`/`urls` de `precios.json`; la pinta `LinkChips` como píldora
  "ver en COTO ↗" bajo la nota de precio en Listas y Comprar, una por corte en Combo/Asado
  ("falda ↗ · osobuco ↗") y solo "↗" en cada opción con precio de un pick; abre en otra
  pestaña y frena el click de la fila; los ítems SIN precio del robot pueden llevar un link fijo
  en `LINK_FIJO` de `src/app.jsx` — hoy Aceitunas → la Esquina de las Aceitunas, página de
  categoría en Wix — y `linksDeItem()` elige cuál pintar), `priceAlt` (solo DIA y COTO, desde `alt` de `precios.json`: la que sigue en precio, `{ p, n, url?, online?, suc?, dif }`;
  ver "La que sigue en precio"), `priceOnline` (desde `online` de `precios.json`:
  el descuento o la promo solo vale comprando por internet; chip "solo online" junto al
  precio en Listas, Comprar y el resumen de precios, y "· solo online" en la opción de un
  pick) + opcionales
  `type:"pick"` (con `options[]`, `picked[]`),
  `askSpec`, `askPrice` (pide el precio pagado al marcarlo comprado y acumula
  `priceHist:[{p,t}]`, últimos 12 pagos — hoy solo Huevo), `dyn` ("carne": el ítem
  "Vaca" de COTO/Carnicería, cuyo corte, precio y nota salen de la recomendación del día y NO
  se guardan; sí guarda `sel`, lo que el usuario eligió comprar: `"reco"` y/o ids de comidas —
  vacío = solo lo recomendado; ver "Carnicería: recomendación por comida"). Sección puede tener
  `banner:"carne"`. `have:false` = "por comprar" (aparece en la pestaña Comprar).
- **Estilos**: solo clases definidas en `styles.css` + estilos inline. Si usás una clase
  utilitaria nueva, agregala a `styles.css` (no hay compilador de Tailwind).
- **Táctil (la app se usa en celular)**: todo lo tocable con blanco de toque de 32–44 px
  (chips y links chicos llevan `padding`/`minHeight`, el círculo de comprado es de 40 px,
  las filas de Listas se tocan enteras); inputs con `fontSize: 16` (iOS hace zoom con
  menos) y 40 px de alto; nav inferior y `main` con `env(safe-area-inset-bottom)`;
  feedback al presionar con la clase `presionable`; grises de texto interactivo
  `#8A8170` (el `#A39B89` es solo decorativo).
- **Listas: una tienda y una categoría a la vez** (pedido 07/12/2026): abrir una tienda cierra la
  que estaba abierta, y dentro de una tienda abrir una categoría cierra la otra (`tienda` y `secDe`
  en `ListsView`). La categoría abierta se RECUERDA por tienda: al cerrar la tienda y volver a
  abrirla sigue abierta la de antes. Animado con `Desplegable` (altura por `grid-template-rows`
  0fr → 1fr + fundido, 220 ms; el contenido se desmonta al terminar de cerrarse) y `Giro` (la ▾
  gira a ▴); con "reducir movimiento" no hay transición. Si al cerrarse lo de arriba el título
  tocado queda tapado por el encabezado o el buscador (`data-pegajoso`), `aLaVista()` desliza la
  página hasta mostrarlo.
  **Comprar, igual** (mismo pedido): una tarjeta de comercio y una sección abiertas a la vez, con la
  sección recordada por comercio; ya no existe "Expandir/Compactar todo". Diferencias: al abrir una
  tarjeta arranca abierta su PRIMERA sección (en Comprar se va a comprar: un toque menos; si la
  recordada ya no tiene pendientes, también vuelve a la primera) y, mientras el usuario no tocó
  ninguna, con pendientes en un solo comercio esa tarjeta va abierta (también si aparece con
  "+ a Comprar"). Los tests de Comprar abren la tarjeta y la sección que miran con `abrirEn()`.
  **Categorías que se abren solas** (11/12/2026, en las dos vistas; `modoSecs()`): un comercio con UNA sola
  categoría la muestra siempre abierta y no se puede cerrar (`TituloSec` sin botón ni flecha); con DOS de un
  solo ítem cada una arrancan abiertas las dos y cada una se cierra por su cuenta (`cerradas`). En Comprar
  cuentan solo las categorías e ítems pendientes, así que el modo cambia a medida que se compra.
- **Buscador de Listas** (12/09/2026): `Buscador` (input `type=search`, 44 px, sticky arriba
  de las tarjetas, cruz propia) + `buscarItems()`: desde 2 letras, sin tildes ni
  mayúsculas, por nombre o por opción de un pick. Mientras se busca, las tarjetas se
  esconden y los resultados van agrupados por comercio con la misma `DisplayRow` (prop
  `contexto` = "sección · opción X"): tocar la fila cambia `have` igual que en las listas.
- **Picks largos en Comprar** (12/09/2026): con más de 10 opciones, `PickPending` arranca
  compacto con las primeras 8 (el orden es plena temporada → temporada → sin dato → fuera,
  así que son las de estación) y la píldora "ver las N ▾" / "ver menos ▴" despliega la lista
  completa a pedido, con o sin precios por opción; lo ya elegido queda a la vista al
  compactar. Hoy solo Fruta (26) lo usa.
- **Grado de procesamiento NOVA** (pedido 09/12/2026): `NovaTag` pinta "P" (procesado) o
  "U" (ultraprocesado) en un círculo de 16 px (clase `nova`; la U en terracota apagada, la P en
  gris; `aria-label`/`title` con la palabra entera; el usuario las entiende sin leyenda) junto al
  nombre en Listas, Comprar y el buscador; en los picks, opción por opción (`NOVA_OPCION`: hoy
  solo Chorizo y Morcilla de la Achura, también en `AchurasLista`). Lo natural y los ingredientes
  culinarios (sal, azúcar, aceites, vinagres, harinas) van SIN marca, como lo fuera de temporada.
  La tabla `NOVA` en `src/app.jsx` va por nombre exacto (es vista: no se guarda ni migra; si se
  renombra un ítem, actualizarla). Decisiones del usuario: ultra = papas fritas, caldo en cubos,
  pan rallado, copos de maíz (los Granix: azúcar, malta, lecitina) y proteína en polvo (por las
  dudas) · proc = latas, extracto y puré de tomate, aceitunas, quesos y las salsas de pescado
  (Squid: anchoa, sal, azúcar; la He Shun Yuan de antes llevaba INS 621 y era ultra) y de soja
  (Kikkoman) · crema de El Puente y aceto Millán = natural · fiambre sin marca (cambia cada vez).

## Comandos

```bash
npm install        # una vez
npm run build      # src/app.jsx → app.js (obligatorio tras tocar la fuente)
npm run check      # sintaxis de la app y del robot
npm run precios    # corre el robot localmente (escribe precios.json)
npm run mayoristas # último día publicado por el Mercado Central → precios-mayoristas/ultimo.json y .csv
                   #   (`-- --mes 2026-09` o `-- --todos` para un mes entero, día por día)
npm run sucursales-dia -- 1425   # tiendas de DIA cerca de ese código postal, con el número para DIA_SUCURSALES
                                 #   (`-- --todas` para todas, `-- --todas quilmes` para filtrar por ciudad, barrio o calle)
npm run sucursales-coto          # sucursales de COTO con dato de stock, con el código para COTO_SUCURSALES
                                 #   (`-- quilmes` filtra por nombre, dirección o zona)
npm test           # tests del robot + criterios de carnicería + smoke test de la app (jsdom sobre app.js compilado)
npm run servir     # servidor local para probar la PWA
```

Deploy: push a `main` republica el sitio (GitHub Pages o Netlify conectado al repo).

## Reglas de oro

1. **Migraciones**: los usuarios ya tienen datos guardados. Cualquier cambio en listas,
   ítems o estructura DEBE agregarse a `migrate()` en `src/app.jsx` (idempotente,
   preservando `have`, `picked`, `spec` y precios). Historial: v2 mueve Huevo a Dietética
   y suma ítems de Farmacity · v3 opciones de Estructurales · v4 unifica el combo de
   carnicería · v5 campos de precio + foto embebida · v6 suma Piñones a Dietética/Perecederos ·
   v7 muda Salsa de pescado a Dietética/Muy duraderos (borra la sección "New Garden" vacía)
   y renombra Champiñones congelados → Hongos para cocinar · v8 suma Alcohol en gel a
   Farmacity/Higiene · v9 `askPrice` en Huevo y siembra `priceHist` desde el precio
   manual previo (fecha tomada del propio `priceV`) · v10 renombra en DIA
   "Vinagre de manzana 1 L" → "Vinagre de manzana 500 ml" (envase real) y
   "Esponja" → "Esponja salvauñas" · v11 suma el comercio Frigorífico Pesce
   (Salmón, Langostinos, Mejillones), antes de Gustitos · v12 suma Pollo entero
   (refrigerado) a COTO/Carnicería · v13 suma la sección Papelera a Otros lugares
   (bolsas y contenedores, sin precios: papelera de barrio sin página) · v14 suma
   Film transparente, Papel aluminio y Papel manteca a DIA/Otros (el rollo más
   barato: el usuario NO quiere comparar por metro) · v15 COTO: la sección
   "Almacén · harinas Chacabuco" pasa a "Harinas Chacabuco" y nace "Almacén"
   (primera) con Extracto de tomate. · v16 renombra "Aceite de girasol 1 L" → "Aceite de girasol"
   (UNA botella de la más barata POR LITRO, del tamaño que sea — no la más barata en $;
   `comparaPor:"l"`; la promo "llevando 2" cuenta) · v17 suma Comida para gatos y Piedras
   sanitarias para gatos a Otros lugares/Tercero (sin precio: Tercero no tiene página;
   crea la sección primera si el celular no la tiene) · v18 suma Guantes grandes a
   DIA/Limpieza e higiene, antes de Jabón Dove (talle grande solamente; el paquete más
   barato; crea la sección después de Almacén si falta) · v19 suma la opción Nabo al pick
   Verdulería/Contundentes, en orden alfabético (ni DIA ni COTO lo venden: solo lleva la
   referencia del Mercado Central, especie NABO) · v20 saca los hongos de Carmín (borra
   "Hongos para cocinar" y la sección Carmín si queda vacía) y suma "Champiñones en lata" a
   COTO/Almacén antes de Extracto de tomate; si los hongos estaban por comprar, la lata nace
   por comprar · v21 suma Caballa en lata a COTO/Almacén, primera de la sección. · v22 parte la Lavandina de DIA en dos: la de siempre
   pasa a "Lavandina para limpieza" (conserva id, estado y precio) y nace "Lavandina para cocina"
   justo antes, con el mismo `have` (si estaba por comprar, las dos lo están) · v23 el aceto
   pasa de BonVino a Laur y de la botella de 250 ml al bidón de 2 L: la sección "BonVino" de
   Otros lugares pasa a "Laur" y el ítem a "Aceto balsámico Millán 2 L" (conserva id, nota y
   estado; borra el precio viejo, que era de otro envase) · v24 suma a Otros lugares/Laur
   "Aceite de oliva Laur 500 ml" (antes del aceto) y "Vinagre de manzana / de vino blanco / de
   vino tinto Lucaévivo" (después), en stock; crea la sección después de Tercero si falta · v25
   Verdulería: Limón, Palta y Tomate pasan de "Siempre en stock" a la sección nueva "A veces en
   stock", la ÚLTIMA de Verdulería (se mudan enteros; la sección solo nace si hay algo que mudar) ·
   v26 COTO/Carnicería: "Combo de temporada" y "Roast beef" se reemplazan por UN ítem, "Carne de
   temporada" (`dyn:"carne"`, después de Asado): si alguno de los dos estaba por comprar, nace por
   comprar; los precios viejos no se heredan (eran de cortes fijos) · v27 ese ítem pasa a llamarse
   "Vaca" (conserva id y estado; queda en orden alfabético, después de Pollo entero) y absorbe al
   ítem "Asado", que sale SIN dejar nada elegido aunque estuviera por comprar (al usuario no le
   gustó encontrarse el asado marcado por default). v26 reconoce su ítem por `dyn:"carne"` · v28
   "Cortes vacunos recomendados" (nombre de un build intermedio del 05/12/2026) → "Vaca", y ahí
   `sel` se limpia UNA vez (ese build preelegía el asado) · v29 el pick "Achura" de COTO/Carnicería
   suma las opciones Hígado y Mondongo, al final (conserva `picked` y estado; solo agrega lo que falte) ·
   v30 nace Otros lugares/"Asia Oriental" (en el lugar de "Tienda Nova", que se borra si queda vacía; si
   no estaba, después de Laur) con "Salsa de pescado Squid 300 ml" (era "Salsa de pescado", la He Shun
   Yuan de New Garden, en Dietética/Muy duraderos) y "Salsa de soja Kikkoman 500 ml" (era "Salsa de soja
   Lee Kum Kee premium" de Tienda Nova): conservan id, estado y nota (menos "La compramos en New
   Garden"); el precio viejo se borra, era otro producto · v31 Verdulería/"Algo de cada categoría" pasa a
   categorías por lugar en el plato (`VERDU_CATS`): "Solo ensalada" → "Crudos de ensalada", "Estructurales" →
   "Verduras de sartén" (+ Chaucha y Coliflor), "Apoyo" → "Hojas de cocción", y "Contundentes" se parte en
   "Verduras de horno" (nace en su lugar, id `mig-verdu-horno`, con su estado) y "Almidones" (conserva su id):
   cada una conserva id, nota y estado de la que renombra; `picked` y `priceOp` siguen a cada opción; el
   precio del pick se borra (lo trae precios.json, que ya tiene las claves nuevas). v31 usa las listas
   congeladas `VERDU_CATS_V31` · v32 "Aromáticos de cocción" → "Aromáticos" (conserva id, nota y estado) y
   suma el Apio primero, que sale de "Crudos de ensalada" con su `picked` y su `priceOp`; "Verduras de sartén"
   suma Pak choi y Repollitos de Bruselas en orden alfabético · v33 "Crudos de ensalada" suma Achicoria,
   Escarola y Radicchio en orden alfabético (`sumarEnOrden()`; conserva picked y estado).
2. **Service worker**: tras cualquier cambio en archivos cacheados (app.js, styles,
   index, íconos), subir la versión `changuito-vN` en `sw.js` o los celulares siguen
   viendo la versión vieja. Hoy va por **v46**. `precios.json` es red-primero: no requiere bump.
3. **Los nombres de ítems son claves**: `precios.json` y el robot matchean por el `name`
   exacto del ítem (tildes incluidas). Renombrar un ítem rompe su precio → actualizar
   también `ITEMS`/`ITEMS_ELPUENTE` en el robot, la `PRICES` embebida y agregar migración.
4. **Criterio de precios** (definido por el usuario): el más barato normalizado por kg/L
   entre tamaños similares (ventana 0.2×–3.5×), redondeando paquetes hacia arriba para
   cubrir la cantidad (ej. 2× 500 g para 1 kg). Quesos de mostrador: `fraccionado:true`
   estima la fracción (`qty` en kg). Preferencias fijas: papas fritas **solo tubo**.
5. **Temporada**: calendario del hemisferio sur (zona pampeana), datos en `SEASON`.
   Fuera de temporada NO se muestra etiqueta (silencio, nunca "fuera de temporada").
   La carnicería de COTO cambia sola con la estación (frío = abr–sep, `esInvernal`): en frío van
   primero braseados, estofados y guisos; en calor, bifes y salteados (ver "Carnicería:
   recomendación por comida"). Ya no hay cortes fijos por estación.
   La pestaña Temporada arranca en el mes actual y tiene una tira de 12 letras (E F M A
   M J J A S O N D) para consultar cualquier otro mes, con "volver a hoy"; el mes de
   hoy queda marcado con borde aunque se esté mirando otro.
   Verdulería/"A veces en stock" (Limón, Palta, Tomate; pedido 01/12/2026): lo que está en PLENA
   temporada (`p` de `SEASON`) se MUESTRA en "Siempre en stock" (orden alfabético) y la sección
   "A veces" se oculta si queda vacía. Es solo vista (`conTemporada()` en App, mes real, no el
   que se mira en la pestaña Temporada): lo guardado no se mueve y al terminar el pico vuelve
   solo. `patchItem` busca el ítem por id en todo el comercio si no está en la sección que le
   pasa la vista. Sin pico a propósito (el usuario lo sabe y no le molesta): Banana, Perejil,
   Verdeo; sin dato en `SEASON`: Ajo, Cebolla, Cúrcuma, Jengibre, Papa, Zanahoria.
6. **`askSpec`** (campo "qué buscar" al activar) es solo para: Café, Crema rosácea,
   Proteína, Queso premium, Fiambre, Té a elección. No generalizarlo. Ídem `askPrice`
   (precio pagado al comprar, con historial): solo Huevo.
7. **Ediciones manuales de precio** llevan `priceV: "manual@" + versión` y se respetan
   hasta que llegue una foto de precios más nueva (que pisa todo). Desde 20/08/2026 la
   app NO tiene modo Editar (el usuario lo pidió: sin renombrar/agregar/borrar ítems ni
   tocar precios a mano); la única entrada manual que queda es `askPrice` (Huevo).
8. **Tests**: no hay framework; el patrón usado es smoke-tests con `jsdom` (mock de
   `localStorage` y `fetch`, eval de `app.js`, asserts sobre `textContent`) y tests de
   `elegir()`/`parseQty()` importando el robot con listados simulados
   (`scripts/test-precios.mjs`, se corren con `npm test`); el lector del Mercado
   Central tiene los suyos con ZIP y planillas BIFF2 sintéticas
   (`scripts/test-mercado-central.mjs`), y los criterios de carnicería se prueban
   importando `src/carnes.js` directo (`scripts/test-carnes.mjs`). Ante cambios de
   lógica, escribir uno de esos antes de dar por cerrado.

## Sistema de precios

- La app aplica al abrir: `PRICES` embebida (fallback) → `precios.json` del sitio
  (versión más nueva gana). Función central: `applyPrices(stores, prices, version)`.
- El robot: DIA vía API pública de VTEX (`/api/catalog_system/pub/products/search/?ft=...`)
  con fallback a páginas de categoría HTML (`cat` en la config). `buscarVtex()` PAGINA de
  a 50 leyendo el total del header `resources` (tope 500): hasta el 09/09/2026 solo leía
  la primera página y en Farmacity "pasta dental" (147 resultados) la Oral B 4 en 1 de
  180 g a $3.351 quedaba en la segunda; "desodorante" tiene 450. Conserva el precio
  anterior si un ítem no matchea; nunca escribe si TODO falló.
- **Fallas de lectura y avisos** (pedido 10/12/2026): una falla nunca borra un precio (queda el de
  la última lectura buena), pero ahora se NOTA. Cada entrada de `prices` lleva `l` = fecha de la
  última lectura buena (`marcarLecturas()` al final de la corrida: hoy para lo leído; lo que falló
  conserva la suya, o toma la `version` de la foto anterior si no tenía); los cortes y achuras de
  `carnes` también (`juntarCortes()`/`armarCarnes()`). En la app es `priceL` y, si quedó
  `DIAS_VIEJO` (3) días o más detrás de la foto (`version`, no de hoy: si la foto entera es vieja ya
  lo dice "Precios al…"), `ViejoChip` pinta "precio del dd/mm" en gris junto al precio (Listas,
  Comprar, Oportunidades) y el "Total estimado" suma "· N con precio viejo". Los cortes de la
  recomendación de carnicería no llevan chip (solo el aviso del robot). Al terminar, `resumenCorrida()`
  junta, por comercio (`cerrarGrupo()` en `main`): **errores** = un comercio que hoy no devolvió
  NADA, o precios sin poder leerse hace 3 días o más; **avisos** = ítems que fallaron hoy con precio
  reciente, Mercado Central caído, stock por tienda de DIA sin respuesta; **notas** = ítems sin
  precio nunca (Achiote) o sin referencia. `publicarResumen()` lo imprime ("— Resumen —") y en GitHub
  deja anotaciones `::error`/`::warning`, el resumen de la corrida (`GITHUB_STEP_SUMMARY`) y la
  salida `grave`: el paso "Avisar si algo anda mal" del workflow, DESPUÉS de commitear los precios,
  termina la corrida en ROJO para que llegue el mail (los avisos quedan en amarillo, sin mail). Si
  NINGÚN ítem se leyó, como antes, no escribe y sale con error.
- Página del producto ("ver en el navegador", pedido 07/09/2026): cada candidato lleva
  `url` (VTEX `link` · COTO `https://www.coto.com.ar/productos/<slug>/` + `data.url` (`urlCoto()`; la ruta en singular NO renderiza el producto, verificado 07/09/2026) · Frutos del
  Are `permalink` (la variación trae el peso preseleccionado) · New Garden `url_key` +
  `url_suffix` · TiendaNube `offers.url` · páginas fijas: la propia `url` del ítem) vía
  `conUrl()` (solo agrega la clave si existe: los `deepEqual` de los tests no cambian);
  `elegir()`, `elegirVerdura()`/`mejorVerdura()` y `notaPorKg()` la conservan en el
  ganador y viaja en `precios.json` como `url` (ítems simples y `op[nombre].url` en los
  picks; el pick lleva la de su opción más barata) o `urls: [{ n, url }]` en Combo/Asado
  (una por corte). El Puente publica un listado sin páginas por producto: sin `url`.
- Variaciones de precio: cada entrada de `precios.json` puede llevar `d` (diferencia
  en $) y `dv` (desde cuándo rige el precio de hoy, `conDelta()`). **Desde el 11/12/2026 `d` se
  mide contra el precio HABITUAL, no contra la corrida anterior** (pedido del usuario: una suba
  de 1 o 2 días daba, al volver, un ▼ "¡es el momento!" falso, y el fin de una oferta corta un
  ▲ "sobreprecio" falso). Cada entrada lleva `h`, su historial de CAMBIOS (`{ "dd/mm/aaaa":
  precio desde ese día }`, el punto más viejo vale hacia atrás, podado a la ventana) y el
  habitual es la MEDIANA de los 14 días anteriores a hoy (`VENTANA_DIAS`), día por día: una
  suba u oferta de pocos días no la mueve (al volver no hay `d`, y el log dice "↺ volvió a su
  precio habitual") y un cambio que se sostiene pasa a ser el habitual en ~8 días. Las
  entradas sin `h` arrancan con su precio y, si traían `d`/`dv`, con el de antes del cambio.
  La app no lee `h`. Correr el robot dos veces el mismo día no duplica (manda la última). La app la
  considera "reciente" por 4 días (`DIAS_AVISO`): muestra el badge ▲/▼ con "hace Nd"
  y arma la tarjeta "Oportunidades" en Comprar — pendientes que bajaron (¡es el
  momento!), en stock que bajaron (botón "+ a Comprar") y pendientes que subieron
  (⚠ sobreprecio). Compacta (08/09/2026, las listas empujaban la compra fuera de
  pantalla): el título lleva las cuentas ("· 2 que necesitás · 9 que ya tenés"), cada
  lista de pendientes muestra hasta 3 filas y el resto va detrás de la píldora "ver las
  N ▾", y lo que ya tenés queda plegado entero en "Ya los tenés y bajaron · N ▾". Cambios de CRITERIO (otro producto elegido) van sin `d`: no son
  movimientos de mercado. Al corregir uno a mano en precios.json, borrarle `d`, `dv` Y `h`
  (si no, el próximo robot lo compara contra el historial del producto viejo). El log del robot solo flecha lo que cambió HOY.
- Descuentos por día de semana (vigente 08/2026: DIA martes -20%, miércoles -10%
  y jueves -15% ·
  El Puente lun a vie -20% con TOPE de $6.000 de descuento · COTO mar -20%, mié -15%,
  jue -30% y vie -25% SIN carnicería ni harinas comunes): se EDITAN en `DESCUENTOS`
  al tope del robot (pueden cambiar días, porcentajes, topes o comercios; clave = id
  del comercio en la app; `dia:"martes"` para un día o `dias:[...]` para un rango,
  `tope` y `min` opcionales en $; si la promo excluye partes del comercio, la config es
  `{ sin: { secciones: [...], items: [...] }, promos: [...] }` con nombres exactos
  de la app) y viajan en `precios.json` (campo `descuentos`). La app aclara en la
  tarjeta cuánto de lo pendiente queda afuera ("no aplica a $…"). La app
  muestra en Comprar el precio por día en cada ítem ("mar $…" / "lun-vie $…"), el
  subtotal por día en la tarjeta (recortado al tope si corresponde), resalta si el
  descuento es HOY, y AVISA con ⚠ cuando lo pendiente supera lo que el tope devuelve
  (compra óptima = tope ÷ pct). El "Total estimado" muestra además el total CON los
  dtos de hoy (la mejor promo vigente hoy por comercio, tope incluido) y el ahorro.
  **Mínimo de gasto** (`min`, pedido 12/2026; como el `tope`, es de CADA promo/día): esa promo
  aplica solo si lo pendiente del comercio llega a ese monto. El gasto que se compara (`gastoDe()`) es TODO lo pendiente con precio del
  comercio, también lo excluido de la promo (es lo que se paga en la caja); no cuentan los ítems
  de referencia de otro comercio (`priceSrc`). Si no llega: `ahorroDe()` da 0, no se muestran los
  precios por día en los ítems, la tarjeta dice "· no llega al mínimo" y avisa "⚠ Lo pendiente
  ($…) no llega al mínimo de $… del dto del martes: faltan $…". Con mínimo y tope juntos, el aviso de
  tope no aconseja comprar menos que el mínimo. Sin `min` o sin `tope` = no hay.
  `DESCUENTOS_SNAPSHOT` en `src/app.jsx` es solo el respaldo sin red: mantener a
  mano con el robot cuando cambie la promo.
- **Configurables desde la app** (pedido 26/09/2026): en Listas, la tarjeta de cada comercio
  abre `DtosEditor` con el resumen ("Dto. adicional: mar -20% · mié -10%") y la píldora
  "editar dtos ▾": un % por cada día de la semana, con el día de hoy marcado. CADA día con
  descuento tiene además SU "mínimo $" y SU "tope $" (vacíos = no hay; solo aparecen en los días
  que tienen un %): el usuario aclaró que el mínimo y el tope son de cada dto de cada día por
  separado, NO del comercio (una primera versión cargaba uno solo para todos los días). El
  resumen muestra las condiciones junto a cada dto: "mar -20% (mínimo $ 15.000 · tope $ 1.000) ·
  jue -10%". Se guarda en `el-changuito-dtos-v1` (un array de promos por comercio) y
  `mezclarDtos()` lo superpone a lo que trae `precios.json`, COMERCIO POR COMERCIO, sin
  tocar las exclusiones (`sin`), que siguen saliendo del JSON y se muestran como aviso.
  El resumen marca "· tuyo" cuando hay config propia y "Volver al de la app" la borra.
  Al abrir el editor, si dos promos del JSON pisan el mismo día (lunes -30% y lun-vie -20%)
  se carga la mejor, como hace el resto de la app.
- **Página del comercio** (11/12/2026): `LINK_COMERCIO` en `src/app.jsx` (por id; hoy solo El Puente →
  ofertas.lacteoselpuente.com.ar) pinta la píldora "ver en El Puente ↗" al abrir su tarjeta, en Listas y en Comprar.
- **Solo online** (pedido 09/09/2026): DIA/Farmacity lo anuncian en el NOMBRE del teaser o
  del highlight ("2x1 Solo Web#…", "-50% Solo Web#…"; `ONLINE_RE` en el robot, mirando
  `DiscountHighLight`+`clusterHighlights` para el descuento ya aplicado y
  `Teasers`+`PromotionTeasers` para la promo "llevando N"); COTO en `sale_type`
  "Exclusivas" y las imágenes `saleImageN` OfertaDigital/ExclusivoDigital. El candidato
  lleva `online: true` (`conOnline()`), `elegir()`/`notaPorKg()`/`elegirVerdura()` lo
  conservan, la nota termina en "· solo online" (en Combo/Asado "(solo online)" por corte)
  y viaja en `precios.json` como `online` (también en `op[nombre].online`).
- Promos VTEX "llevando N" (2x1, 3x2, 2da unidad al X%): NO vienen aplicadas en `Price`,
  viajan en `Teasers`/`PromotionTeasers`; `promoVtex()` las detecta y suma un candidato
  extra con el precio EFECTIVO por unidad y la condición a la vista en la nota
  ("· 2x1 llevando 2"). Los `DiscountHighLight` ya están aplicados al precio: ignorarlos.
  Vale para DIA y Farmacity (comparten `buscarVtex`).
- Farmacity es VTEX como DIA (`ITEMS_FARMACITY` reusa `buscarVtex`). El campo
  `comparaPor` normaliza el "mejor precio" por lo que corresponde: máquinas y
  preservativos por unidad, enjuague por litro, hilo por metro, pasta por kg.
  OJO con rejects tipo /ni[ñn]/: "Whitening" contiene "nin" — usar /ni[ñn][oa]/.
- COTO: el sitio nuevo (coto.com.ar) es una SPA; el catálogo se lee del buscador
  Constructor.io (`ac.cnstrc.com/search/...?key=` con la key pública del bundle).
  `listPrice` = precio del paquete POR SUCURSAL (en cortes "X KG" es $/kg); se toma la
  moda entre sucursales (hay outliers de data mala). **SKUs fantasma** (desde 07/09/2026):
  el catálogo trae productos con precio en todas las sucursales pero `store_availability`
  VACÍO (la "Cebolla Premium Xkg" a $999, las bolsas a $299, la Sémola COTO en 2x1, el
  tomate cherry a $7.499): no se venden en ninguna y no aparecen en el sitio →
  `paresDesdeCoto()` los descarta (si el campo falta, no filtra). **Pesables**
  (`product_weighable: 1`, se cobran por KGS): el candidato lleva `pesable: true` y
  `elegir()`/`elegirVerdura()` toman `listPrice` como precio POR KILO aunque el nombre
  diga "Bolsa Entre 1,5 Kg A 2 Kg" (la papa, 08/09/2026: antes se dividía por 1,5). Las OFERTAS no tocan `listPrice`:
  viajan en `data.discounts[]` (`discountText` "15%Dto"/"2x1", `discountPrice`,
  `takingText` "Llevando N" o null) — `promoCoto()` las lee: la directa REEMPLAZA el
  precio (nota "oferta -X%"), la de "llevando N" suma un candidato aparte con el
  precio efectivo, igual que las promos VTEX. El ítem compuesto
  "Asado" ya no existe (05/12/2026): es una comida más de la recomendación de carnicería.
- **Sucursales de COTO** (pedido 05/12/2026): variable de entorno `COTO_SUCURSALES` con los
  códigos de las sucursales donde compra (`leerSucursales()` toma solo los números, así que vale
  con comas, espacios o escrito como lista con corchetes; completa con ceros a 3 dígitos; el
  orden define "sucursal 1", "sucursal 2"). **PRIVACIDAD, regla del usuario: los códigos dicen dónde compra y NO
  pueden quedar en ninguna salida** (ni en el log del robot, ni en precios.json, ni en este repo:
  no escribirlos en tests, comentarios ni documentación). Todo se nombra por la POSICIÓN en la
  lista: "sucursal 1" es el primer código, "sucursal 2" el segundo. Por eso en GitHub va como
  SECRETO (Settings → Secrets and variables → Actions → Secrets; el workflow lo pasa por `env`):
  como variable, GitHub lo imprimiría en el encabezado del paso.
  **De dónde salen los códigos** (11/12/2026): `npm run sucursales-coto` (`scripts/sucursales-coto.mjs`) los
  lista en la terminal, sin guardar nada. Cruza la página pública coto.com.ar/sucursales (bloque
  `SOURCE_DATA`: ~120 sucursales por zona, con su número sin ceros; es el mismo código del catálogo) con
  los códigos que aparecen en `store_availability` del catálogo (varias búsquedas, `BUSQUEDAS`), y muestra
  SOLO las que tienen dato de stock: el catálogo informa unas 35, las que venden online. Las demás existen
  pero el robot no puede avisar nada de ellas; la de La Plata (calle 43) NO está entre las que tienen dato
  (verificado 11/12/2026: tampoco figura en `price[]`). Un código del catálogo que la página no nombra se
  avisa al final. Los tests usan códigos y sucursales inventados.
  **El stock es solo un AVISO: no cambia qué se elige ni qué se recomienda** (decisión del
  usuario, 05/12/2026: "que recomiende todo igual esté o no en sucursal, pero que me avise —puede
  ser solo el número, o un vacío— para poder accionar"; la primera versión prefería lo que estaba
  en stock y sacaba de la recomendación lo que no). Con la lista cargada, `paresDesdeCoto()` le
  pone a cada candidato `suc`: las posiciones de la lista donde figura, según `store_availability`
  del catálogo (`[]` = en ninguna; sin ese dato no se marca). El elegido lo conserva:
  `elegirCorte()` en cortes y achuras, `conSucursales()` en los ítems de la lista (lo reconoce por
  su página), y viaja en precios.json (`carnes.sucursales` = cuántas hay configuradas). En la app
  es `SucChip`/`txtSuc()`: "suc. 2", "suc. 1·2" o "suc. —", junto a cada corte recomendado, en el
  ranking, en las rebajas, en las achuras, en la nota de "Vaca" ("marucha $… (suc. —)") y, para
  los ítems comunes de COTO, junto al precio (`priceSuc`). El log agrega a cada línea "· stock en
  sucursal 1" / "⚠ SIN STOCK en tus sucursales" (`stockLog()`), lista lo que no está en ninguna y,
  si una posición de la lista no aparece en ningún producto (código mal escrito), lo avisa por su
  posición. Con la lista vacía no viaja `suc` y NADA cambia. El precio sigue siendo el general
  (moda entre todas las sucursales) y la verdulería (referencia DIA/COTO) no mira stock. El dato
  varía de verdad por sucursal: en una prueba con un código cualquiera del catálogo faltaban 8 de
  32 cortes, casi todos con hueso.
- **Sucursales de DIA** (pedido 12/2026, "lo mismo en DIA"): variable de entorno/secreto
  `DIA_SUCURSALES` con los NÚMEROS de tienda (`leerTiendasDia()`: solo los números, sin completar
  con ceros). Mismas reglas que en COTO: el stock es solo un AVISO (no cambia qué se elige), viaja
  como `suc` (posiciones de la lista; `[]` = en ninguna), la app lo muestra con `SucChip` junto al
  precio (`priceSuc`), y los números de tienda NO salen en el log, ni en precios.json, ni se
  escriben en el repo. La mecánica es otra: en DIA cada tienda que vende online es un vendedor de
  VTEX, "ardiaprod<número>", y el dato no viene con el precio: el robot guarda el SKU del
  producto elegido (`sku` en los candidatos de `paresDesdeVtex`) y, después de los ítems de DIA,
  le pregunta al carrito del sitio por tienda (`stockDia()` → POST a
  `/api/checkout/pub/orderForms/simulation`, de a 40 productos; "available" = hay). Una tienda
  que no responde o no existe (el carrito devuelve ORD027 y ningún ítem) no cuenta y se avisa por
  su posición (`sucDeTiendas()`: no se da por "sin stock" lo que no se pudo consultar); si no
  responde ninguna, no se publica `suc`. Un ítem sin match hoy pierde el `suc` viejo. El log
  resume: sin stock en ninguna, "solo en algunas" y cuántos están en todas. Solo existen las
  tiendas con venta online o retiro: `npm run sucursales-dia -- <código postal>` lista las
  cercanas en la terminal del usuario, sin guardar nada, y `-- --todas [texto]` lista todas (834
  el 06/12/2026), opcionalmente filtradas por texto. DIA solo responde "las tiendas cerca de un
  código postal" (hasta 300 por consulta, de a 100), así que `--todas` barre el país desde los
  códigos postales de `REFERENCIAS` (densos en el AMBA) y junta sin repetir; avisa cuando DIA
  cortó en 300 en alguna zona. No se aplica a Farmacity ni a las
  referencias de verdulería. Es stock real de venta online, mejor dato que el de COTO.
- **Carnicería: recomendación por comida** (pedido 05/12/2026; reemplaza a "Combo de temporada",
  "Roast beef" y "Asado"). La app recomienda qué corte comprar para cada comida según el precio
  del día; todo cuelga de UN ítem de la lista, "Vaca" (`CARNE_ITEM`; el usuario quiso ese
  nombre corto).
  - **Qué comprar** (`sel` del ítem, `compra(reco, sel)`): por defecto "Lo recomendado" (`RECO`,
    `cortesDeEstacion()`): 1 kg de la MEJOR COMPRA de la primera comida de la estación + 1 kg de
    su corte "PARA SUBIR"; si no hay uno para subir, la mejor compra de otra comida de la estación
    que sea otro corte, y si coinciden, el mismo corte dos veces. A precio normal: verano marucha
    + bife ancho con hueso; invierno azotillo + osobuco; con rebajas sigue a la oferta (el 4/12:
    marucha + bife de chorizo). NO se fuerza un segundo corte distinto: así salía arañita en
    verano (la segunda de salteados), 32 % más cara que la marucha por casi la misma nota, y el
    usuario preguntó si tenía sentido. El usuario
    puede sumar o cambiar por comidas puntuales, VARIAS a la vez ("hago un asado y además quiero
    empanadas", "se me antojó una hamburguesa"): cada una suma su mejor compra, y si un corte se
    repite se junta en una línea con más kilos ("falda ×2 … · estimo 1 kg por cada uso"). Es poco
    frecuente: las comidas están detrás de la píldora "+ una comida en particular"
    (`CarneSelector`); las elegidas quedan a la vista, van primeras en la lista con 🛒, y nunca
    queda vacío (al destildar lo último vuelve "Lo recomendado"). Al marcar comprado, `sel` se
    limpia. El selector está en Comprar (arriba de la recomendación) y también en LISTAS, bajo la
    fila, apenas se marca "Vaca" por comprar (`children` de `DisplayRow`, con stopPropagation):
    el usuario no quiere ir de Listas a Comprar para elegir qué. Nada viene preelegido salvo "Lo
    recomendado".
  - **Comidas de varios cortes** (`COMBOS`): el asado a la parrilla, como le gusta al usuario, es
    un corte CON HUESO (tira de asado, o falda como reemplazo) + uno ESTILO VACÍO, que se hace con
    tiempo y la grasa se mezcla con la carne (vacío, tapa de asado, matambre, picaña). Se elige la
    mejor compra de cada parte, la porción se reparte mitad y mitad, y el detalle muestra las
    alternativas de cada parte ("O si no: asado de tira … nota 9,0").
  - **Criterios** (`src/carnes.js`, comentados al tope del archivo): 16 comidas, cada una con su
    tabla `[corte, sabor, segundo criterio, descarte, cómo queda]`. nota = 60 % sabor + 40 %
    segundo criterio · $/porción = precio × gramos ÷ (1 − descarte) · calidad/precio = nota por
    cada $1.000 de porción · "mejor compra" = la mejor calidad/precio con nota 7 o más
    (`NOTA_MIN`) · "para subir" = el de más nota que cuesta hasta 35 % más por porción y saca 1
    punto o más (`SUBIR_HASTA`, `SUBIR_GANA`). Sabor, segundo criterio y descarte son CRITERIO
    de Claude (estimaciones, no mediciones): el usuario los aceptó como punto de partida.
  - **Ofertas**: el ranking usa lo que se paga HOY (`p`); si está rebajado, `pn` es el precio
    normal y la app lo muestra ("rebajada -11% · normal $…"); si la mejor compra gana solo por
    la rebaja, aclara cuál sería sin ella. Sin rebajas dice "todo a precio normal".
  - **Estación** (decisiones del usuario): frío (abr–sep) = braseados, estofados, guisos,
    puchero, pastel de papa, desmechada, bifes a la criolla y HORNO · calor = bifes y salteados
    · todo el año = milanesas, hamburguesas, empanadas y PARRILLA · **poco frecuentes** = vitel
    toné y carne cruda, SIEMPRE el último grupo y en ese orden (`ORDEN_COMIDAS.raro`): son solo
    de consulta, no generan avisos de rebaja ni entran en la estimación. La carne cruda va última
    y con advertencia (`AVISOS`): el usuario no la come porque la carne de mostrador no tiene
    controles bromatológicos suficientes. La estación ORDENA, no esconde: a la vista las de la
    estación; el resto, en grupos plegados.
  - **Cortes que no quiere para una comida** (`EVITAR`): quedan en el ranking, grisados y con el
    motivo, pero nunca salen como mejor compra, "para subir" ni rebaja. Hoy: Falda en
    hamburguesas (la consigue CON HUESO y deshuesarla en crudo para picarla es muy engorroso; en
    empanadas, pastel de papa o desmechada no molesta porque se cocina con el hueso).
  - **Freezer**: el usuario congela hasta 6 meses (`FREEZER_MESES`). Un corte rebajado 10 % o
    más (`REBAJA_AVISO`) que queda entre las 3 mejores compras de alguna comida se avisa: "para"
    las comidas de la estación y de todo el año, "🧊 para el freezer" las de la otra estación.
  - **Solo carne vacuna** (sin cerdo ni pollo) y **precios generales de COTO** (moda entre
    sucursales). El stock por sucursal se AVISA pero no cambia nada de la recomendación: ver
    "Sucursales de COTO".
  - **Achuras** (pedido 05/12/2026: "las mismas recomendaciones según las ofertas para las
    achuras"): `ACHURAS` en `src/carnes.js` (las 8 opciones del pick "Achura": molleja, chorizo,
    morcilla, chinchulín, lengua, riñón y, desde el 06/12/2026, hígado y mondongo — con esas dos están
    TODAS las menudencias vacunas que COTO vende por kilo: no tiene corazón, tripa gorda ni sesos; la
    salchicha parrillera, que es un embutido, quedó afuera a propósito; porción 100 g limpios; puntajes
    estimados por Claude; hay un test que cruza `ACHURAS` con `ACHURAS_CARNE`) se
    ordenan con la MISMA cuenta que los cortes. No son una comida de `COMIDAS` (no se reemplazan
    entre sí y no entran en "Qué voy a comprar" ni en la estimación de "Vaca"): `recomendar(cortes,
    mes, achuras)` devuelve `achuras` (su ranking) y suma las rebajadas 10 % o más a `rebajas`,
    marcadas `achura`. Robot: `ACHURAS_CARNE` (menudencias y embutidos POR KILO; chorizo y morcilla
    comunes, sin bombón ni copetín) → `carnes.achuras`, igual forma que los cortes. App:
    `AchurasLista` (de mejor a peor compra, con rebaja, aviso de stock, $/kg y lo que cuestan 100 g)
    va bajo el pick "Achura" pendiente en Comprar y en la píldora "Achuras" de la recomendación
    (antes de "Poco frecuentes", que sigue última); la tarjeta de rebajas las avisa aparte, con su
    botón "+ achuras a Comprar", cuando el ítem está en stock. El ítem "Achura" sigue SIN precio
    en el total (decisión del 09/08/2026) y elegir cuáles se compraron sigue siendo el pick.
  - **Caldo y fondo** (06/12/2026; el usuario marcó que "Puchero y caldo" mezclaba dos cosas):
    la comida quedó como "Puchero" (se come la carne; el caldo es su segundo criterio) y el caldo
    solo va APARTE, en `CALDO` de `src/carnes.js`. No es una comida de `COMIDAS`: solo de
    consulta, sin avisos de rebaja ni lugar en "Qué voy a comprar". Se mide por LITRO: `g: 500`
    (medio kilo por litro de caldo casero; un fondo concentrado lleva el doble y el orden no
    cambia) y descarte 0, porque todo va a la olla; sabor = el que le deja al caldo, segundo
    criterio = cuerpo (gelatina); la carne no se cuenta como comida. Lleva hueso, espinazo y
    chiquizuela además de los cortes de olla (puntajes estimados por Claude). A precio normal
    gana el espinazo (~$2.000 el litro); el osobuco hace el mejor caldo pero cuesta más del
    doble. `recomendar()` devuelve `caldo` (misma cuenta que una comida, vía `recoComida`). App:
    píldora "Caldo y fondo · N" en `CarneReco`, después de "Achuras" y antes de "Poco
    frecuentes", pintada con `AchurasLista` (prop `derecha` = "lo que cuesta el litro de caldo";
    en gris los de nota menor a 7) y una línea que aclara que se combinan (uno de sabor +
    chiquizuela para el cuerpo). En el PDF es una página propia después de Puchero, sin columna
    de descarte y con la mezcla "Espinazo + chiquizuela (2 a 1)"; aparece en el resumen como
    "(por litro)" y no cuenta en "Los cortes que más rinden".
  - **Robot**: `CORTES_CARNE` (35: los 32 cortes + Chiquizuela, Espinazo y Hueso, que COTO vende
    en Bovinos por kilo y solo se usan en "Caldo y fondo"; `name` = nombre exacto en
    `src/carnes.js`, hay un test que lo cruza con `COMIDAS` + `CALDO`) → `elegirCorte()` toma el más barato por kilo de la categoría Bovinos (sin
    elaborados ni promos "llevando N") → `carnes: { f, cortes: { [corte]: { p, pn?, n, url?,
    online? } } }` en precios.json (`armarCarnes()`: con error de red el corte conserva lo
    anterior; sin match, sale). Las rebajas de carnicería de COTO YA vienen en `listPrice`; el
    precio normal está en `discounts[].regularPriceText` ("Precio Contado: $12999") →
    `normalCoto()` lo lee y el candidato lleva `normal`.
  - **App**: `carnes` vive en el estado (no se persiste; sin red vale `CARNES_SNAPSHOT`, precios
    normales). `conCarne()` le pone al ítem precio y nota de VISTA (`compra()` con su `sel`)
    — entra en el total y nunca se guarda; `dynNote()` dice para qué es ("Para lo de estación
    (bifes y salteados) + asado a la parrilla · el corte lo elige el precio de hoy"); la nota empieza con "hoy conviene…" o "al dd/mm convenía…" según
    la fecha de `carnes` (sin eso parecía un combo fijo que había quedado viejo). `CarneReco`
    pinta la recomendación COMPACTA (05/12/2026, la pantalla quedaba muy larga): a la vista solo
    las comidas de la estación, una FILA cada una (comida, mejor compra, costo por porción) que
    se toca para desplegar el detalle (precio por kilo, cómo queda, "para subir", "ver los N
    cortes" con el ranking entero); el resto va en píldoras que abren de a un grupo: "Todo el
    año", "De frío/calor", "Achuras", "Caldo y fondo", "Poco frecuentes" y "🧊 Para el freezer". Va en Comprar bajo el ítem
    pendiente y en Temporada, que tiene un selector arriba (🥬 Quinta | 🥩 Carnicería; arranca
    en la quinta) para que cada vista entre en una pantalla; ahí "Todo el año" arranca abierto
    y, si se mira otro mes, no se ofrece el freezer. `CarneRebajasCard`: con la carne EN STOCK y rebajas que convienen, avisa en
    Comprar (también con "Nada pendiente") y ofrece "+ a Comprar".
  - **PDF**: las tablas salieron de `guia-cocina/comparativa-carnes.mjs --json` (carpeta fuera de
    git; el caldo viaja en `caldo`, aparte de `usos`). Si cambian los puntajes, cambiarlos en
    los dos lados.
- Dietética: frutosare.com.ar (WooCommerce) vía Store API pública
  (`/wp-json/wc/store/v1/products?search=...`; los productos variables llevan otra
  llamada `?type=variation&parent=ID` y el PESO se junta desde el padre), con
  newgarden.com.ar (Magento, POST GraphQL a `/graphql`) como RESPALDO cuando FA no
  tiene el producto; `fuente:"ng"` busca solo ahí (hoy nadie lo usa: la salsa de pescado se
  mudó a Asia Oriental el 09/12/2026). Las notas de lo
  que sale del respaldo terminan en "· New Garden". Precios SOLO DE REFERENCIA: el
  usuario compra en dietéticas de barrio sin página. Criterio `cercano` en `elegir()`:
  cantidad del usuario × $/kg del paquete de tamaño más parecido (bandas de similitud;
  dentro de la banda gana el $/kg más barato) — NUNCA el paquete grande aunque sea más
  barato por kg (no puede stockearlo). `RECHAZO_DIET` filtra especieros/frascos caros
  (El Castillo, Dicomere, Natier…).
- Frigorífico Pesce (`ITEMS_PESCE`, tiendapesce.com.ar, TiendaNube): búsqueda con
  JSON-LD como Carmín; TODO se vende por kilo ("x kilo" = 1 kg en `parseQty`) y lo
  AGOTADO se filtra por `availability` — pero si no queda nada en stock, la
  referencia se publica igual con "· SIN STOCK hoy" en la nota. Criterio CONFIRMADO
  (19/08/2026): el más barato POR KILO sin importar el tamaño del paquete (si
  conviene el combo de 4 kg, compra 4 kg; `comparaPor:"kg"`) · Salmón =
  rosado/porcionado (ni ahumado, ni pasta, ni blanco) · Langostinos sin preparados
  (wok, empanados, rabas) · Mejillones = SOLO pelados (mejor relación
  cáscara/mejillón, aunque el entero esté más barato).
- Otros lugares (`ITEMS_OTROS`): Carmín salió el 12/09/2026 (los hongos pasaron a
  "Champiñones en lata" de COTO); la búsqueda TiendaNube con `base` + `qs`
  (`paresDesdeTiendaNube`) sigue disponible en `preciosOtros()` para otro comercio.
  Laur y Asia Oriental (TiendaNube) con página de producto FIJA (`url`) → `productoDePagina()`
  lee el bloque de analytics (`"item_name":"...","price":N`); el `must` (y `reject`) verifica que
  la página siga siendo el producto correcto, si no queda el precio anterior; `enPagina` exige
  además algo en el HTML (la marca, cuando el nombre no la dice: la Squid se publica "SALSA DE
  PESCADO 300 ML."). Si todas las variantes del producto principal (`data-variants`) dicen
  `available: false`, el precio sale igual con "· SIN STOCK hoy" (`sinStockDePagina()`).
  `precioDePagina()` arma el precio; con `transferencia: true` (todo Laur, pedido 01/12/2026:
  el usuario paga por transferencia) aplica el % que la PROPIA página anuncia en el bloque de
  medios de pago de TiendaNube ("15% de descuento pagando con Transferencia o depósito
  bancario", `dtoTransferencia()`) y la nota muestra el de lista ("· -15% por transferencia
  (lista $36.846)"). Si la página deja de anunciarlo, vuelve al de lista. NO pasa por el
  sistema de descuentos por día: Laur es una sección de Otros lugares, no un comercio.

- **Mercado Central (mayorista, desde 07/09/2026)**: referencia EXTRA en Verdulería, junto
  al minorista más barato (DIA/COTO), que es donde el usuario puede ir a comprar. NUNCA
  reemplaza el precio del ítem ni entra en totales/descuentos: viaja en `precios.json`
  como `mc: { p, f, n? }` en cada ítem simple de Verdulería y en cada opción de los
  picks (`op[nombre].mc`, incluso si la opción no tiene precio minorista). Se toma SOLO
  el último día publicado (decisión del usuario, 07/09/2026), por rubro. Fuente:
  https://mercadocentral.gob.ar/informaci%C3%B3n/precios-mayoristas, que publica UN ZIP
  por mes y rubro (frutas / hortalizas) con nombres irregulares y con errores de tipeo
  ("FRUTRAS_AGOSTO-26_0", "HORTALIZA_SEPTIENBRE_26_0", "FRUTAS  ENERO-26"):
  `mesDeNombre()` los tolera (mes por patrón laxo, año 20AA o AA) y el rubro sale de
  FRUT*/HORT*. Adentro hay un Excel 2.x (BIFF2, binario viejo) por día hábil,
  `RFddmmaa.XLS` / `RHddmmaa.XLS`; puede venir otro ZIP anidado con un día repetido (se
  deduplica por rubro+fecha). Lectores propios sin deps en `scripts/mercado-central.mjs`:
  `leerZip()` (directorio central + `inflateRawSync`) y `leerBiff2()` (celdas
  LABEL/NUMBER/INTEGER; la Ñ viene como 0xA5 de CP437 y a veces 0xF1 de Latin-1).
  Columnas: ESP VAR PROC ENV KG CAL TAM GRADO · MA/MO/MI+fecha = máximo/moda/mínimo POR
  BULTO · MAPK/MOPK/MIPK = lo mismo POR KILO; la fila "Prom.Esp." es el promedio de la
  especie. `ultimoDiaMercadoCentral()` recorre los meses de más nuevo a más viejo hasta
  tener los dos rubros y devuelve `{ frutas: { fecha, especies }, hortalizas }`. En el
  robot, `MC_VERDU` mapea nombre de la app → especie del Mercado (mayúsculas sin tilde,
  truncadas a 10 letras, grafías alternativas en array) y `mcParaVerdu()` arma el `mc`:
  sin `var` = $/kg de Prom.Esp.; con `var` = promedio de las líneas de esa variedad.
  Mapeos decididos (07/09/2026, supuestos a validar con el usuario): Tomate = REDONDO
  (no cherry) · Morrón = PIMIENTO MORRON, solo grado rojo (`grado: /^R/`, 08/09/2026) · Zapallito = ZAPALLITO REDONDO · Zucchini =
  ZAPALLITO LARGO · Calabaza = ZAPALLO (todas las variedades) · Zapallo anco = ZAPALLO
  ANC… · Papaya = MAMON · Hakusay = ACUSAY · Cilantro = CILANDRO (así lo escribe el
  Mercado) · Verdeo = CEB.VERDEO · Pak choi = PACK CHOY · Repollitos de Bruselas = REP.BRUSEL · Achicoria, Escarola y Radicchio con su nombre (etiqueta fija
  `n`: desde v32 `n` vale también sin `var`). La etiqueta `n` ("Pimiento morron", "Mamon") solo va
  cuando la especie no se llama como el ítem. `aplicarMC()`: si el Mercado se leyó,
  manda lo de hoy y lo que no cotizó pierde el `mc` (fuera de temporada); si falló, se
  conservan los `mc` previos. El log lista ✔ por ítem y "·" para lo sin cotización (no
  es un fallo). El robot corre a las 6:00 AR y el Mercado sube la planilla del día
  cerca de las 13:00: la referencia es siempre la del día hábil anterior. Si
  `leerBiff2()` tira "Excel moderno", el Mercado cambió de formato y hay que reescribir
  el lector.

## Estado actual y pendientes

- **El Puente (ANDANDO desde 09/08/2026)**: el listado "consumo familiar" se lee de
  `GET /productos/get/{rubro_id}` (fragmentos HTML; los rubro_id se descubren en los
  botones `data-rubro-id` del home, con lista fija de respaldo). Claves del criterio:
  los quesos se publican "Valor por kg …" → es precio POR KG aunque el nombre traiga
  el peso de la horma (lo maneja `elegir()`); para compra al mostrador solo valen las
  líneas "fraccionado/fracc." (la horma entera tiene otro precio); Provoletta se vende
  en piezas de ~190 g (2 piezas ≈ 300 g). Si el sitio cambia y no se lee nada, se
  imprime diagnóstico; atajo: pedir al usuario la URL XHR de la pestaña Red (F12).
  Promos "Clientes Felices" (imágenes del carrusel del home, ilegibles para el robot):
  DECISIÓN del usuario (19/08/2026): NO cargarlas a mano en el robot. En cambio, los
  picks de queso publican el precio de CADA opción (`op` en precios.json, vía
  `opcionesElPuente()`, claves = nombres de las opciones en la app) y en la app, al
  comprar, TODO ítem pendiente de El Puente lleva un chip "dto" que cicla
  10/15/20/25 % (`DTOS_LOCAL`, nunca otros valores; `dtoLocal` en `PendingRow`,
  por opción en los picks) para cargar la promo de mostrador del momento y ver el
  precio efectivo (no se persiste, es para decidir ahí parado). El efectivo COMBINA
  además el dto del día del comercio si hoy rige (mostrador × día, con la aclaración
  "incluye -X% de hoy"; los precios de las opciones del pick también lo incluyen).
  Criterios confirmados por el usuario (09/08/2026): SOLO marca El Puente (sin D70 ni
  otras marcas del listado) · Fundente ~800 g por vez · Pizza solo mozzarella (400 g) ·
  Crema 2 potes del tamaño más barato POR LITRO (220 o 330 cc, campo `comparaPor`) ·
  Leche solo entera, 2 sachets de 1 L. Siguen asumidos: picada 300 g, rayar 300 g,
  provoleta 2× 190 g.
- **COTO (ANDANDO desde 09/08/2026)**: harinas Chacabuco + carnicería vía Constructor.io
  (ver Sistema de precios). Mapeo de harinas CONFIRMADO por el usuario: "Harina 000 de
  fuerza" (W300, >13 % prot.) = producto "Harina Para Masa Madre Chacabuco" · "Harina
  0000 de fuerza" (Napolitana) = "Harina Trigo 00 Chacabuco". Carnicería, criterio
  CONFIRMADO: el precio de cada corte es POR KILO; el ítem "Cortes vacunos
  recomendados" muestra el $/kg de cada corte y suma 1 kg por cada uso. "Pollo entero" = SOLO
  refrigerado (no congelado), el más barato por kg con precio publicado — se vende
  por unidad ("X Uni (4 Kg)", `comparaPor:"kg"`). "Achura" SIN precio en el
  total por decisión del usuario ("por ahora": es un pick de 8 opciones de valor muy dispar), pero
  desde el 05/12/2026 con recomendación por ofertas (ver "Carnicería: recomendación por comida").
  Sémola = SOLO Pureza o Bonalma (confirmado 04/09/2026), 500 g · Caballa en lata
  (26/09/2026) = MANDA la de Ciudad del Lago (`marca.manda`), hoy la más barata por kilo;
  si no está en el catálogo, la que le sigue en precio, y la nota muestra siempre cuál es
  esa segunda por si falta en la góndola. OJO: la lata de Ciudad del Lago se rotula "en
  Agua y Aceite", no "al natural", por eso el `must` acepta "natural" o "agua" y el
  `reject` saca "en aceite", escabeche, tomate y patés · Champiñones en lata
  (12/09/2026, reemplazan a los hongos de Carmín) = UNA lata, la más barata POR KILO
  (`comparaPor:"kg"`: hay de 184 g y de 400 g), solo de la sección Conservas (`seccion`,
  filtra por el `cat` del candidato), y la nota compara SIEMPRE con la mejor lata de
  enteros por kilo (`marca: /enteros/`), con un link a cada una · precio = moda
  entre sucursales (si pasa el código de su sucursal de La Plata, filtrar `price[]`
  por `store`).
- **Dietética (ANDANDO desde 09/08/2026)**: 44/45 ítems con referencia (Frutos del Are
  + respaldo New Garden). Solo Achiote queda sin precio: no existe en ninguna de las
  dos. Formas CONFIRMADAS por el usuario (09/08/2026): comino EN GRANO · canela EN
  RAMA · hinojo EN SEMILLAS · pimienta negra = 50 g EN GRANO (el ítem se llama
  "Pimienta negra 50 g + 50 g" pero la referencia es solo en grano) · laurel de a
  25 g · Vainilla = LA CHAUCHA (no esencia) · almendras partidas OK (las prefiere,
  son más baratas) — nueces y cajú siguen enteros. "Huevo" queda SIN precio del robot
  a propósito: al marcarlo comprado la app pregunta cuánto pagó (`askPrice`, desde
  11/08/2026) y guarda historial para comparar; el robot nunca escribe ese nombre,
  así que el precio pagado no se pisa. "Té a elección" excluido (askSpec
  variable). Piñones (ítem nuevo, migración v6) sale de New Garden. La Salsa de pescado
  estuvo en Dietética/Muy duraderos (v7) hasta el 09/12/2026: ahora es la Squid de Asia Oriental.
- **Otros lugares (ANDANDO desde 09/08/2026)**: Laur (páginas fijas elegidas por el usuario,
  -15% por transferencia aplicado): Aceite de oliva Laur 500 ml (Virgen Extra, la de vidrio) ·
  vinagres Lucaévivo de manzana, de vino blanco y de vino tinto (la botella suelta, no la caja
  x3; Laur no publica el tamaño) · Aceto balsámico Millán 2 L (el BIDÓN, pedido 01/12/2026) desde Laur (laurbuenosaires.com; hasta el 01/12/2026 era la botella de 250 ml de BonVino; el nombre cambió para que el salto de precio no saliera como suba).
  **Asia Oriental** (pedido 09/12/2026; supermercado del barrio chino de Belgrano,
  asiabaires.mitiendanube.com, sin dto por transferencia): "Salsa de pescado Squid 300 ml" (procesada:
  anchoa, sal y azúcar, sin glutamato; reemplaza a la He Shun Yuan de New Garden, que llevaba INS 621 y
  costaba el triple por litro) y "Salsa de soja Kikkoman 500 ml" (reemplaza a la Lee Kum Kee de Tienda
  Nova; Asia Oriental la rotula "500 GR."; el 09/12/2026 figuraba sin stock). Páginas de producto fijas:
  si cambian la URL, avisar.
- **Verdulería: categorías** (pedido 11/12/2026): "Algo de cada categoría" busca tener siempre algo de cada
  una para armar platos distintos y balanceados, rotando por temporada; las opciones de una categoría se
  reemplazan entre sí. Se arman por lugar en el plato y forma de cocinar (`VERDU_CATS` en `src/app.jsx` =
  `VERDU_PICKS` en el robot, mismos nombres): Fruta · Crudos de ensalada (desde v33 con las achicorias de hoja
  amarga: Achicoria, Escarola, Radicchio, primas de la radicheta) · Verduras de sartén (wok, salteado,
  plancha, vapor; desde v32 con Pak choi y Repollitos de Bruselas) · Hojas de cocción · Verduras de horno
  (Calabaza, Nabo, Remolacha) · Almidones (Batata, Choclo, Mandioca, Zapallo anco: el cuarto de hidratos del
  plato, alterna con la papa; el anco tiene ~12 g de hidratos cada 100 g, la calabaza ~6,5 g y por eso va a
  horno) · Hierbas de terminación · Aromáticos (Apio, Puerro, Verdeo; sin "de cocción" porque el apio y lo verde
  del verdeo también se comen crudos). Con el calendario de `SEASON`, cada categoría tiene algo de estación los
  12 meses; Hojas de cocción de noviembre a marzo solo tiene acelga.
  Cada verdura va en UNA categoría, la del papel donde menos se reemplaza: muchas de sartén se comen crudas
  (repollo, hinojo, zucchini) y el nabo también, pero quedan en su categoría de cocción; Crudos es para lo que
  pierde la gracia con el calor. Decisiones del usuario (11/12/2026): NO agregar pepino (no le gusta), ni
  hongos frescos (los consume en lata, de COTO), ni arvejas/habas frescas (le alcanza con las secas de
  Dietética); "Calabaza" se deja como está aunque el
  robot la lea como "Zapallo x kg" de DIA y el promedio de todos los zapallos del Mercado Central.
  Pak choi: COTO lo vende por unidad ("Acelga Hidroponica Pack Choi"); Repollitos de Bruselas: ni DIA ni COTO
  los venden frescos, solo llevan la referencia del Mercado Central (REP.BRUSEL, otoño–invierno). Achicoria:
  COTO vende la orgánica de CIDEL por kilo; Escarola y Radicchio, ni DIA ni COTO (solo Mercado Central; la
  bolsa "Rúcula y Radicchio" de COTO la saca RECHAZO_VERDU por "ensalada"). Las temporadas de las cinco en
  `SEASON` son estimación de Claude.
- **Verdulería (referencia DIA/COTO desde 09/2026)**: el usuario compra en la verdulería
  de barrio; la referencia es el más barato entre DIA y COTO para cada verdura/fruta
  (`preciosVerdu()`: 10 ítems fijos + las 57 opciones de los picks, `VERDU_SIMPLES` /
  `VERDU_PICKS` = nombres exactos de la app). Criterio: $/kg del fresco más barato (por
  unidad solo si nadie lo vende por kg). **Sección obligatoria** (pedido 08/09/2026, tras
  ver "Fetuccini Morrón" como referencia de Morrón): el candidato tiene que venir de la
  sección "Frutas y Verduras" del súper — cada candidato lleva `cat` (DIA: `categories`
  unidas, "/Frescos/Frutas y Verduras/Verduras/"; COTO: `catCoto()` une `groups[]` con su
  `path_list`, "Categorias / Frescos / Frutas y Verduras / Hortalizas") y `esDeVerduleria()`
  exige `CAT_VERDU` (/frutas y verduras/); sin `cat`, afuera. `RECHAZO_VERDU` sigue como
  segunda red (conservas, congelados, jugos, especias, elaborados, limpieza, "mixto").
  **Ajo se mide POR UNIDAD** (cabeza, como se compra en el minorista; pedido 08/09/2026):
  `VERDU_POR_UNIDAD` ignora los candidatos por kilo (la bandeja "Dientes de Ajo 120 g");
  `parseQty` entiende "2u"/"3 un" sin la x. En lo vendido por unidad, `p` es el PRODUCTO
  entero (la malla de 3 ajos: $1.249, lo que se paga y entra al total) y la nota muestra
  el $/unidad ("· $416/un"); entre comercios `mejorVerdura()` compara `v` ($/kg o $/un),
  nunca el paquete. **Morrón = SOLO rojo** (08/09/2026, nunca
  compra verde): `regexVerdu` exige "rojo" ("Morrón Rojo" en DIA, "Pimiento Rojo" en COTO) y
  en el Mercado Central `MC_VERDU` filtra por `grado` /^R/ (el color viaja ahí: "R/I" rojo,
  "V/I" verde; etiqueta fija `n`); sanidad: paquetes ≥ 80 g, $500–30.000 el kg, y
  un COTO por debajo del 40 % de DIA se descarta (COTO tiene SKUs con precio placeholder,
  ej. "Cebolla Roja Bolsa $299"). Cada entrada lleva `s` (comercio de origen) y `u`
  (kg/un); las opciones de los picks van como `{ p, s, u }`. En la app `priceSrc` hace
  que el ítem use los DESCUENTOS POR DÍA DE SU COMERCIO DE ORIGEN (líneas "mar $…",
  total con dtos de hoy, opción por opción en los picks) aunque viva en Verdulería.
  Desde 07/09/2026 cada ítem/opción lleva además la referencia MAYORISTA del Mercado
  Central (`mc`, ver Sistema de precios): la app la muestra como "Mercado Central
  (mayorista): $…/kg · dd/mm" en Listas y Comprar, y "Central $…/kg" bajo el precio de
  cada opción de los picks. Sin referencia REAL (`referenciaVerdu()`: DIA y COTO
  respondieron y ninguno la vende fresca; hoy Cúrcuma, cuyo "Cúrcuma X Kg" a $1.799 era
  un SKU fantasma): el robot escribe `p: 0` y `applyPrices` BORRA el precio que el
  celular tuviera (sin flecha; el `mc` se conserva). Si una búsqueda falló, null y se
  conserva el anterior como siempre.
- **DIA, casos confirmados (09-12/08/2026)**: "Harina de maíz 1 kg" ES la Morixe para
  arepas (el nombre del producto no dice "maíz"; el must exige "arepas") · "Arvejas en
  lata" acepta cualquiera menos congeladas — en DIA las latas se llaman "Arvejas Secas
  Remojadas", por eso el reject viejo (/secas/) las mataba todas · "Atún" es SOLO
  entero al natural (en DIA los enteros se llaman "Lomitos"/"Lomos"; ni desmenuzado
  ni en aceite), al mejor precio POR LATA (`comparaPor:"un"`, los packs x3 cuentan) ·
  "Grasa bovina 1 kg" también viene rotulada "Grasa Vacuna" (q amplia "grasa", el
  must filtra) · "Agua mineral bidón": botellas y bidones compiten por litro cubierto ·
  "Sal fina 500 g" (08/09/2026): "Sal ENTREfina" pasaba el must `/fina/` y ganaba por
  barata; ahora `must` exige `\bsal\b` y `\bfina\b` (palabras enteras) y `reject`
  suma entrefina y salero. Entrefina y gruesa son ítems aparte, no equivalentes. · **Lavandinas** (20/11/2026, pedido del usuario: "una para limpieza y otra para
  cocina"): "Lavandina para limpieza" = el criterio de siempre (cualquiera, la más barata por
  litro, triple acción incluida) · "Lavandina para cocina" = la que sirve para desinfectar verduras y agua, SIN
  aditivos. LISTA CERRADA confirmada por el usuario (09/12/2026): DIA Tradicional, Ayudín Original
  y Odex Común (el `must` exige marca + palabra, en cualquier orden). La Héroe "Clásica" está
  ADITIVADA aunque el nombre no lo diga: hasta esa fecha ganaba por barata con el must viejo
  (tradicional/clásica/común/original). El `reject` sigue sacando triple acción, gel (la Vim
  "Original" es en gel), antisplash, perfumadas y concentradas. Criterio (09/12/2026, como el
  suavizante): UNA botella, la más barata POR LITRO del tamaño que sea, pero de 2 L COMO MÁXIMO
  (`unit:"un", qty:1, comparaPor:"l", hasta: 2`; los bidones de 4 L no cuentan aunque rindan más).
  `hasta` es un campo general de `elegir()` (tope de tamaño en la unidad de `comparaPor`). Hoy gana
  la Odex Común 2 L en oferta ($1.000/L); sin la oferta, la DIA Tradicional 2 L ($1.145/L). DIA
  no vende ninguna rotulada "para cocina".
- **Suavizante** (08/09/2026): igual que el aceite, UNA botella de la más barata POR LITRO
  del tamaño que sea (`unit:"un", qty:1, comparaPor:"l"`); antes `unit:"l", qty:1` hacía
  comprar 2× 900 ml para "cubrir" el litro. `q` son dos búsquedas: con "para ropa" DIA no
  devuelve el doypack de 3 L, que es el más barato por litro.
- **Papel higiénico y Rollo de cocina** (11/12/2026, pedido del usuario): UN paquete, el más barato POR
  METRO (`unit:"un", qty:1, comparaPor:"m"`; 4 × 30 m = 120 m); la nota termina en los metros del paquete y
  el $/m con un decimal ("· 120 m · $11/m"). No distingue simple de doble hoja; lo que no dice los metros
  no compite. En los rollos de cocina DIA publica PAÑOS y no metros: `metrosRollo()` (campo `medir` del
  ítem, que reemplaza a `parseQty` en `elegir()`) hace rollos × paños × largo del paño, con los largos
  leídos de los envases en `FICHAS_ROLLO` (si no hay ficha, 20 cm). OJO: el "Golf 3 Ud. 40 Mt." son 40 PAÑOS por
  rollo (el nombre de DIA está mal): con el "40 m" ganaba siempre.
- **Bolsa de basura baño** (11/12/2026): DIA dejó de devolver resultados para "bolsas de residuos"; `q` son
  tres búsquedas ("bolsa residuo" trae las de marca DIA). Se descartan consorcio y las de 60 cm de ancho o más.
- **La que sigue en precio** (pedido 11/12/2026, solo DIA y COTO): para chusmear la segunda opción o
  tener a mano otra cuando la más barata no está. Robot: `segundaOpcion(item, candidatos, elegido)`
  corre `elegir()` sin la marca preferida sobre los candidatos que son OTRO producto (ni la misma
  página, que es la misma con la promo "llevando N", ni el mismo nombre sin cantidades,
  `claveProducto()`: el mismo en otro tamaño) y viaja como `alt: { p, n, url?, online?, suc?, dif }`
  (`dif` = % contra la ganadora por la unidad del criterio: $/kg, $/L, $/m o $ del paquete; sale de
  `elegir(…, { valor: true })`, que agrega `vc`). El stock por sucursal/tienda se consulta también
  para la segunda (COTO: del candidato; DIA: su SKU va en la misma simulación de carrito). Los ítems
  con `marca.manda` (Caballa) no la llevan: su nota ya dice "si no hay: …". App: `useAlt()` +
  `NotaPrecio` en `PendingRow` (Comprar) y `DisplayRow` (Listas): con `priceAlt`, la nota del precio
  es un botón con ●○ (elegido por el usuario entre tres propuestas; no le gustaron ni deslizar ni una
  píldora "la que sigue ▾"); tocarla alterna a "la que sigue (+50%): …" con su precio (en gris), su
  link y su stock, y otra vez vuelve. Es solo vista (`conAlt()`, no se guarda): el total y los dtos de
  la tarjeta siguen con la más barata, y tocarla no cambia el estado de la fila. Sin picks ni "Vaca".
- **Marcas preferidas** (campo `marca: { re, nombre }` en la config del ítem): el
  criterio sigue siendo el más barato, pero si la marca preferida no gana, la nota
  muestra su precio y diferencia para que el usuario decida. Hoy: Agua = Glaciar ·
  Yerba = Playadito · Champiñones en lata = enteros. Con `comparaPor`, la preferida se
  elige y se compara por esa unidad ("· enteros $2.999 ($7.498/kg, +32%)") y, si las dos
  tienen página, viajan como `urls` (chips "ver en COTO ↗" y "enteros ↗"). Con
  `manda: true` (Caballa = Ciudad del Lago) la preferida GANA si está en el catálogo y la
  nota muestra la que le sigue en precio ("· si no hay: … $4.512 ($15.040/kg, +33%)",
  chip "la que sigue ↗"); si no está, vale el criterio normal y no hay nota. `q` puede ser una búsqueda o un array (para que la marca
  aparezca entre los candidatos).
- **Farmacity (ANDANDO desde 09/08/2026)**: 16/16 ítems (incluye Alcohol en gel,
  migración v8, mejor precio por litro). Preferencias CONFIRMADAS del
  usuario: Desodorante = Old Spice EN BARRA solamente (rechazo aerosol/spray/ml) ·
  Máquina de afeitar = 3 filos, mejor precio POR UNIDAD (hoy gana un pack "Enjoy Mujer
  x 5"; el usuario no pidió filtrar por género — validar si molesta) · Cepillo de dientes
  = mejor precio POR UNIDAD, packs cuentan, y la marca propia "Cepillo Dental Farmacity"
  vale (08/09/2026: el must exigía "de dientes" y la dejaba afuera; `q` son dos
  búsquedas); sin infantiles, interdentales, portátiles, ortodoncia, kits ni eléctricos · Preservativos =
  Prime Mega (en Farmacity: "Preservativo de Látex Mega") · Alcohol = 96° (decidido
  09/08/2026: tiene alcohol en gel para manos, el líquido es para limpieza; el 70 %
  ya diluido queda excluido por must /96/) · Pasta dental = mejor precio por kg
  (09/09/2026: la Oral B 4 en 1 de 180 g a $3.351 estaba en la página 2 del buscador, ver
  paginación) · Protector solar corporal = UN envase, el más barato POR LITRO
  (`comparaPor:"l"`, 09/09/2026: por precio suelto ganaba un tubo de 50 ml; sin kids/
  pediátrico). OJO `parseQty`: "Fps 50 x 50 ml" no es un pack de 50 (lookbehind fps/spf).
  Supuestos a validar: Crema humectante = facial (Pond's) · Gel de limpieza = facial (con
  la paginación aparecen limpiadores del hogar — inodoro, sarro, Pato…: rechazados). No quedan comercios pendientes.
- **Fase 2 posible**: botón "Actualizar precios" en la app vía Cloudflare Worker (proxy CORS).
- **Versión artefacto de Claude.ai**: existe una variante del fuente que usa
  `window.storage` (API de artefactos) en vez de `localStorage`. Ya no es la fuente de
  verdad; si hiciera falta regenerarla, son solo los dos bloques de carga/guardado en `App()`.

## El usuario

Responde bien a: cambios con migración incluida (nunca perderle datos), notas visibles
que expliquen cada precio ("→ 2× Molinos Ala 500 g · oferta -35%"), honestidad sobre lo
que no se pudo hacer y por qué, y tests que demuestren el criterio. Revisa los logs del
robot y reporta los ✘. Prefiere repo privado (deploy vía Netlify conectado).
