# ATiempoEs — Radar Todo-en-Uno de Movilidad en España

**App en vivo (GitHub Pages):** https://proyektow.github.io/ATiempoEs/

**ATiempoEs** es una Progressive Web App (PWA) móvil-primera, 100% local-first y sin backend costoso diseñada para el día a día en España, evolucionada al nivel de rapidez y claridad de líneas de **Garraio**:

- **Buscador Universal Instantáneo:** Barra omnicanal fija en `< 50 ms` con búsqueda difusa sin tildes por nombre de parada, código numérico (`Parada 1042`), líneas/operadores, direcciones en España (Nominatim OpenStreetMap), historial reciente en `localStorage` y botón **"Cerca"** con `watchPosition`.
- **Ficha de Línea & Termómetro Vertical de Paradas:** Selector **Sentido Ida / Sentido Vuelta** en 1 toque, halo luminoso y flechas direccionales SVG sobre el mapa, vehículos en vivo posicionados en su tramo exacto entre paradas, correspondencias clicables y horarios desplegables por parada.
- **Animación 60fps con SVG Direccionales:** Siluetas diferenciadas por modo (Bus vs Convoy Tren/Metro) con flecha de rumbo rotatoria (`computeBearing`), pulso luminoso de aproximación a estación (`< 120 m`), interpolación Lerp en `requestAnimationFrame` y tarjeta flotante viva con **"Seguir este vehículo"**.
- **Motor Híbrido GTFS-RT / OpenData + Caché IndexedDB (TTL 30 s):** Conectores preparados para Renfe GTFS-RT, EMT Madrid OpenData, TMB Barcelona, OpenData Euskadi / Moveuskadi y NAP MITMA, con fallback transparente sincronizado (`En vivo · GPS` vs `En vivo · Horario + Alertas`).
- **Mis Paradas & Alerta de Bajada:** Widget automático Ida/Vuelta, 3 próximos vehículos actualizados cada 15 s y timbre offline Web Audio + vibración (`navigator.vibrate`) 1 parada antes del destino.
- **Alertas & Planificador Multi-Tramo:** Reportes colaborativos en 1 toque que recalculan las demoras al instante y comparativa de **Abono Recurrente**, **Tarjeta Transporte** y **Billete Sencillo**.
- **VíaLibre PRO (`js/licensing.js`):** Plan gratuito (hasta 3 paradas favoritas) y capa PRO (`8,99 €` pago único o `1,99 €/mes`, activación demo o clave `ATPRO-2026-DEMO`) con favoritos ilimitados, descarga 100% offline de redes en `IndexedDB`, alertas inteligentes y modo oscuro OLED (`#000000`).

## Redes incluidas desde el segundo 0
- **Bilbao / Euskadi (red completa):** Renfe Cercanías `C1`, Euskotren `E1` y `E3` (L3/Txorierri), Metro Bilbao `L1` y `L2`, Tranvía de Bilbao `TRB`, Bilbobus `77` y `38`, Bizkaibus `A3247` (Loiu) y `A3414` (UPV Leioa), Tranvía de Vitoria-Gasteiz `TGV` y Dbus Donostia `D28`.
- **Madrid, Barcelona, Valencia, Sevilla, Málaga, Zaragoza y Asturias.**

## Estructura modular (Zero-Build ES6)
```text
ATiempoEs/
├── .nojekyll           # Publicación estática directa en GitHub Pages
├── index.html          # Shell semántico móvil-primero + Buscador y Tarjeta Vehículo
├── manifest.json       # Web App Manifest instalable (Android / iOS / Desktop)
├── sw.js               # Service Worker (Cache-First App Shell + Stale-While-Revalidate)
├── vercel.json         # Cabeceras limpias para /sw.js y /manifest.json
├── css/styles.css      # Sistema Bento claro (#F8F9FA), grafito (#111315) y OLED (#000000)
├── icons/              # Icono vectorial SVG y PNGs 192px / 512px / maskable
└── js/
    ├── data-spain.js   # Catálogo de 8 redes reales + red completa de Euskadi y códigos
    ├── db.js           # Persistencia local-first (IndexedDB + localStorage)
    ├── gtfs-engine.js  # Salidas, búsqueda difusa, Nominatim, termómetro y planificador
    ├── live-feed.js    # Conectores abiertos, caché TTL 30s e interpolador con telemetría
    ├── map.js          # Leaflet con marcadores SVG 60fps Lerp, halo de línea y seguimiento
    ├── licensing.js    # Monetización VíaLibre PRO + packs offline en IndexedDB
    ├── favorites.js    # Tarjetas Ida/Vuelta y alarma de bajada Web Audio + vibración
    ├── ui.js           # Buscador universal, termómetro vertical Garraio y modales
    └── app.js          # Arranque, geolocalización watchPosition, bucle 60fps y SW
```
