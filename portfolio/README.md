# necesitodisenos®

Web estática con HTML, CSS y JavaScript. Sin dependencias ni compilación.

## Recorrido

Hero de 193 fotogramas. La marca aparece desde el frame 94, sale entre los
frames 157 y 169 y da paso al descriptor desde el 173. Al final, AGENCIA queda
fija y las opciones cambian una vez: CREATIVA → DE DISEÑO → INDEPENDIENTE.
El recorrido se reproduce en reversa al subir. Después comienza la galería de proyectos.

## Archivos

- `index.html`: estructura y contenido de las tres opciones en `data-words`.
- `styles.css`: tipografía, header, hero y descriptor.
- `word-reel.css`: composición de las palabras y tramo adicional de scroll.
  `--reel-scroll-distance: 110svh` controla la duración del recorrido.
- `word-reel.js`: transiciones entre las tres palabras.
- `smooth-scroll.js`: inercia de rueda/trackpad en desktop (180 ms), sin librerías.
  Touch conserva el scroll nativo. Teclado, zoom y movimiento reducido no se interceptan.
- `scroll-image-sequence.js`: carga, caché, render y progreso del hero.
- `frames/desktop/` y `frames/mobile/`: 193 JPEG por variante, con nombres
  `frame_01.jpg` a `frame_193.jpg`.
- `assets/fonts/coolvetica-regular.otf`: tipografía existente de la marca.
- `video2.mp4`: material fuente del hero para futuras ediciones; no se descarga
  en la web.
- `tests/`: pruebas del hero, palabras, scroll y datos de los proyectos.

Al editar las opciones, actualizá tanto `data-words` como el texto accesible
`.visually-hidden` en `index.html`.

## Rendimiento y accesibilidad

Se mantienen dos cargas simultáneas, caché de 6 imágenes en móvil y 20 en
escritorio. El canvas móvil limita la densidad a 2× y el área a unos 2,4 millones
de píxeles. El renderizador se detiene al finalizar la interpolación.

Con `prefers-reduced-motion`, se carga una imagen y se muestra AGENCIA CREATIVA
sin transiciones ni recorrido adicional. Los lectores de pantalla reciben las
tres frases una sola vez.

## Vista previa y comprobaciones

```sh
python3 -m http.server 8000 --bind 0.0.0.0
node --check scroll-image-sequence.js
node --check word-reel.js
node --test tests/*.test.cjs
```

Abrí `http://localhost:8000`. Desde otro dispositivo en la misma red, usá la IP
local de la Mac con el puerto 8000.

## Proyectos — galería y recorridos editoriales

La sección `#projects` comienza inmediatamente después de AGENCIA. El hero, su
header y sus archivos de animación no se modificaron. El sitio mantiene el stack
estático, sin nuevas dependencias de producción.

- `projects-data.js`: única fuente de contenido y orden.
- `projects.js`: galería, recorridos, medios, foco, historial y scroll de retorno.
- `projects.css`: estilos encapsulados de galería y casos.
- `case-blocks.js`: componentes editoriales e interacciones nativas.
- `case-native.css`: composición de esos componentes y fuentes locales.
- `case-marks.js`: logos y símbolos SVG trazados de las marcas originales.
- `assets/projects/`: imágenes originales importadas desde Behance y optimizadas
  en WebP, organizadas por slug. `sources.json` conserva la procedencia y dimensiones.

Las 10 entradas actuales corresponden a los proyectos publicados por Franco Aguiar
en https://www.behance.net/franaguiar2. Los casos se recompusieron para la web:
logos vectoriales, colores en CSS, tipografía editable y aplicaciones navegables.
Se conservan las fotografías, los mockups y las miniaturas como piezas visuales.
Hay 48 imágenes WebP (10 portadas incluidas), que ocupan 6,78 MiB. Se retiraron
66 láminas redundantes: 4,89 MiB de imágenes reemplazadas por componentes o recortes.

Los años corresponden a la fecha de publicación de Behance, no a una fecha de
entrega asumida. Los textos editoriales se redactaron a partir de las piezas
visibles; no se atribuyen métricas, resultados comerciales ni encargos no publicados.
Las etiquetas de metadata distinguen «Marca», «Proyecto», «Autor» y «Selección».
Cada caso enlaza a su publicación original y conserva la autoría de Franco Aguiar.
No se incorporaron assets de LINA.

