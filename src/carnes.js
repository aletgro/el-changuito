/* Carnicería: qué corte conviene para cada comida, con el precio del día.
   Módulo sin React (lo importa src/app.jsx y lo prueba scripts/test-carnes.mjs).

   Criterios (pedido del usuario, 05/12/2026):
   - Cada comida tiene su tabla de cortes: [corte, sabor, segundo criterio, descarte, cómo queda].
     Sabor y segundo criterio van de 1 a 10 y son CRITERIO CULINARIO, no mediciones; el descarte es
     la fracción que se compra y no se come (hueso, nervio, grasa que se saca).
   - nota = 60 % sabor + 40 % segundo criterio.
   - $ por porción = precio por kilo × gramos de la porción ÷ (1 − descarte).
   - calidad/precio = nota por cada $1.000 de porción. «La mejor compra» es la de mejor
     calidad/precio entre los cortes con nota NOTA_MIN o más.
   - El ranking usa lo que se paga HOY (`p`); si el corte está rebajado, `pn` es su precio normal
     y la app lo aclara. Sin rebajas, la recomendación es la de precio normal.
   - «Para subir»: el corte de más nota que cuesta hasta SUBIR_HASTA más por porción que la mejor
     compra, si le saca SUBIR_GANA puntos o más.
   - Temporada (misma regla que el resto de la app: frío = abril a septiembre): las comidas de la
     estación van primero, después las de todo el año, y las de la otra estación quedan plegadas.
     Frío = olla y horno (largas y calóricas); calor = plancha (rápidas). Vitel toné y carne cruda
     son «poco frecuentes»: van SIEMPRE al final, solo de consulta (la cruda, última: el usuario
     no la come porque la carne de mostrador no tiene controles suficientes).
   - Rebajas: se avisa cuando un corte rebajado REBAJA_AVISO o más queda entre las 3 mejores
     compras de alguna comida. Freezer: la carne aguanta FREEZER_MESES meses congelada, así que si
     la comida es de la OTRA estación el aviso es «para el freezer».
   - Solo carne vacuna (sin cerdo ni pollo) y precios generales de COTO (sin sucursal).
   - Puchero y caldo son cosas distintas (06/12/2026): el puchero es una comida (se come la carne
     y el caldo es su segundo criterio); el caldo o fondo solo va aparte, en CALDO, medido por
     LITRO y con huesos en la tabla. Es solo de consulta.

   Las tablas salen de la comparativa en PDF (guia-cocina/comparativa-carnes.mjs --json). */

export const NOTA_MIN = 7;
export const SUBIR_HASTA = 0.35;
export const SUBIR_GANA = 1;
export const REBAJA_AVISO = 0.1;
export const FREEZER_MESES = 6;

export const esInvernal = (m) => m >= 4 && m <= 9;

/* Estación de cada comida y orden de prioridad dentro de la estación */
export const ORDEN_COMIDAS = {
  frio: ["braseado", "estofado", "guiso", "puchero", "pastel", "desmechada", "criolla", "horno"],
  calor: ["bife", "salteado"],
  todo: ["milanesa", "hamburguesas", "empanadas", "parrilla"],
  // Poco frecuentes (pedido 05/12/2026): solo de consulta, SIEMPRE al final y en este orden.
  // No entran en los avisos de rebajas ni en la estimación de la lista.
  raro: ["viteltone", "crudo"],
};

/* Advertencias que se muestran con la comida */
export const AVISOS = {
  crudo: "Solo de consulta: la carne de mostrador no tiene controles bromatológicos suficientes para comerse cruda.",
};

/* Cortes que el usuario NO quiere para una comida aunque rindan en la cuenta: quedan en el ranking
   (grisados, con el motivo) pero nunca salen como mejor compra, «para subir» ni rebaja.
   Falda en hamburguesas (05/12/2026): la consigue con hueso y deshuesarla en crudo para picarla
   es muy engorroso. En empanadas, pastel de papa o desmechada no molesta: se cocina con el hueso
   y se separa después. */
export const EVITAR = {
  hamburguesas: { "Falda": "Viene con hueso: deshuesarla en crudo para picarla es muy engorroso" },
};

/* Comidas que se arman con MÁS de un corte (pedido 05/12/2026). Asado a la parrilla: al usuario le
   gusta combinar un corte con hueso (tira de asado, o falda como reemplazo) con uno «estilo vacío»,
   que se hace con tiempo y la grasa se mezcla con la carne. La recomendación elige la mejor compra
   de cada parte y muestra las alternativas. Reemplaza al ítem «Asado» de la lista. */
export const COMBOS = {
  parrilla: [
    { t: "Con hueso", cortes: ["Asado de tira", "Falda"] },
    { t: "Estilo vacío", cortes: ["Vacío", "Tapa de asado", "Matambre", "Tapa de cuadril (picaña)"] },
  ],
};

/* Achuras (pedido 05/12/2026: «las mismas recomendaciones según las ofertas para las achuras»).
   No se reemplazan entre sí como los cortes de una comida (cada una es un plato), pero se ordenan
   con la misma cuenta para ver cuál rinde más hoy y cuál está rebajada. Porción: 100 g limpios, a
   la parrilla (la lengua va hervida; el mondongo, en guiso; el hígado, a la plancha). Los nombres son
   las opciones del ítem «Achura» de la lista y los de ACHURAS_CARNE del robot. Como todo acá, sabor,
   textura y descarte son estimaciones. Hígado y Mondongo entraron el 06/12/2026: con ellos están
   todas las menudencias vacunas que COTO vende por kilo (no tiene corazón, tripa gorda ni sesos). */
export const ACHURAS = { id: "achuras", t: "Achuras", g: 100, seg: "Textura", est: "achura", filas: [
  ["Molleja", 10, 9.5, 0.25, "La reina: crocante afuera y cremosa adentro; hay que limpiarla"],
  ["Chorizo", 8.5, 8.5, 0, "El clásico: a fuego medio y sin pincharlo de más"],
  ["Morcilla", 8, 8, 0.03, "Ya viene cocida: es solo calentarla sin que reviente"],
  ["Chinchulín", 8.5, 7.5, 0.1, "Bien crocante es un lujo; a medio hacer queda gomoso"],
  ["Lengua", 8, 8.5, 0.25, "Hervida y a la vinagreta: tierna; se pela después de cocinarla"],
  ["Riñón", 7, 7.5, 0.2, "Sabor fuerte, para el que le gusta; conviene remojarlo antes"],
  ["Hígado", 7, 7, 0.1, "Vuelta y vuelta, a la plancha o encebollado: pasado de punto queda seco y harinoso"],
  ["Mondongo", 7, 7.5, 0.1, "No va a la parrilla: hervido largo y después a la cazuela (a la española, busecca)"],
] };

