# ATiempoEs — Radar Todo-en-Uno de Movilidad en España

**ATiempoEs** es una Progressive Web App (PWA) móvil-primera, local-first y sin backend costoso diseñada para el día a día en España, unificando en una única interfaz ultrarrápida:

- **En Vivo & Mapa (Radar Multimodal):** Leaflet.js con capas claras/oscuras (CartoDB Positron / Dark Matter + fallback OpenStreetMap), filtros instantáneos (`Todos`, `Cercanías / Tren`, `Metro`, `Bus`), vehículos en tiempo real interpolados suavemente sobre el trazado de cada línea y ficha de estación con cuentas atrás en vivo, andén/dársena y ocupación estimada.
- **Mis Paradas (Pantalla de 1 segundo):** Tarjetas Bento fijadas con los 3 próximos vehículos actualizados cada 15 segundos, **Widget Automático de Ida y Vuelta** (mañana vs. tarde) y **Alerta de Bajada / Transbordo** por vibración (`navigator.vibrate`) y timbre bitonal Web Audio 100% offline.
- **Alertas & Estado de la Red:** Incidencias oficiales y reportes colaborativos en 1 toque (*Tren parado*, *Retraso +10 min*, *Avería ascensor/escalera*, *Muy lleno*, *Control/Revisor*) con confirmaciones de viajeros y recálculo en vivo de las demoras.
- **Planificador Multi-Tramo & Tarifas:** Grafo multimodal que combina Cercanías + Metro + Bus + enlaces peatonales, con comparación de **Abono Recurrente**, **Tarjeta Transporte** y **Billete Sencillo**.
- **VíaLibre PRO (`js/licensing.js`):** Plan gratuito (hasta 3 paradas favoritas) y capa PRO (`8,99 €` pago único o `1,99 €/mes`, con activación demo y clave `ATPRO-2026-DEMO`) para favoritos ilimitados, descarga completa de redes 100% offline en `IndexedDB`, alertas inteligentes antes de salir, alarma de bajada y modo oscuro OLED sin banners.

## Redes incluidas desde el segundo 0
`Madrid`, `Barcelona`, `Bilbao / Euskadi`, `Valencia`, `Sevilla`, `Málaga`, `Zaragoza` y `Asturias`.

## Estructura modular (Zero-Build ES6)
```text
ATiempoEs/
├── index.html          # Shell semántico móvil-primero + navegación adaptativa
├── manifest.json       # Web App Manifest instalable (Android / iOS / Desktop)
├── sw.js               # Service Worker (Cache-First App Shell + Stale-While-Revalidate tiles/feeds)
├── vercel.json         # Cabeceras limpias para /sw.js y /manifest.json
├── css/styles.css      # Sistema Bento claro (#F8F9FA), grafito (#111315) y OLED (#000000)
├── icons/              # Icono vectorial SVG y PNGs 192px / 512px / maskable
└── js/
    ├── data-spain.js   # Catálogo de 8 redes reales de España (coordenadas, polilíneas, tarifas)
    ├── db.js           # Persistencia local-first (IndexedDB + localStorage)
    ├── gtfs-engine.js  # Salidas en vivo, ocupación y planificador multimodal con tarifas
    ├── live-feed.js    # Conexión GTFS-RT (Renfe/NAP) + interpolador posicional 60fps
    ├── map.js          # Controlador Leaflet con marcadores reutilizables y rutas
    ├── licensing.js    # Monetización VíaLibre PRO + packs offline en IndexedDB
    ├── favorites.js    # Tarjetas Ida/Vuelta y alarma de bajada Web Audio + vibración
    ├── ui.js           # Renderizado Bento, fichas y modales accesibles
    └── app.js          # Arranque, bucle 60fps, geolocalización opcional y SW
```

## Ejecución en local
```bash
cd ATiempoEs
python3 -m http.server 8765
```
Abre `http://localhost:8765` en el navegador.