### Añadir o editar un proyecto

Agregá, eliminá o editá un objeto de `window.NDProjects` en `projects-data.js`.
La galería y el enlace al siguiente proyecto se actualizan automáticamente por
`order`. ID, slug y orden deben ser únicos. Un enlace directo tiene esta forma:
`http://localhost:8000/#/work/highlabs`.

```js
{
  id: 'proyecto-nuevo',
  slug: 'nombre-del-proyecto',
  name: 'Nombre del proyecto',
  client: 'Nombre verificado',
  clientLabel: 'Marca', // o Cliente / Proyecto / Autor
  introTitle: 'Una idea editorial para abrir el caso',
  category: 'Brand Identity',
  year: '2026',
  order: 12,
  description: 'Contexto y alcance verificados.',
  cover: {
    src: './assets/projects/portada.webp',
    mobile: './assets/projects/portada-mobile.webp', // opcional
    width: 1600, height: 1200,
    alt: 'Descripción de la imagen',
    position: '50% 50%', // encuadre opcional
  },
  hero: null, // opcional: imagen distinta a la portada, con el mismo esquema
  source: { url: 'https://www.behance.net/gallery/ID/Proyecto', published: '2026-01-01', author: 'Franco Aguiar' },
  coverVideo: null, // o { src: './assets/projects/portada.mp4', poster: '…' }
  services: ['Identidad visual', 'Dirección de arte'],
  background: '#f0efe9',
  foreground: '#171715',
  blocks: [
    { type: 'text', eyebrow: 'El concepto', title: 'Una idea central', text: 'Texto editorial.' },
    { type: 'quote', text: 'Una frase del proyecto.' },
    { type: 'media', layout: 'full', items: [
      { type: 'image', src: './assets/projects/pieza.webp', width: 1600, height: 900, alt: 'Descripción' },
    ] },
  ],
  gallery: [
    { layout: 'full', items: [
      { type: 'video', src: './assets/projects/pieza.mp4', poster: './assets/projects/poster.webp',
        width: 1600, height: 900, alt: 'Descripción del video', caption: 'Pie opcional.' },
    ] },
  ],
}
```

`blocks` intercala textos, citas y medios en el orden indicado. `gallery` añade
filas de medios al final. Las filas admiten `full` (16:9), `pair` (dos piezas 4:5)
y `trio` (tres piezas 3:4); en móvil se apilan. `fit: 'contain'` muestra una pieza
sin recortarla. `fit: 'natural'` conserva exactamente la proporción original
de una lámina, incluyendo composiciones largas. Las filas `seamless: true` no
agregan separación entre láminas. Los textos pueden indicar `background` y
`foreground` propios.

INFINITY. y SushiPoint incluyen los prototipos Figma publicados en sus casos de
Behance. Se cargan únicamente al pulsar «Cargar prototipo» y también ofrecen
enlace externo. Un bloque de prototipo tiene este esquema:

```js
{ type: 'prototype', title: 'Explorá el recorrido.',
  url: 'https://www.figma.com/proto/…',
  embedUrl: 'https://www.figma.com/embed?embed_host=share&url=…' }
```

La disponibilidad de los prototipos depende de los permisos del archivo original
en Figma. El resto del caso, incluyendo todas sus imágenes, funciona localmente.

Las imágenes reservan su espacio y usan lazy loading. Los videos editoriales
usan controles y `preload="none"`; la portada opcional se reproduce sin audio
solo cuando está visible y se pausa al salir del viewport. Con movimiento
reducido no se reproduce automáticamente. Preferí WebP/AVIF y MP4 H.264
optimizados; mantené los originales fuera de la carpeta pública de assets.

### Navegación y accesibilidad

Los casos son vistas editoriales de pantalla completa con barra sticky y scroll
propio. La entrada usa una máscara vertical de 750 ms; los cambios entre casos,
700 ms. Cerrar, Escape y Atrás devuelven a la galería con su posición y foco;
Adelante permite reabrir. Los casos siguientes conservan el recorrido en el
historial. Los enlaces directos no requieren reglas especiales del servidor.
Un slug eliminado se resuelve hacia la galería.