/* Caldo y fondo (06/12/2026; el usuario marcó que «Puchero y caldo» mezclaba dos cosas). En el
   puchero se come la carne y el caldo viene de regalo; acá lo que importa es el LÍQUIDO, así que:
   - entran hueso, espinazo y chiquizuela (el robot los lee de Bovinos junto con los cortes);
   - la «porción» es UN LITRO de caldo terminado: g = 500 (medio kilo por litro, la medida de un
     caldo casero; un fondo concentrado lleva el doble) y sin descarte: todo va a la olla;
   - sabor = el que le deja al caldo · segundo criterio = cuerpo (gelatina) · la carne NO se
     cuenta como comida (si se va a comer, es un puchero y vale esa tabla).
   Misma cuenta que las comidas (nota 60/40, nota por peso gastado), pero NO es una comida de
   COMIDAS: solo de consulta, sin avisos de rebaja ni lugar en «Qué voy a comprar». Los
   ingredientes se combinan más que reemplazarse (uno que dé sabor + chiquizuela para el cuerpo).
   Puntajes estimados, como todo acá. */
export const CALDO = { id: "caldo", t: "Caldo y fondo", g: 500, seg: "Cuerpo", est: "caldo", filas: [
  ["Espinazo", 8.5, 7, 0, "Hueso con restos de carne: el que más sabor da por lo que cuesta"],
  ["Hueso", 7, 7.5, 0, "La base del fondo; tostado antes al horno da el fondo oscuro"],
  ["Chiquizuela", 5.5, 10, 0, "Cartílago de la rodilla: gelatina pura y poco sabor; para sumarle cuerpo a otro"],
  ["Falda", 9, 7, 0, "Mucho sabor y mucha grasa: hay que desgrasarlo en frío"],
  ["Osobuco", 9.5, 9.5, 0, "Carne, hueso y caracú: el caldo más completo con un solo corte"],
  ["Azotillo", 8.5, 7.5, 0, "Sabor a carne, sin hueso: caldo limpio y con algo de cuerpo"],
  ["Asado de tira", 9.5, 7, 0, "Sabor profundo y graso; caro para hervirlo"],
  ["Tortuguita", 8, 9, 0, "Mucha gelatina; cara para usarla solo de caldo"],
  ["Carnaza", 7.5, 5.5, 0, "Caldo de carne liviano, sin cuerpo"],
  ["Roast beef", 8, 5, 0, "Sabor limpio a carne y nada de gelatina: caldo flaco"],
] };

/* En la selección de qué comprar, «lo recomendado para la estación» (no es una comida) */
export const RECO = "reco";

/* Comidas: g = gramos de carne limpia por porción · seg = nombre del segundo criterio · est = estación.
   filas = [corte, sabor, segundo criterio, descarte, cómo queda] */
export const COMIDAS = [
  { id: "milanesa", t: "Milanesas", g: 150, seg: "Terneza", est: "todo", filas: [
    ["Entraña", 10, 6, 0.2, "La más intensa. Hay que pelarla; fibrosa pero fina"],
    ["Ojo de bife", 9.5, 9, 0.08, "Veteada, jugosa y tierna: la mejor completa"],
    ["Bife ancho con hueso", 9, 8, 0.22, "La «costeleta a la milanesa» clásica, con su grasa"],
    ["Bife de chorizo", 8.5, 8.5, 0.1, "Sabrosa y tierna; sacale el cordón de grasa"],
    ["Tapa de cuadril (picaña)", 8.5, 8, 0.15, "Muy buena, pero hay que quitarle la capa de grasa"],
    ["Marucha", 8.5, 5, 0.12, "Mucho sabor, masticable; milanesas chicas"],
    ["Vacío", 8.5, 4, 0.15, "Rica pero dura en fritura corta"],
    ["Cuadril", 8, 8, 0.1, "La mejor de las tradicionales"],
    ["Arañita", 8, 8.5, 0.08, "Tierna y sabrosa; salen mini-milanesas"],
    ["Roast beef", 8, 4, 0.13, "Sabrosa, gomosa por el nervio"],
    ["Tapa de asado", 8, 3, 0.2, "Sabrosa y grasa, muy dura sin tiernizar"],
    ["Colita de cuadril", 7.5, 8.5, 0.1, "Tierna y pareja; pieza chica"],
    ["Tapa de nalga", 7.5, 6, 0.12, "Buen sabor, firme: cortarla fina y golpearla"],
    ["Paleta", 7.5, 5.5, 0.1, "Sabrosa, con algo de nervio"],
    ["Matambre", 7.5, 2.5, 0.15, "Solo si lo hervís antes; si no, es una suela"],
    ["Tortuguita", 7, 3, 0.15, "Dura y nerviosa: es para la olla"],
    ["Nalga", 6.5, 8, 0.05, "La clásica: pareja, tierna, sabor medio"],
    ["Palomita", 6.5, 7, 0.05, "La tierna del cuarto delantero; magra"],
    ["Carnaza", 6, 5, 0.1, "Lotería: depende de qué parte sea"],
    ["Bola de lomo", 5.5, 7.5, 0.08, "Tierna, sabor suave"],
    ["Cuadrada", 5.5, 6, 0.05, "Seca y de fibra gruesa"],
    ["Peceto", 4.5, 8.5, 0.03, "Rodajas lindas y tiernas, poco gusto"],
    ["Lomo", 4.5, 10, 0.08, "Se deshace, pero casi no tiene sabor"],
  ] },
  { id: "bife", t: "Bifes", g: 250, seg: "Terneza", est: "calor", filas: [
    ["Bife ancho con hueso", 10, 8, 0.22, "Lleva la tapa, lo más sabroso de la vaca, y el hueso"],
    ["Tomahawk", 10, 8, 0.35, "El mismo bife ancho con el hueso largo: pagás el hueso"],
    ["Entraña", 10, 7, 0.2, "Sabor intensísimo; jugosa y cortada contra la fibra"],
    ["Ojo de bife", 9.5, 9.5, 0.08, "El más completo: veteado, tierno y parejo"],
    ["Bife de chorizo", 9, 8.5, 0.08, "El clásico: firme, sabroso, con su cordón de grasa"],
    ["Bife angosto con hueso", 9, 8.5, 0.2, "El bife de chorizo con hueso (la costeleta)"],
    ["Tapa de cuadril (picaña)", 9, 8, 0.1, "Muy sabrosa si dorás bien la capa de grasa"],
    ["Bife con lomo (T-bone)", 8.5, 9, 0.25, "Mitad bife de chorizo, mitad lomo"],
    ["Arañita", 8.5, 8.5, 0.08, "Chica, tierna y jugosa: se hace entera"],
    ["Marucha", 8.5, 6, 0.12, "Mucho sabor; jugosa y en tiras contra la fibra"],
    ["Vacío", 8.5, 5, 0.15, "Rico pero fibroso como bife; rinde más entero"],
    ["Roast beef", 8, 4.5, 0.13, "Sabroso y duro por el nervio"],
    ["Cuadril", 7.5, 8, 0.1, "Tierno, sabor limpio, magro"],
    ["Colita de cuadril", 7.5, 8, 0.1, "Parecida al cuadril; luce más entera al horno"],
    ["Paleta", 7, 5, 0.1, "Sabrosa, con nervio"],
    ["Tapa de nalga", 7, 5, 0.12, "Firme; en bife grueso se nota más que en milanesa"],
    ["Nalga", 6, 6.5, 0.05, "Churrasco magro: se seca fácil"],
    ["Palomita", 6, 6.5, 0.05, "Magra y bastante tierna, poco gusto"],
    ["Bola de lomo", 5.5, 6.5, 0.08, "Churrasco suave, algo seco"],
    ["Cuadrada", 5.5, 5, 0.05, "Seca y dura"],
    ["Lomo", 5, 10, 0.08, "Se corta con cuchara, pero casi no tiene sabor"],
    ["Peceto", 4, 6, 0.03, "Seco y sin gusto como bife"],
  ] },
  { id: "salteado", t: "Salteados", g: 150, seg: "Terneza", est: "calor", filas: [
    ["Entraña", 10, 7.5, 0.2, "La más sabrosa; en tiras finas queda muy bien"],
    ["Ojo de bife", 9.5, 9.5, 0.1, "Perfecto, pero la salsa tapa lo que pagás"],
    ["Bife de chorizo", 9, 9, 0.1, "Tierno y sabroso sin ningún truco"],
    ["Tapa de cuadril (picaña)", 9, 8.5, 0.15, "Muy buena sin la capa de grasa"],
    ["Arañita", 8.5, 8, 0.08, "Rica y tierna; difícil de cortar contra la fibra"],
    ["Marucha", 8.5, 7, 0.12, "Mucho sabor; en tiras finas la fibra casi no se nota"],
    ["Vacío", 8.5, 7, 0.15, "El corte clásico de wok; fibra larga, fácil de cortar"],
    ["Roast beef", 8, 5.5, 0.13, "Sabroso; hay que sacarle el nervio"],
    ["Cuadril", 7.5, 8.5, 0.1, "Tierno y fácil de cortar, sabor limpio"],
    ["Colita de cuadril", 7.5, 8.5, 0.1, "Igual que el cuadril, más cara"],
    ["Tapa de nalga", 7, 6.5, 0.12, "Firme, buen gusto"],
    ["Paleta", 7, 6, 0.1, "Sabrosa, con algo de nervio"],
    ["Nalga", 6, 7.5, 0.05, "Magra: se seca si se pasa"],
    ["Palomita", 6, 7.5, 0.05, "Magra y tierna, poco gusto"],
    ["Carnaza", 6, 5.5, 0.1, "Depende de qué parte sea"],
    ["Bola de lomo", 5.5, 7.5, 0.08, "Suave, algo seca"],
    ["Cuadrada", 5.5, 6, 0.05, "Seca y de fibra gruesa"],
    ["Lomo", 5, 10, 0.08, "El del lomo saltado: tierno; el sabor lo pone la salsa"],
    ["Peceto", 4, 7, 0.03, "Seco y sin gusto"],
  ] },
  { id: "empanadas", t: "Empanadas", g: 500, seg: "Jugosidad", est: "todo", filas: [
    ["Asado de tira", 9.5, 9, 0.3, "Braseado, o el asado que sobró, picado a cuchillo"],
    ["Osobuco", 9, 9.5, 0.3, "Braseado y desmechado: relleno meloso, con su gelatina"],
    ["Falda", 9, 9, 0.45, "Braseada, desgrasada y a cuchillo: jugosa y barata"],
    ["Matambre", 9, 8, 0.15, "El de la tucumana: hervido antes y cortado a cuchillo"],
    ["Entraña", 10, 8, 0.2, "A cuchillo: riquísima, pero es tirar plata"],
    ["Tapa de asado", 8.5, 8.5, 0.15, "A cuchillo, cocción larga: su grasa hace el jugo"],
    ["Tapa de cuadril (picaña)", 8.5, 8.5, 0.05, "A cuchillo con su grasa: de lujo"],
    ["Roast beef", 8.5, 8, 0.1, "A cuchillo, relleno cocido 40 min: sabroso, sin hueso"],
    ["Marucha", 8.5, 8, 0.1, "A cuchillo: veteada, no se seca"],
    ["Vacío", 8.5, 8, 0.12, "A cuchillo: muy rico, caro para un relleno"],
    ["Tortuguita", 8, 8.5, 0.12, "Braseada y a cuchillo: mucho colágeno, queda melosa"],
    ["Azotillo", 8, 8, 0.12, "Braseado y a cuchillo: sabroso y barato"],
    ["Paleta", 7.5, 7, 0.08, "A cuchillo: correcta"],
    ["Cuadril", 7.5, 7, 0.1, "A cuchillo, apenas cocida: tierna, algo magra"],
    ["Carnaza", 7, 6.5, 0.1, "Depende de qué parte sea; mejor picada"],
    ["Tapa de nalga", 7, 6, 0.1, "A cuchillo: firme, pide grasa extra"],
    ["Picada especial", 6.5, 7, 0, "Ya picada: práctica, pero no elegís el corte"],
    ["Nalga", 6.5, 6, 0.05, "La salteña clásica a cuchillo: magra, necesita grasa"],
    ["Palomita", 6, 6, 0.05, "Magra: relleno seco sin grasa extra"],
    ["Bola de lomo", 6, 6, 0.08, "Magra y suave"],
    ["Cuadrada", 6, 5.5, 0.05, "Seca: de las clásicas, la peor"],
    ["Picada desgrasada", 6, 5, 0, "Sin grasa el relleno queda seco"],
    ["Lomo", 5, 6, 0.08, "Tierno y sin gusto: no tiene sentido"],
  ] },
  { id: "hamburguesas", t: "Hamburguesas", g: 150, seg: "Jugosidad", est: "todo", filas: [
    ["Asado de tira", 10, 9.5, 0.3, "El sabor más profundo; hay que deshuesarlo"],
    ["Entraña", 10, 8.5, 0.15, "Sabor enorme; cara para picar"],
    ["Bife ancho con hueso", 9.5, 9, 0.22, "Deshuesado: la mezcla de hamburguesería cara"],
    ["Ojo de bife", 9.5, 9, 0.03, "Excelente y caro; picado se nota menos"],
    ["Roast beef", 9, 9, 0.05, "El corte de hamburguesa: grasa justa y mucho sabor"],
    ["Tapa de asado", 9, 9, 0.08, "Muy sabrosa y grasa: sola chorrea, ideal para mezclar"],
    ["Falda", 9, 9, 0.4, "Deshuesada: sabrosa y grasa, la más barata en góndola"],
    ["Tapa de cuadril (picaña)", 9, 9, 0.03, "Con toda la capa de grasa: riquísima"],
    ["Bife de chorizo", 9, 8.5, 0.03, "Muy buena, con su grasa"],
    ["Vacío", 9, 8.5, 0.08, "Muy buena; cara"],
    ["Marucha", 8.5, 8.5, 0.06, "Veteada: sola ya da un medallón jugoso"],
    ["Azotillo", 8, 7.5, 0.1, "Sabroso; picalo fino por el tejido"],
    ["Paleta", 7.5, 7, 0.06, "Correcta; mejora con un 20 % de tapa de asado"],
    ["Carnaza", 7, 6.5, 0.08, "Depende de la parte; mejor mezclada"],
    ["Picada especial", 6.5, 7, 0, "Ya picada y fina: práctica, textura apelmazada"],
    ["Cuadril", 7.5, 6, 0.08, "Magro: necesita grasa agregada"],
    ["Tapa de nalga", 7, 5, 0.08, "Magra y firme"],
    ["Nalga", 6, 4.5, 0.05, "Demasiado magra: hamburguesa seca"],
    ["Picada desgrasada", 6, 4.5, 0, "Sin grasa no hay hamburguesa"],
    ["Bola de lomo", 5.5, 4.5, 0.05, "Seca"],
    ["Cuadrada", 5.5, 4, 0.05, "Seca y dura"],
    ["Lomo", 5, 4, 0.05, "Tierno, seco y sin gusto"],
  ] },
  { id: "pastel", t: "Pastel de papa", g: 150, seg: "Jugosidad", est: "frio", filas: [
    ["Osobuco", 9.5, 9.5, 0.3, "Braseado y desmechado: el pastel de lujo, relleno meloso"],
    ["Asado de tira", 9.5, 9, 0.3, "Braseado y desmechado, o el asado que sobró"],
    ["Falda", 9, 9, 0.45, "Braseada y desmechada: jugosa y barata"],
    ["Tapa de asado", 8.5, 9, 0.08, "Picada: muy jugosa; desgrasá el relleno al final"],
    ["Roast beef", 8.5, 8.5, 0.05, "Picado: el equilibrio justo de grasa y sabor"],
    ["Marucha", 8.5, 8, 0.06, "Picada: sabrosa, no se seca"],
    ["Vacío", 8.5, 8, 0.08, "Picado: rico y caro para esto"],
    ["Tortuguita", 8, 8.5, 0.12, "Braseada y desmechada: melosa"],
    ["Azotillo", 8, 8, 0.1, "Picado: sabroso y barato"],
    ["Paleta", 7.5, 7, 0.06, "Picada: correcta"],
    ["Carnaza", 7, 6.5, 0.08, "Picada: cumple si no es muy magra"],
    ["Picada especial", 6.5, 7, 0, "La de siempre: práctica y pareja"],
    ["Cuadril", 7.5, 6, 0.08, "Picado: magro, queda en granitos secos"],
    ["Tapa de nalga", 7, 5.5, 0.08, "Magra"],
    ["Palomita", 6, 5.5, 0.05, "Magra"],
    ["Nalga", 6, 5, 0.05, "Magra: relleno seco"],
    ["Picada desgrasada", 6, 4.5, 0, "Se seca al cocinarla dos veces"],
    ["Bola de lomo", 5.5, 5, 0.05, "Seca y suave"],
    ["Cuadrada", 5.5, 4.5, 0.05, "Seca"],
  ] },
  { id: "braseado", t: "Braseados", g: 200, seg: "Melosidad", est: "frio", filas: [
    ["Osobuco", 10, 10, 0.3, "El braseado por excelencia: gelatina, caracú y salsa que espesa sola"],
    ["Asado de tira", 10, 9.5, 0.3, "Se despega del hueso; mucha grasa para sacarle a la salsa"],
    ["Falda", 9, 9, 0.45, "Entera y lenta: melosa y sabrosa, pero casi la mitad es hueso y grasa"],
    ["Tortuguita", 8.5, 9.5, 0.1, "Puro colágeno: con 3 horas queda melosa. Para esto existe"],
    ["Azotillo", 8.5, 9, 0.1, "El cogote: meloso y barato; la pieza es irregular"],
    ["Roast beef", 8.5, 8.5, 0.08, "Pieza entera sin hueso: se corta con cuchara o se desmecha"],
    ["Tapa de asado", 8.5, 8.5, 0.15, "Jugosa y sabrosa; hay que desgrasar la salsa"],
    ["Marucha", 8.5, 8, 0.1, "Va bien, aunque rinde más en la plancha"],
    ["Paleta", 8, 8, 0.08, "Pieza pareja y tierna, con menos gelatina"],
    ["Matambre", 8, 7.5, 0.12, "Arrollado o a la leche: necesita dos horas largas"],
    ["Vacío", 8.5, 7.5, 0.12, "Sabroso pero se deshilacha; caro para la olla"],
    ["Carnaza", 7.5, 7.5, 0.1, "Cumple; depende de qué parte sea"],
    ["Tapa de nalga", 7, 6.5, 0.1, "Aguanta la cocción, algo seca"],
    ["Palomita", 6.5, 6.5, 0.05, "Magra: en cocción larga se seca"],
    ["Colita de cuadril", 7, 6, 0.1, "Se puede, pero se seca: mejor al horno"],
    ["Cuadril", 7, 5, 0.1, "Magro: queda seco, como estopa"],
    ["Bola de lomo", 6, 5.5, 0.08, "Seca sin mucha salsa"],
    ["Cuadrada", 6, 5, 0.05, "Seca y hebrosa"],
    ["Nalga", 6, 4.5, 0.05, "Demasiado magra para la olla"],
    ["Peceto", 5, 5.5, 0.03, "Mechado: prolijo, seco y sin gusto"],
  ] },
  { id: "estofado", t: "Estofados", g: 200, seg: "Salsa", est: "frio", filas: [
    ["Osobuco", 10, 9.5, 0.3, "Carne melosa, y la gelatina y el caracú espesan el tuco"],
    ["Tortuguita", 8.5, 9.5, 0.1, "La del estofado de siempre: gelatina que le da cuerpo a la salsa"],
    ["Roast beef", 8.5, 9, 0.08, "El clásico: sin hueso, tierno, en trozos o desmechado"],
    ["Azotillo", 8.5, 9, 0.1, "Sabroso y meloso, con poca grasa; trozos irregulares"],
    ["Asado de tira", 9.5, 8, 0.3, "Mucho sabor, pero suelta grasa: hay que desgrasar el tuco"],
    ["Paleta", 8, 8.5, 0.08, "Trozos que no se desarman; salsa correcta"],
    ["Marucha", 8.5, 8, 0.1, "Va bien, aunque rinde más en la plancha"],
    ["Falda", 8.5, 7.5, 0.45, "Da sabor, pero el hueso y la grasa terminan en la salsa"],
    ["Tapa de asado", 8.5, 7.5, 0.15, "Jugosa; engrasa la salsa"],
    ["Carnaza", 7.5, 7.5, 0.1, "El estofado de todos los días"],
    ["Vacío", 8.5, 7, 0.12, "Se deshilacha en la salsa; caro para esto"],
    ["Tapa de nalga", 7, 6.5, 0.1, "Aguanta la cocción, algo seca"],
    ["Palomita", 6.5, 6.5, 0.05, "Magra: se seca"],
    ["Colita de cuadril", 7, 6, 0.1, "Se seca: mejor al horno"],
    ["Cuadril", 7, 5.5, 0.1, "Magro: queda seco"],
    ["Bola de lomo", 6, 6, 0.08, "El estofado en fetas de antes: prolijo, seco sin mucha salsa"],
    ["Cuadrada", 6, 5.5, 0.05, "Seca y hebrosa"],
    ["Nalga", 6, 5.5, 0.05, "Solo en niños envueltos, en fetas finas; en trozos se seca"],
    ["Peceto", 5, 6.5, 0.03, "Mechado y en fetas: prolijo y seco; el gusto lo pone la salsa"],
  ] },
  { id: "guiso", t: "Guisos", g: 150, seg: "Textura", est: "frio", filas: [
    ["Osobuco", 9.5, 8.5, 0.3, "Con el hueso en la olla: el más sabroso, pero pide una hora más"],
    ["Asado de tira", 9.5, 8.5, 0.3, "Guiso de lujo, o con el asado que sobró; hay que desgrasar"],
    ["Falda", 9, 9, 0.45, "En tiras con hueso: la del locro y la carbonada"],
    ["Azotillo", 8.5, 9, 0.1, "Cubos sin hueso, sabrosos y melosos: hecho para esto"],
    ["Roast beef", 8.5, 8.5, 0.08, "Cubos tiernos, sin hueso"],
    ["Marucha", 8.5, 8, 0.1, "Va bien, aunque rinde más en la plancha"],
    ["Tapa de asado", 8.5, 8, 0.15, "Jugosa; suelta bastante grasa"],
    ["Paleta", 8, 8.5, 0.08, "Cubos que no se desarman"],
    ["Tortuguita", 8.5, 8, 0.1, "Necesita más de dos horas: arrancarla antes que el resto"],
    ["Vacío", 8.5, 7.5, 0.12, "Rico, pero es gastar un corte de parrilla"],
    ["Carnaza", 7.5, 7.5, 0.1, "Para el guiso de todos los días"],
    ["Tapa de nalga", 7, 6.5, 0.1, "Aguanta la cocción, algo seca"],
    ["Picada especial", 6.5, 7, 0, "Guiso rápido de fideos o arroz: media hora y listo"],
    ["Cuadril", 7, 6, 0.1, "Solo en guisos cortos; con más tiempo se seca"],
    ["Palomita", 6.5, 6.5, 0.05, "Magra: se seca"],
    ["Bola de lomo", 6, 5.5, 0.08, "Seca"],
    ["Cuadrada", 6, 5, 0.05, "Seca y hebrosa"],
    ["Nalga", 6, 5, 0.05, "Demasiado magra: cubos secos"],
  ] },
  { id: "criolla", t: "Bifes a la criolla", g: 150, seg: "Terneza", est: "frio", filas: [
    ["Bife ancho con hueso", 9, 8, 0.22, "La costeleta a la criolla: la más sabrosa; no sirve para enrollar"],
    ["Roast beef", 8.5, 8, 0.1, "El clásico: sabroso, y en una hora queda tierno; fetas desparejas"],
    ["Marucha", 8.5, 7.5, 0.1, "Sabrosa; en fetas finas contra la fibra se ablanda bien"],
    ["Paleta", 8, 8, 0.08, "Bifes de paleta: tiernos en la salsa y con gusto"],
    ["Tapa de nalga", 7.5, 7.5, 0.1, "Fetas firmes que aguantan la salsa"],
    ["Colita de cuadril", 7.5, 7.5, 0.1, "Tierna; cara para taparla con salsa"],
    ["Cuadril", 7.5, 7, 0.1, "Rico; con más de 40 minutos se seca"],
    ["Carnaza", 7, 6.5, 0.1, "La económica: a veces sale tierna y a veces no"],
    ["Nalga", 6.5, 7.5, 0.05, "Fetas grandes y parejas: la de los niños envueltos; sabor suave"],
    ["Palomita", 6.5, 7.5, 0.05, "Tierna; fetas chicas"],
    ["Bola de lomo", 6, 7.5, 0.08, "Fetas parejas y tiernas; el gusto lo pone la salsa"],
    ["Cuadrada", 6, 6.5, 0.05, "Fetas grandes para enrollar; más seca y firme"],
    ["Peceto", 5, 8, 0.03, "Rodajas chicas y tiernas, sin gusto"],
  ] },
  { id: "desmechada", t: "Carne desmechada", g: 150, seg: "Hebra", est: "frio", filas: [
    ["Asado de tira", 10, 8.5, 0.3, "La más sabrosa; hebra corta entre los huesos y mucha grasa"],
    ["Falda", 9, 9.5, 0.45, "La de la ropa vieja y la carne mechada: hebras largas y jugosas"],
    ["Tapa de asado", 9, 9, 0.15, "Jugosa, de hebra gruesa; hay que desgrasar"],
    ["Vacío", 8.5, 9.5, 0.12, "La hebra más larga y pareja; caro para hervirlo"],
    ["Osobuco", 9.5, 8, 0.3, "Muy sabroso y meloso; hebra corta, queda más pegajoso"],
    ["Roast beef", 8.5, 8.5, 0.08, "Se desmecha bien, sin hueso; hebra más corta"],
    ["Azotillo", 8.5, 8, 0.1, "Meloso y barato; hebra corta y despareja"],
    ["Marucha", 8.5, 8, 0.1, "Se desmecha bien, aunque rinde más en la plancha"],
    ["Matambre", 8, 8.5, 0.12, "Hebra larga y fina; necesita dos horas y media"],
    ["Tortuguita", 8.5, 7.5, 0.1, "Más gelatina que hebra: queda en trozos melosos"],
    ["Paleta", 8, 7.5, 0.08, "Hebra corta, algo seca"],
    ["Carnaza", 7.5, 7, 0.1, "Cumple; más seca"],
    ["Tapa de nalga", 7, 6, 0.1, "Hebra larga pero seca"],
    ["Cuadrada", 6, 5.5, 0.05, "Hebra larga y seca: estopa"],
    ["Nalga", 6, 5, 0.05, "Seca"],
    ["Peceto", 5, 5, 0.03, "Hebra prolija, seca y sin gusto"],
  ] },
  { id: "puchero", t: "Puchero", g: 200, seg: "Caldo", est: "frio", filas: [
    ["Osobuco", 9.5, 10, 0.3, "Carne tierna, caracú y caldo con cuerpo: completo"],
    ["Asado de tira", 9.5, 8.5, 0.3, "Puchero de lujo; caldo graso, hay que desgrasar"],
    ["Falda", 9, 8.5, 0.45, "La del puchero de siempre: sabor y grasa"],
    ["Tortuguita", 8.5, 9, 0.1, "Mucha gelatina: caldo con cuerpo, carne melosa"],
    ["Azotillo", 8.5, 8, 0.1, "Sabroso y barato"],
    ["Roast beef", 8.5, 7.5, 0.08, "Carne rica sin hueso; el caldo sale más liviano"],
    ["Tapa de asado", 8.5, 7, 0.15, "Sabrosa; caldo graso"],
    ["Paleta", 8, 7, 0.08, "Buena carne hervida, caldo medio"],
    ["Matambre", 8, 6, 0.12, "Hervido queda bien, y frío sirve de fiambre"],
    ["Vacío", 8.5, 6, 0.12, "Rico, pero es gastar un corte de parrilla"],
    ["Carnaza", 7.5, 6.5, 0.1, "Cumple"],
    ["Cuadrada", 5.5, 3, 0.05, "Magra: carne seca y caldo flaco"],
  ] },
  { id: "parrilla", t: "Asado a la parrilla", g: 250, seg: "Terneza", est: "todo", filas: [
    ["Asado de tira", 10, 7.5, 0.3, "El asado: sabor máximo, con hueso y grasa"],
    ["Entraña", 10, 8, 0.2, "Rápida y jugosa: la más sabrosa de la parrilla"],
    ["Bife ancho con hueso", 10, 8, 0.22, "Costeleta a la brasa: tapa, ojo y hueso"],
    ["Tomahawk", 10, 8, 0.35, "El bife ancho con hueso largo: pagás el espectáculo"],
    ["Ojo de bife", 9.5, 9.5, 0.08, "El más completo"],
    ["Vacío", 9.5, 7.5, 0.12, "Entero y lento: jugoso adentro, crocante afuera"],
    ["Tapa de cuadril (picaña)", 9, 8.5, 0.08, "Entera, con la grasa hacia la brasa"],
    ["Bife de chorizo", 9, 8.5, 0.08, "El clásico de parrilla"],
    ["Bife angosto con hueso", 9, 8.5, 0.2, "El bife de chorizo con hueso"],
    ["Tapa de asado", 9, 6.5, 0.15, "Entera y muy lenta: sabrosa, firme"],
    ["Arañita", 8.5, 8.5, 0.08, "Vuelta y vuelta: tierna y jugosa"],
    ["Marucha", 8.5, 6.5, 0.12, "Entera, jugosa y cortada contra la fibra"],
    ["Matambre", 8.5, 6, 0.12, "Tiernizado antes (leche o hervor); si no, duro"],
    ["Falda", 8.5, 6, 0.45, "Parrillera, muy lenta: rica, con mucho hueso y grasa"],
    ["Colita de cuadril", 8, 8.5, 0.08, "Entera: tierna y pareja, fácil"],
    ["Cuadril", 7.5, 8, 0.1, "Entero o en bifes: tierno, magro"],
    ["Lomo", 5, 10, 0.08, "Tierno y sin gusto: la brasa no lo mejora"],
  ] },
  { id: "horno", t: "Carne al horno", g: 200, seg: "Terneza", est: "frio", filas: [
    ["Ojo de bife", 9.5, 9.5, 0.08, "Pieza entera y rosada: lo mejor que sale de un horno"],
    ["Asado de tira", 9.5, 7.5, 0.3, "Lento, dos horas y media: casi como a la parrilla"],
    ["Bife de chorizo", 9, 9, 0.08, "La pieza entera, rosada, a la inglesa"],
    ["Tapa de cuadril (picaña)", 9, 8.5, 0.08, "Entera con su grasa: jugosa y fácil"],
    ["Vacío", 9, 7.5, 0.12, "Lento y tapado al principio: muy rico"],
    ["Tapa de asado", 9, 7.5, 0.15, "Lenta: sabrosa, jugosa y barata"],
    ["Marucha", 8.5, 7, 0.12, "Entera y jugosa; cortar contra la fibra"],
    ["Matambre", 8.5, 7, 0.12, "A la leche o a la pizza: hervido o lento antes"],
    ["Colita de cuadril", 8, 9, 0.08, "La clásica del horno: tierna, pareja, sin vueltas"],
    ["Cuadril", 7.5, 8, 0.1, "Pieza entera rosada: correcta y magra"],
    ["Palomita", 6, 7, 0.05, "Chica y tierna; se seca si se pasa"],
    ["Nalga", 6, 6, 0.05, "Magra: solo rosada y con salsa"],
    ["Lomo", 5.5, 10, 0.08, "Tiernísimo; el gusto lo pone la salsa"],
    ["Peceto", 5, 7, 0.03, "El clásico con salsa: fetas lindas, seco y suave"],
    ["Bola de lomo", 5.5, 6, 0.08, "Seca"],
    ["Cuadrada", 5.5, 5, 0.05, "Seca y dura"],
  ] },
  { id: "viteltone", t: "Vitel toné", g: 100, seg: "Feta", est: "raro", filas: [
    ["Peceto", 6.5, 10, 0.03, "El de siempre: fetas redondas, parejas y tiernas"],
    ["Palomita", 6.5, 8, 0.05, "El reemplazo barato: parecida, pieza más chica"],
    ["Colita de cuadril", 8, 7.5, 0.1, "Más sabor; fetas menos parejas"],
    ["Cuadril", 7.5, 7.5, 0.1, "Sabroso; forma irregular"],
    ["Lomo", 6, 9, 0.08, "Tierno y prolijo, carísimo para taparlo con salsa"],
    ["Nalga", 6.5, 7, 0.05, "Fetas grandes; algo seca"],
    ["Cuadrada", 6, 7, 0.05, "Fetas grandes y prolijas; más firme"],
    ["Tapa de nalga", 7, 6, 0.1, "Firme y despareja"],
    ["Bola de lomo", 6, 6.5, 0.08, "Se abre en sus tres músculos al cortar"],
  ] },
  { id: "crudo", t: "Carne cruda", g: 100, seg: "Terneza", est: "raro", filas: [
    ["Bife de chorizo", 8.5, 8, 0.2, "Limpio de grasa: el de más gusto a carne; caro"],
    ["Cuadril", 8, 8, 0.15, "El centro del cuadril: sabor y terneza"],
    ["Lomo", 6.5, 10, 0.1, "El clásico del tartar y el carpaccio: se deshace; sabor suave"],
    ["Colita de cuadril", 7.5, 8.5, 0.12, "Tierna y limpia; pieza chica"],
    ["Ojo de bife", 8, 7, 0.25, "La grasa entreverada, cruda, queda cerosa"],
    ["Peceto", 6, 9, 0.03, "La forma justa para carpaccio: láminas redondas y parejas"],
    ["Nalga", 6.5, 8, 0.05, "Magra y limpia: la del kibbe crudo"],
    ["Palomita", 6.5, 7.5, 0.1, "Cumple picada fina; tiene una telita al medio"],
    ["Bola de lomo", 6, 8, 0.1, "Tierna y limpia, sabor suave"],
    ["Tapa de nalga", 7, 6.5, 0.12, "Más firme: solo picada bien fina"],
    ["Cuadrada", 6, 6.5, 0.05, "Fibra gruesa: solo picada bien fina"],
  ] },
];