La vista usa `dialog` nativo a pantalla completa para aislar el foco del resto
de la web; no es una ventana flotante de contenido. El scroll de la vista no
activa el suavizado del documento. `prefers-reduced-motion` desactiva máscaras,
zoom, reveals y cursor decorativo. El cursor se aplica solo a las portadas en
dispositivos con puntero preciso. El menú original permanece intacto.

### Referencia estudiada

https://www.weare-lina.com/#/service/websites — «Work that does this».
Se abrieron los cinco enlaces en Chrome, a 1440 y 390 px, con capturas de galería,
hover, apertura y contenido. Cuatro casos usan una vista fija con scroll propio;
Houther navega a una página independiente. Sus narrativas y piezas internas son
específicas de cada marca. La implementación local adapta el patrón de vista
editorial a bloques editables y no reproduce esos contenidos ni esa excepción
de hosting externo.

Mediciones de la galería: 4 columnas en escritorio, 2 hasta 767 px, gap de 14 px,
portadas 3:4 con radio de 10 px, padding horizontal 3vw (5vw en móvil), margen
de 40 px antes de la grilla y 12 px antes del nombre. Máscara de 1,2 s,
escalonamiento de 120 ms, hover a escala 1,06. Entrada del caso de 750 ms con
cubic-bezier(.65,0,.35,1). La imagen de apertura pasa de escala 1,055 a 1 en
1,4 s; el texto entra con un desplazamiento de 20 px en 750 ms. Los reveals
interiores usan un fade de 600 ms y un desplazamiento de 24 px en 850 ms.
El cambio de versión de una marca tiene una entrada de 450 ms, solo al interactuar.
No hay animaciones continuas ni cálculos nuevos por cada frame de scroll.

No se encontró un repositorio oficial público con licencia verificable. Se
implementó código propio a partir de la observación renderizada, manteniendo
Coolvetica y el naranja del estudio. No se copiaron código, imágenes, videos,
clientes ni textos de LINA.

### Casos como contenido web nativo

Se estudió también https://www.weare-lina.com/houther/ en Chrome a 1440 y 390 px:
estados del logo, expansión de colores, copia del HEX, muestras tipográficas,
patrón y aplicaciones. Se implementaron componentes propios para estos trabajos,
sin copiar código, marcas ni contenidos de Houther.

Los bloques nativos se editan en `projects-data.js`, igual que el resto del caso:

```js
// Todos los casos abren con nombre, datos e imagen de fondo.
// hero usa el mismo esquema de imagen que cover; si falta, se usa cover.
hero: { src: './assets/projects/portada.webp', width: 1600, height: 900,
  alt: 'Descripción', position: '50% 40%' },
blocks: [
  { type: 'identity', title: 'Distintas versiones de una misma idea.',
    text: 'Texto breve del concepto.',
    colors: [{ name: 'Violet', hex: '#6038F2' }, { name: 'White', hex: '#FFFFFF' }] },
  { type: 'palette', title: 'Un pulso violeta.',
    colors: [{ name: 'Violet', hex: '#6038F2' }, { name: 'White', hex: '#FFFFFF' }] },
  { type: 'typography', name: 'Questrial', family: '"Case Questrial",sans-serif',
    sample: 'Ideas at a higher level.', weights: [400], text: 'El criterio tipográfico.' },
  { type: 'pattern', background: '#E72112', foreground: '#FFFFFF' },
]
```

- `identity`: SVG en línea, cambio marca/símbolo, guías y fondos de la identidad.
- `palette`: colores reales con HEX y RGB, expansión al hover y copia al portapapeles.
- `typography`: texto, escala y peso editables; conserva texto seleccionable.
- `pattern`: repetición SVG con escala regulable.
- `thumbnails`: composición continua, sin gaps ni pies visibles entre imágenes.
  Recibe `items`, con el mismo esquema de imagen de los bloques `media`. En móvil,
  las dos primeras piezas ocupan todo el ancho y el resto forma pares. Los pies
  se conservan para lectores de pantalla. No hay slider de tamaño.