/* Respaldo sin red: precios NORMALES de COTO del 04/12/2026 (sin rebajas). Lo pisa `carnes` de precios.json.
   Chiquizuela, Espinazo y Hueso solo se usan en CALDO. */
export const CARNES_SNAPSHOT = {
  f: "04/12/2026",
  achuras: { "Molleja": { p: 25000 }, "Chinchulín": { p: 6500 }, "Riñón": { p: 4800 }, "Chorizo": { p: 10800 }, "Lengua": { p: 10000 }, "Morcilla": { p: 8300 }, "Hígado": { p: 4000 }, "Mondongo": { p: 8500 } }, // normales del 05/12/2026 (hígado y mondongo, del 06/12)
  cortes: {
    "Arañita": { p: 17899 },
    "Asado de tira": { p: 12999 },
    "Azotillo": { p: 10999 },
    "Bife ancho con hueso": { p: 14999 },
    "Bife angosto con hueso": { p: 16499 },
    "Bife con lomo (T-bone)": { p: 17499 },
    "Bife de chorizo": { p: 21999 },
    "Bola de lomo": { p: 17499 },
    "Carnaza": { p: 10990 },
    "Chiquizuela": { p: 6499 },
    "Colita de cuadril": { p: 20499 },
    "Cuadrada": { p: 17499 },
    "Cuadril": { p: 18499 },
    "Entraña": { p: 22499 },
    "Espinazo": { p: 3990 },
    "Falda": { p: 6999 },
    "Hueso": { p: 4499 },
    "Lomo": { p: 25499 },
    "Marucha": { p: 12999 },
    "Matambre": { p: 15499 },
    "Nalga": { p: 19499 },
    "Ojo de bife": { p: 22999 },
    "Osobuco": { p: 9899 },
    "Paleta": { p: 15799 },
    "Palomita": { p: 15699 },
    "Peceto": { p: 20999 },
    "Picada desgrasada": { p: 15699 },
    "Picada especial": { p: 12999 },
    "Roast beef": { p: 14999 },
    "Tapa de asado": { p: 13499 },
    "Tapa de cuadril (picaña)": { p: 19999 },
    "Tapa de nalga": { p: 15499 },
    "Tomahawk": { p: 24099 },
    "Tortuguita": { p: 15499 },
    "Vacío": { p: 18499 },
  },
};

const EPS = 1e-9;
const esBuena = (f) => !f.evitar && f.nota >= NOTA_MIN - EPS;
const pesos = (v) => "$" + Math.round(v).toLocaleString("es-AR");
const pct = (r) => Math.round(r * 100);

/* Aviso de stock, corto: en qué sucursales de la lista del usuario figura ("suc. 2", "suc. 1·2") o
   "suc. —" si en ninguna. Sin sucursales configuradas (`suc` null) no dice nada. */
export const txtSuc = (suc) => (Array.isArray(suc) ? `suc. ${suc.length ? suc.join("·") : "—"}` : "");

/* Filas de una comida con el precio de hoy, ordenadas por calidad/precio.
   `cortes` = { [corte]: { p: $/kg de hoy, pn?: $/kg normal si está rebajado, url?, online?,
   suc?: posiciones de la lista de sucursales del usuario donde figura ([] = en ninguna) } }.
   El stock NO cambia la recomendación (decisión del usuario): solo se muestra, para que accione. */
export function filasDe(comida, cortes) {
  const out = [];
  for (const [corte, sabor, seg, desc, txt] of comida.filas) {
    const c = cortes && cortes[corte];
    if (!c || !(c.p > 0)) continue;
    const pn = c.pn > c.p ? c.pn : c.p;
    const porcion = (precio) => (precio * comida.g) / 1000 / (1 - desc);
    const nota = 0.6 * sabor + 0.4 * seg;
    const costo = porcion(c.p);
    const costoN = porcion(pn);
    out.push({
      corte, sabor, seg, desc, txt, nota,
      p: c.p, pn, rebaja: pn > c.p ? 1 - c.p / pn : 0,
      costo, costoN, val: nota / (costo / 1000), valN: nota / (costoN / 1000),
      url: c.url || "", online: !!c.online,
      evitar: (EVITAR[comida.id] || {})[corte] || "",
      suc: Array.isArray(c.suc) ? c.suc : null,
    });
  }
  return out.sort((a, b) => b.val - a.val || a.costo - b.costo);
}