- `photoStory`: composición editorial con `title`, `text` e imágenes en `items`.
- `webDemo`: adaptación de INFINITY con formato desktop/mobile, planes y FAQs.
  Su propiedad `art` recibe una imagen del render 3D original.
- `appDemo`: adaptación de SushiPoint con cantidad, pedido y confirmación de prueba.
  Su propiedad `art` recibe la fotografía de producto original.

Para cambiar una paleta basta editar `colors`. Para añadir una variante vectorial,
agregá `logo` o `symbol` bajo el slug en `case-marks.js`: `{ viewBox, paths }`.
Los paths usan `fill-rule="evenodd"` y heredan `currentColor`; no contienen bitmaps.
Si no hay SVG, el componente muestra el nombre del proyecto como texto.
Las demos digitales son bloques específicos de esos proyectos; no procesan compras.
Los prototipos originales de Figma siguen disponibles debajo de las demos.

Questrial, Montserrat y Poppins se alojan localmente con sus licencias OFL en
`assets/fonts/`. Se usaron las familias identificadas en los originales. Gill Sans MT
y Roc Grotesk se mencionan únicamente como parte de las fuentes originales; no se
incluyen archivos de esas fuentes comerciales. Los códigos HEX escritos en las
láminas se conservaron. En Lo de Pablo y SushiPoint, que no los rotulan, los colores
se muestrearon de las piezas publicadas y pueden ajustarse en `colors`.

`sources.json` conserva la URL de todas las piezas originales, identifica las
láminas reemplazadas y documenta los recortes y las marcas vectorizadas. No hace
falta volver a descargar una presentación completa para editar texto, color o escala.

### Verificación realizada

22 pruebas Node verifican datos, procedencia, archivos, colores, vectores y los
comportamientos existentes del hero, palabras y scroll. La web no requiere build:
se comprueba la sintaxis de los JavaScript y se sirve directamente.

Chrome automatizado revisa los 10 casos a 1440, 390, 320, 768 y 1024 px,
la carga de las imágenes y las interacciones nativas: versiones del logo, guías,
colores, copia del HEX, hover, tipografía, patrón, planes, FAQs y pedido de prueba.
También verifica Escape, cierre, foco, scroll de retorno, enlace directo, recarga,
Atrás/Adelante y navegación entre casos. No se detectaron errores de JavaScript
ni recursos de la implementación que no cargaran. Las capturas de esta
adaptación quedan fuera del proyecto en `/tmp/nd-scroll-title-review/`.
El header y las dos secciones originales se comparan con la versión anterior.

La selección general «Miniaturas YouTube» fue eliminada junto con sus recursos
y su registro de importación. La ruta antigua vuelve a la galería. Agus Nievas
conserva su caso y sus 10 miniaturas. La numeración y el enlace al siguiente caso
se generan con los proyectos actuales. Los paneles e imágenes tienen bordes de
10 px (`--case-radius`); los controles, 6 px (`--case-control-radius`). Las imágenes
de miniaturas se tocan y únicamente se redondea el contorno de toda la composición.


### Sistema visual compartido entre casos

Los diez casos usan el mismo marco de Necesito Diseños: fondo `#101010`, texto
`#f0efe9`, portada con nombre y datos, retícula, jerarquía de títulos y ritmo de
espaciados. La identidad de cada marca vive en sus logos, paletas, muestras y piezas.
`background` y `foreground` siguen siendo editables en los datos; los casos actuales
comparten el mismo preset para conservar la continuidad del sitio.

En los casos de marca, el orden es identidad, color, tipografía cuando existe,
sistema gráfico o demo y aplicaciones. FLUENCE reúne sus colores de acento y neutros
en un solo módulo. Fotografía y miniaturas conservan el contenido adecuado a su
disciplina dentro del mismo marco y los mismos estilos de títulos.

Las filas consecutivas de `media` se agrupan automáticamente en «En contexto.».
Las aplicaciones actuales se muestran a todo el ancho y con su proporción original,
dentro de los mismos márgenes. La cantidad de piezas se calcula desde los datos.
Los layouts `pair` y `trio` siguen disponibles para futuras composiciones.