/* Recomendación de UNA comida: la mejor compra de hoy, el corte «para subir» y, si la mejor
   compra gana solo por estar rebajada, cuál sería sin la rebaja (`sinRebaja`).
   Las comidas de COMBOS se arman con un corte por parte: `partes` = [{ t, filas, mejor }] con las
   alternativas de cada parte, y `costo` reparte la porción en partes iguales. */
export function recoComida(comida, cortes) {
  const filas = filasDe(comida, cortes);
  const buenas = filas.filter(esBuena);
  const mejor = buenas[0] || null;
  if (!mejor) return { comida, filas, mejor: null, subir: null, sinRebaja: null, partes: null, costo: 0 };
  const combo = COMBOS[comida.id];
  if (combo) {
    const partes = combo
      .map((pt) => {
        const fs = filas.filter((f) => pt.cortes.includes(f.corte) && esBuena(f));
        return { t: pt.t, filas: fs, mejor: fs[0] || null };
      })
      .filter((pt) => pt.mejor);
    if (partes.length > 0) {
      return {
        comida, filas, mejor: partes[0].mejor, subir: null, sinRebaja: null, partes,
        costo: partes.reduce((a, pt) => a + pt.mejor.costo, 0) / partes.length,
      };
    }
  }
  const mejorNormal = [...buenas].sort((a, b) => b.valN - a.valN || a.costoN - b.costoN)[0];
  const subir = filas
    .filter((f) => esBuena(f) && f.nota >= mejor.nota + SUBIR_GANA - EPS && f.costo <= mejor.costo * (1 + SUBIR_HASTA))
    .sort((a, b) => b.nota - a.nota || a.costo - b.costo)[0] || null;
  return { comida, filas, mejor, subir, sinRebaja: mejorNormal.corte !== mejor.corte ? mejorNormal : null, partes: null, costo: mejor.costo };
}

/* Todo lo que la app muestra para un mes: comidas de la estación, de todo el año y de la otra
   estación (cada una con su recomendación) y `rebajas`: los cortes rebajados REBAJA_AVISO o más
   que quedan entre las 3 mejores compras de alguna comida. Cada rebaja lleva `comidas` (para cuáles
   conviene YA: las de la estación y las de todo el año) y `freezer` (para cuáles de la otra
   estación conviene congelarlo). Un corte puede tener las dos. Con `achuras` (precios de las
   achuras) suma `achuras`, su recomendación, y las rebajadas a `rebajas` (marcadas `achura`).
   `caldo` es el ranking de CALDO (por litro), solo de consulta: no genera avisos de rebaja. */
export function recomendar(cortes, mes, achuras = null) {
  const frio = esInvernal(mes);
  const porId = Object.fromEntries(COMIDAS.map((c) => [c.id, c]));
  const grupo = (est) => ORDEN_COMIDAS[est].map((id) => recoComida(porId[id], cortes)).filter((r) => r.mejor);
  const temporada = grupo(frio ? "frio" : "calor");
  const siempre = grupo("todo");
  const fuera = grupo(frio ? "calor" : "frio");
  const raras = grupo("raro"); // poco frecuentes: solo de consulta, no generan avisos
  const mapa = new Map();
  const anotar = (recos, clave) => {
    for (const r of recos) {
      r.filas.filter(esBuena).slice(0, 3).forEach((f) => {
        if (f.rebaja < REBAJA_AVISO - EPS) return;
        if (!mapa.has(f.corte)) mapa.set(f.corte, { corte: f.corte, p: f.p, pn: f.pn, rebaja: f.rebaja, url: f.url, online: f.online, suc: f.suc, achura: r.comida.id === ACHURAS.id, comidas: [], freezer: [] });
        mapa.get(f.corte)[clave].push(r.comida.t);
      });
    }
  };
  anotar([...temporada, ...siempre], "comidas");
  anotar(fuera, "freezer");
  // achuras: mismo ranking y mismo aviso de rebaja (todas cuentan, no solo las 3 primeras: no se reemplazan)
  const recoAch = achuras ? recoComida(ACHURAS, achuras) : null;
  if (recoAch && recoAch.mejor) {
    recoAch.filas.filter(esBuena).forEach((f) => {
      if (f.rebaja < REBAJA_AVISO - EPS) return;
      mapa.set(`achura:${f.corte}`, { corte: f.corte, p: f.p, pn: f.pn, rebaja: f.rebaja, url: f.url, online: f.online, suc: f.suc, achura: true, comidas: [ACHURAS.t], freezer: [] });
    });
  }
  const rebajas = [...mapa.values()].sort((a, b) => b.rebaja - a.rebaja || a.p - b.p);
  const recoCaldo = recoComida(CALDO, cortes);
  return { frio, temporada, siempre, fuera, raras, rebajas, achuras: recoAch && recoAch.mejor ? recoAch : null, caldo: recoCaldo.mejor ? recoCaldo : null };
}