La navegación al siguiente proyecto está integrada en el pie junto a «Volver a
proyectos»: el nombre usa 14 px y el enlace mantiene un área mínima de 44 px.
El pie hereda el fondo del caso, con un separador fino. No carga otra portada
ni aplica desenfoque. Conserva historial, acceso por teclado y foco al cerrar.

Las variables compartidas están en `projects.css`: `--case-space`,
`--case-heading-size`, `--case-copy-size`, `--case-heading-gap` y
`--case-media-gap`. Ajustarlas modifica todos los casos a la vez. El radio
continúa en 10 px y la galería de miniaturas conserva sus uniones sin espacios.


### Portadas del home

Todas las cards muestran una marca clara sobre negro y un granulado estático.
Los siete proyectos con vectores reutilizan `case-marks.js`; MASSIVITY utiliza
su símbolo. INFINITY., Agus Nievas y Photography Portfolio se presentan con
sus nombres como wordmarks tipográficos. No se crearon símbolos nuevos para
los proyectos que no incluyen una marca gráfica disponible.

La composición se controla con `cardLogo` en `projects-data.js`:

```js
cardLogo: { variant: 'logo', width: '80%' },
// O un nombre tipográfico cuando no hay una marca vectorial:
cardLogo: { lines: ['AGUS', 'NIEVAS'], style: 'name', width: '72%' },
```

`variant` admite una clave existente bajo el slug en `case-marks.js`, por ejemplo
`logo` o `symbol`. `width` ajusta el tamaño óptico dentro de la card. Los wordmarks
admiten `lines` y una `caption` opcional; `style` selecciona `name`, `infinity` o
`portfolio`. El fallback usa el nombre del proyecto. Las imágenes `cover` siguen
como recursos originales y respaldo del hero; las portadas del home usan los logos.

`assets/project-grain.svg` es una textura propia de 160 × 160 px que se repite
con una opacidad de 0,14. Es estática y compartida por las diez cards, sin videos,
canvas ni bucles de animación. La grilla, radios, proporciones 3:4, títulos,
reveal y cursor conservan su funcionamiento. El hover escala el logo a 1,045 y
respeta `prefers-reduced-motion`. Los recorridos internos de los casos se mantienen.


### Título con escritura vinculada al scroll

«PROYECTOS EN LOS QUE HEMOS TRABAJADO» conserva el estilo del descriptor de
agencia. El texto se edita en los dos `span[data-write-line]` de `index.html`.
`projects-heading.js` deriva de ahí la frase accesible y los caracteres visibles.
El título mantiene su tamaño final desde el comienzo, sin saltos de layout.

La escritura avanza mientras el título pasa del 86 % al 42 % de la altura de
la ventana y retrocede al subir. Al detener el scroll se detiene la escritura.
Un `IntersectionObserver` limita las actualizaciones a la zona cercana al título;
las lecturas y escrituras se agrupan en un único frame solicitado por evento.
Con movimiento reducido o sin JavaScript se muestra el texto completo. Los
lectores de pantalla reciben la frase completa una sola vez.

La colección de desktop usa un contenedor de hasta 1320 px, con cuatro cards
por fila y filas incompletas centradas automáticamente. En móvil conserva dos
columnas, los mismos tamaños y el espaciado de 14 px. No depende de que haya
exactamente diez proyectos.


### Avance inicial con clic

Un clic o toque en el hero mientras se muestran los frames 1–10 activa un
scroll de 1,2 segundos hasta la posición del frame 30. Usa el renderizador
existente y conserva el scroll como fuente de progreso. La rueda, un gesto
táctil, el teclado, un cambio de tamaño o salir de la pestaña cancelan el
avance. Con movimiento reducido permanece desactivado. Los clics sobre
controles y enlaces, o después del frame 10, conservan su comportamiento.


## Publicación en el dominio

Esta copia se sirve en `https://www.necesitodisenos.com/portfolio`. El HTML
incluye `<base href="/portfolio/">` para que los recursos funcionen tanto con
como sin la barra final. Los patrones SVG usan la URL completa del documento.
Para probar esta copia, serví la raíz del repositorio y abrí `/portfolio/`.
La carpeta original de desarrollo sigue usando rutas relativas.