/* Todas las comidas de una recomendación, en el orden en que se muestran */
export const comidasDe = (reco) => [...reco.temporada, ...reco.siempre, ...reco.fuera, ...reco.raras];

/* «Lo recomendado» para la estación: la mejor compra de la PRIMERA comida de la estación y, como
   segundo corte, el «para subir» de esa comida (el que vale pagar un poco más: 1 punto de nota o
   más por hasta 35 % más la porción). Si no hay uno para subir, la mejor compra de otra comida de
   la estación que sea OTRO corte; si todas coinciden, el mismo corte dos veces.
   Hasta el 05/12/2026 el segundo era «el que le sigue» en la segunda comida, y en verano salía
   arañita para salteados: 32 % más cara que la marucha por casi la misma nota, y en bifes le gana
   el bife ancho con hueso (más nota por la misma plata). El usuario preguntó si tenía sentido. */
function cortesDeEstacion(reco) {
  const lista = reco.temporada.length ? reco.temporada : reco.siempre;
  const r1 = lista[0];
  if (!r1) return [];
  const out = [{ f: r1.mejor, para: r1.comida.t }];
  if (r1.subir) out.push({ f: r1.subir, para: `${r1.comida.t} (para subir)` });
  else if (lista[1]) {
    const otra = lista.slice(1).find((r) => r.mejor.corte !== r1.mejor.corte) || lista[1];
    out.push({ f: otra.mejor, para: otra.comida.t });
  }
  return out;
}

/* Qué comprar (ítem «Cortes vacunos recomendados»). `sel` = lo que el usuario eligió: RECO (lo
   recomendado para la estación) y/o ids de comidas puntuales («hoy quiero hamburguesas», «hago un
   asado»). Vacío o sin definir = solo RECO. Cada comida elegida suma su mejor compra (las de
   COMBOS, un corte por parte); si un corte se repite, se junta en una línea con más kilos.
   Estimación: 1 kg por cada uso. */
export function compra(reco, sel) {
  const ids = Array.isArray(sel) && sel.length ? sel : [RECO];
  const lineas = [];
  const sumar = (f, para) => {
    const l = lineas.find((x) => x.corte === f.corte);
    if (l) { l.kg += 1; if (!l.para.includes(para)) l.para.push(para); return; }
    lineas.push({ corte: f.corte, p: f.p, pn: f.pn, rebaja: f.rebaja, url: f.url, online: f.online, suc: f.suc, kg: 1, para: [para] });
  };
  if (ids.includes(RECO)) for (const { f, para } of cortesDeEstacion(reco)) sumar(f, para);
  const todas = comidasDe(reco);
  for (const id of ids) {
    if (id === RECO) continue;
    const r = todas.find((x) => x.comida.id === id);
    if (!r) continue;
    if (r.partes) r.partes.forEach((pt) => sumar(pt.mejor, r.comida.t));
    else sumar(r.mejor, r.comida.t);
  }
  if (!lineas.length) return null;
  const parte = (l) => `${l.corte.toLowerCase()}${l.kg > 1 ? ` ×${l.kg}` : ""} ${pesos(l.p)}/kg${l.rebaja > 0 ? ` (rebajada -${pct(l.rebaja)}%, normal ${pesos(l.pn)})` : ""}${l.online ? " (solo online)" : ""}${l.suc ? ` (${txtSuc(l.suc)})` : ""}`;
  return {
    p: Math.round(lineas.reduce((a, l) => a + l.p * l.kg, 0)),
    n: `${lineas.map(parte).join(" + ")} · estimo 1 kg ${lineas.some((l) => l.kg > 1) ? "por cada uso" : "de c/u"}`,
    links: lineas.filter((l) => l.url).map((l) => ({ url: l.url, n: l.corte.toLowerCase() })),
    online: lineas.some((l) => l.online),
    lineas,
  };
}

/* Solo «lo recomendado» de la estación (la compra por defecto) */
export const canasta = (reco) => compra(reco, [RECO]);

/* Hasta qué mes aguanta en el freezer lo que se compre en `mes` (1–12) */
export const mesFreezer = (mes) => ((mes - 1 + FREEZER_MESES) % 12) + 1;
