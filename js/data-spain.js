/**
 * Catálogo geográfico y operativo de redes de transporte público en España.
 * Coordenadas WGS84 reales, líneas Cercanías/Rodalies/AVE, Metro y Bus urbano/aeropuerto,
 * tarifas consorcio/estatales y feeds GTFS-RT públicos de referencia (NAP / Operadores).
 */

export const CITY_ORDER = [
  'madrid',
  'barcelona',
  'bilbao',
  'valencia',
  'sevilla',
  'malaga',
  'zaragoza',
  'asturias'
];

export const MODE_LABELS = {
  all: 'Todos',
  rail: 'Cercanías / Tren',
  metro: 'Metro',
  bus: 'Bus'
};

export const REPORT_TYPES = [
  {
    id: 'stopped',
    label: 'Tren parado',
    shortLabel: 'Parado',
    severity: 'major',
    delayMinutes: 14,
    icon: 'pause'
  },
  {
    id: 'delay10',
    label: 'Retraso +10 min',
    shortLabel: '+10 min',
    severity: 'minor',
    delayMinutes: 10,
    icon: 'clock'
  },
  {
    id: 'elevator',
    label: 'Avería ascensor/escalera',
    shortLabel: 'Ascensor',
    severity: 'minor',
    delayMinutes: 0,
    icon: 'wrench'
  },
  {
    id: 'crowded',
    label: 'Muy lleno',
    shortLabel: 'Muy lleno',
    severity: 'minor',
    delayMinutes: 2,
    icon: 'users'
  },
  {
    id: 'inspector',
    label: 'Control / Revisor',
    shortLabel: 'Control',
    severity: 'info',
    delayMinutes: 0,
    icon: 'shield'
  }
];

export const FARE_PROFILES = [
  {
    id: 'recurrente',
    name: 'Abono Recurrente',
    badge: '0 € Cercanías / Subvencionado',
    description: 'Cercanías/Rodalies gratuito con fianza; Metro y Bus con abono bonificado.'
  },
  {
    id: 'abono',
    name: 'Tarjeta Transporte',
    badge: 'Consorcio / T-Usual',
    description: 'Tarifa media prorrateada por viaje con tarjeta recargable o abono mensual.'
  },
  {
    id: 'sencillo',
    name: 'Billete Sencillo',
    badge: 'Pago puntual',
    description: 'Billete ordinario por operador sin bonificación multiviaje.'
  }
];

export const GTFS_RT_ENDPOINTS = {
  madrid: {
    provider: 'Renfe GTFS-RT + EMT Madrid OpenData (NAP)',
    vehiclePositionsUrl: 'https://gtfsrt.renfe.com/vehicle_positions.json',
    alertsUrl: 'https://gtfsrt.renfe.com/alerts.json',
    connectors: [
      { id: 'renfe-gtfsrt', name: 'Renfe GTFS-RT', url: 'https://gtfsrt.renfe.com/vehicle_positions.json', kind: 'gtfs-rt' },
      { id: 'emt-madrid', name: 'EMT Madrid OpenData', url: 'https://openapi.emtmadrid.es/v2/transport/busemtmad/stops/1/arrives/', kind: 'opendata' }
    ]
  },
  barcelona: {
    provider: 'Rodalies GTFS-RT + TMB Barcelona OpenData',
    vehiclePositionsUrl: 'https://gtfsrt.renfe.com/vehicle_positions.json',
    alertsUrl: 'https://gtfsrt.renfe.com/alerts.json',
    connectors: [
      { id: 'rodalies-rt', name: 'Renfe/Rodalies GTFS-RT', url: 'https://gtfsrt.renfe.com/vehicle_positions.json', kind: 'gtfs-rt' },
      { id: 'tmb-ibus', name: 'TMB Barcelona iBus', url: 'https://api.tmb.cat/v1/itransit/bus/lines', kind: 'opendata' }
    ]
  },
  bilbao: {
    provider: 'OpenData Euskadi / Moveuskadi SIRI + Renfe Bilbo',
    vehiclePositionsUrl: 'https://opendata.euskadi.eus/transport/moveuskadi/gtfs-rt/vehicle_positions.json',
    alertsUrl: 'https://gtfsrt.renfe.com/alerts.json',
    connectors: [
      { id: 'moveuskadi-rt', name: 'OpenData Euskadi / Moveuskadi', url: 'https://opendata.euskadi.eus/transport/moveuskadi/gtfs-rt/vehicle_positions.json', kind: 'gtfs-rt' },
      { id: 'renfe-bilbo', name: 'Renfe Cercanías Bilbo', url: 'https://gtfsrt.renfe.com/vehicle_positions.json', kind: 'gtfs-rt' }
    ]
  },
  valencia: {
    provider: 'ATMV / Metrovalencia / Renfe Valencia (NAP)',
    vehiclePositionsUrl: 'https://gtfsrt.renfe.com/vehicle_positions.json',
    alertsUrl: 'https://gtfsrt.renfe.com/alerts.json',
    connectors: [
      { id: 'renfe-vlc', name: 'Renfe GTFS-RT Valencia', url: 'https://gtfsrt.renfe.com/vehicle_positions.json', kind: 'gtfs-rt' }
    ]
  },
  sevilla: {
    provider: 'CTAS / TUSSAM / Renfe Sevilla (NAP)',
    vehiclePositionsUrl: 'https://gtfsrt.renfe.com/vehicle_positions.json',
    alertsUrl: 'https://gtfsrt.renfe.com/alerts.json',
    connectors: [
      { id: 'renfe-svq', name: 'Renfe GTFS-RT Sevilla', url: 'https://gtfsrt.renfe.com/vehicle_positions.json', kind: 'gtfs-rt' }
    ]
  },
  malaga: {
    provider: 'CTMAM / EMT Málaga / Renfe C1 (NAP)',
    vehiclePositionsUrl: 'https://gtfsrt.renfe.com/vehicle_positions.json',
    alertsUrl: 'https://gtfsrt.renfe.com/alerts.json',
    connectors: [
      { id: 'renfe-agp', name: 'Renfe GTFS-RT Málaga', url: 'https://gtfsrt.renfe.com/vehicle_positions.json', kind: 'gtfs-rt' }
    ]
  },
  zaragoza: {
    provider: 'CTAZ / Tranvía ZGZ / Avanza (NAP)',
    vehiclePositionsUrl: 'https://gtfsrt.renfe.com/vehicle_positions.json',
    alertsUrl: 'https://gtfsrt.renfe.com/alerts.json',
    connectors: [
      { id: 'renfe-zaz', name: 'Renfe GTFS-RT Zaragoza', url: 'https://gtfsrt.renfe.com/vehicle_positions.json', kind: 'gtfs-rt' }
    ]
  },
  asturias: {
    provider: 'CTA Asturias / Renfe Cercanías / TUA (NAP)',
    vehiclePositionsUrl: 'https://gtfsrt.renfe.com/vehicle_positions.json',
    alertsUrl: 'https://gtfsrt.renfe.com/alerts.json',
    connectors: [
      { id: 'renfe-ast', name: 'Renfe GTFS-RT Asturias', url: 'https://gtfsrt.renfe.com/vehicle_positions.json', kind: 'gtfs-rt' }
    ]
  }
};

export const SPAIN_NETWORKS = {
  madrid: {
    id: 'madrid',
    name: 'Madrid',
    region: 'Comunidad de Madrid · CRTM',
    center: [40.425, -3.694],
    zoom: 12,
    fareMatrix: {
      recurrente: { rail: 0.0, metro: 0.52, bus: 0.52, ld: 18.5 },
      abono: { rail: 0.78, metro: 0.65, bus: 0.65, ld: 24.0 },
      sencillo: { rail: 1.7, metro: 2.0, bus: 1.5, ld: 42.0 }
    },
    stops: [
      {
        id: 'mad-atocha',
        code: '1001',
        name: 'Atocha Cercanías',
        lat: 40.4065,
        lng: -3.6896,
        modes: ['rail', 'metro', 'bus'],
        zone: 'A',
        hub: true,
        platforms: { 'C-3': 'Vías 3-4', 'C-1': 'Vías 6-7', AVE: 'Planta 1 · Vía 8', L1: 'Andén 1', '27': 'Dársena B' }
      },
      {
        id: 'mad-sol',
        code: '1002',
        name: 'Sol',
        lat: 40.4169,
        lng: -3.7035,
        modes: ['rail', 'metro', 'bus'],
        zone: 'A',
        hub: true,
        platforms: { 'C-3': 'Vía 1-2', L1: 'Andén 2', '34': 'Parada Jacinto Benavente' }
      },
      {
        id: 'mad-nmin',
        code: '1003',
        name: 'Nuevos Ministerios',
        lat: 40.4463,
        lng: -3.6921,
        modes: ['rail', 'metro', 'bus'],
        zone: 'A',
        hub: true,
        platforms: { 'C-3': 'Vía 4', 'C-1': 'Vía 6', L6: 'Andén Circular', '27': 'Paseo Castellana 67' }
      },
      {
        id: 'mad-chamartin',
        code: '1004',
        name: 'Chamartín Clara Campoamor',
        lat: 40.4721,
        lng: -3.6824,
        modes: ['rail'],
        zone: 'A',
        hub: true,
        platforms: { 'C-3': 'Vía 7', 'C-1': 'Vía 9' }
      },
      {
        id: 'mad-ppio',
        code: '1005',
        name: 'Príncipe Pío',
        lat: 40.421,
        lng: -3.7204,
        modes: ['rail', 'metro'],
        zone: 'A',
        hub: true,
        platforms: { 'C-1': 'Vía 2', L6: 'Andén 1' }
      },
      {
        id: 'mad-recoletos',
        code: '1006',
        name: 'Recoletos',
        lat: 40.4224,
        lng: -3.6914,
        modes: ['rail'],
        zone: 'A',
        hub: false,
        platforms: { 'C-1': 'Vía 1-2' }
      },
      {
        id: 'mad-t4',
        code: '1007',
        name: 'Aeropuerto T4',
        lat: 40.4914,
        lng: -3.5936,
        modes: ['rail'],
        zone: 'B1',
        hub: true,
        platforms: { 'C-1': 'Vía 1' }
      },
      {
        id: 'mad-villaverde',
        code: '1008',
        name: 'Villaverde Alto / Aranjuez',
        lat: 40.3419,
        lng: -3.7105,
        modes: ['rail'],
        zone: 'A',
        hub: false,
        platforms: { 'C-3': 'Vía 2' }
      },
      {
        id: 'mad-pcastilla',
        code: '1009',
        name: 'Plaza de Castilla',
        lat: 40.4669,
        lng: -3.6891,
        modes: ['metro', 'bus'],
        zone: 'A',
        hub: true,
        platforms: { L1: 'Andén Norte', '27': 'Intercambiador Dársena 1' }
      },
      {
        id: 'mad-ccaminos',
        code: '1010',
        name: 'Cuatro Caminos',
        lat: 40.4468,
        lng: -3.7037,
        modes: ['metro'],
        zone: 'A',
        hub: true,
        platforms: { L1: 'Andén 1', L6: 'Andén Profundo' }
      },
      {
        id: 'mad-pacifico',
        code: '1011',
        name: 'Pacífico',
        lat: 40.4014,
        lng: -3.6752,
        modes: ['metro'],
        zone: 'A',
        hub: true,
        platforms: { L1: 'Andén 2', L6: 'Andén 1' }
      },
      {
        id: 'mad-moncloa',
        code: '1012',
        name: 'Moncloa',
        lat: 40.4347,
        lng: -3.7195,
        modes: ['metro'],
        zone: 'A',
        hub: true,
        platforms: { L6: 'Andén Circular' }
      },
      {
        id: 'mad-malvaro',
        code: '1013',
        name: 'Méndez Álvaro',
        lat: 40.3963,
        lng: -3.6774,
        modes: ['metro'],
        zone: 'A',
        hub: false,
        platforms: { L6: 'Andén 2' }
      },
      {
        id: 'mad-avamerca',
        code: '1014',
        name: 'Avenida de América',
        lat: 40.4384,
        lng: -3.6766,
        modes: ['metro'],
        zone: 'A',
        hub: true,
        platforms: { L6: 'Andén Circular' }
      },
      {
        id: 'mad-embajadores',
        code: '1015',
        name: 'Embajadores',
        lat: 40.405,
        lng: -3.7027,
        modes: ['bus'],
        zone: 'A',
        hub: true,
        platforms: { '27': 'Glorieta Poste 1', '34': 'Ronda Valencia' }
      },
      {
        id: 'mad-cibeles',
        code: '1016',
        name: 'Plaza de Cibeles',
        lat: 40.4193,
        lng: -3.6931,
        modes: ['bus'],
        zone: 'A',
        hub: true,
        platforms: { '27': 'Paseo del Prado', '34': 'Cabecera Cibeles' }
      },
      {
        id: 'mad-mvadillo',
        code: '1017',
        name: 'Marqués de Vadillo',
        lat: 40.3982,
        lng: -3.7166,
        modes: ['bus'],
        zone: 'A',
        hub: false,
        platforms: { '34': 'Glorieta Antonio López' }
      },
      {
        id: 'mad-ave-corredor',
        code: '1099',
        name: 'Corredor AVE Zaragoza · Barcelona',
        lat: 40.3835,
        lng: -3.5952,
        modes: ['rail'],
        zone: 'LD',
        hub: false,
        platforms: { AVE: 'Línea Alta Velocidad' }
      }
    ],
    lines: [
      {
        id: 'mad-c3',
        code: 'C-3',
        name: 'Aranjuez — Atocha — Sol — Chamartín',
        mode: 'rail',
        tag: 'Cercanías',
        operator: 'Renfe Cercanías',
        color: '#C8102E',
        textColor: '#FFFFFF',
        headwayPeakMin: 8,
        headwayOffPeakMin: 14,
        travelMinutes: 26,
        stops: ['mad-villaverde', 'mad-atocha', 'mad-sol', 'mad-nmin', 'mad-chamartin'],
        polyline: [
          [40.3419, -3.7105],
          [40.378, -3.698],
          [40.4065, -3.6896],
          [40.4169, -3.7035],
          [40.4463, -3.6921],
          [40.4721, -3.6824]
        ]
      },
      {
        id: 'mad-c1',
        code: 'C-1',
        name: 'Príncipe Pío — Atocha — Chamartín — Aeropuerto T4',
        mode: 'rail',
        tag: 'Cercanías',
        operator: 'Renfe Cercanías',
        color: '#009CDE',
        textColor: '#FFFFFF',
        headwayPeakMin: 12,
        headwayOffPeakMin: 20,
        travelMinutes: 34,
        stops: ['mad-ppio', 'mad-atocha', 'mad-recoletos', 'mad-nmin', 'mad-chamartin', 'mad-t4'],
        polyline: [
          [40.421, -3.7204],
          [40.4065, -3.6896],
          [40.4224, -3.6914],
          [40.4463, -3.6921],
          [40.4721, -3.6824],
          [40.4865, -3.642],
          [40.4914, -3.5936]
        ]
      },
      {
        id: 'mad-ave',
        code: 'AVE',
        name: 'Madrid Atocha — Zaragoza — Barcelona Sants',
        mode: 'rail',
        tag: 'Larga Distancia',
        operator: 'Renfe AVE',
        color: '#9B1C31',
        textColor: '#FFFFFF',
        headwayPeakMin: 30,
        headwayOffPeakMin: 45,
        travelMinutes: 18,
        longDistance: true,
        stops: ['mad-atocha', 'mad-ave-corredor'],
        polyline: [
          [40.4065, -3.6896],
          [40.395, -3.645],
          [40.3835, -3.5952]
        ]
      },
      {
        id: 'mad-l1',
        code: 'L1',
        name: 'Plaza de Castilla — Sol — Atocha — Pacífico',
        mode: 'metro',
        tag: 'Metro',
        operator: 'Metro de Madrid',
        color: '#0EA5E9',
        textColor: '#FFFFFF',
        headwayPeakMin: 4,
        headwayOffPeakMin: 7,
        travelMinutes: 22,
        stops: ['mad-pcastilla', 'mad-ccaminos', 'mad-sol', 'mad-atocha', 'mad-pacifico'],
        polyline: [
          [40.4669, -3.6891],
          [40.4468, -3.7037],
          [40.4169, -3.7035],
          [40.4065, -3.6896],
          [40.4014, -3.6752]
        ]
      },
      {
        id: 'mad-l6',
        code: 'L6',
        name: 'Circular · Moncloa — Príncipe Pío — Pacífico — N. Ministerios',
        mode: 'metro',
        tag: 'Metro Circular',
        operator: 'Metro de Madrid',
        color: '#475569',
        textColor: '#FFFFFF',
        headwayPeakMin: 4,
        headwayOffPeakMin: 6,
        travelMinutes: 28,
        stops: [
          'mad-nmin',
          'mad-ccaminos',
          'mad-moncloa',
          'mad-ppio',
          'mad-malvaro',
          'mad-pacifico',
          'mad-avamerca'
        ],
        polyline: [
          [40.4463, -3.6921],
          [40.4468, -3.7037],
          [40.4347, -3.7195],
          [40.421, -3.7204],
          [40.3963, -3.6774],
          [40.4014, -3.6752],
          [40.4384, -3.6766],
          [40.4463, -3.6921]
        ]
      },
      {
        id: 'mad-27',
        code: '27',
        name: 'Embajadores — Atocha — Cibeles — Plaza Castilla',
        mode: 'bus',
        tag: 'EMT Bus',
        operator: 'EMT Madrid',
        color: '#2563EB',
        textColor: '#FFFFFF',
        headwayPeakMin: 6,
        headwayOffPeakMin: 10,
        travelMinutes: 26,
        stops: ['mad-embajadores', 'mad-atocha', 'mad-cibeles', 'mad-nmin', 'mad-pcastilla'],
        polyline: [
          [40.405, -3.7027],
          [40.4065, -3.6896],
          [40.4193, -3.6931],
          [40.4463, -3.6921],
          [40.4669, -3.6891]
        ]
      },
      {
        id: 'mad-34',
        code: '34',
        name: 'Cibeles — Sol — Embajadores — Marqués de Vadillo',
        mode: 'bus',
        tag: 'EMT Bus',
        operator: 'EMT Madrid',
        color: '#0284C7',
        textColor: '#FFFFFF',
        headwayPeakMin: 8,
        headwayOffPeakMin: 12,
        travelMinutes: 20,
        stops: ['mad-cibeles', 'mad-sol', 'mad-embajadores', 'mad-mvadillo'],
        polyline: [
          [40.4193, -3.6931],
          [40.4169, -3.7035],
          [40.405, -3.7027],
          [40.3982, -3.7166]
        ]
      }
    ],
    defaultFavorites: [
      {
        id: 'fav-mad-commute',
        type: 'commute',
        label: 'Casa → Trabajo (Atocha → N. Ministerios)',
        stopId: 'mad-atocha',
        destStopId: 'mad-nmin',
        lineId: 'mad-c3',
        scheduleSlot: 'morning',
        cityId: 'madrid'
      },
      {
        id: 'fav-mad-sol',
        type: 'stop',
        label: 'Sol · Intercambiador',
        stopId: 'mad-sol',
        scheduleSlot: 'evening',
        cityId: 'madrid'
      },
      {
        id: 'fav-mad-cibeles',
        type: 'stop',
        label: 'Parada Bus Centro (Cibeles)',
        stopId: 'mad-cibeles',
        scheduleSlot: 'evening',
        cityId: 'madrid'
      }
    ],
    seedAlerts: [
      {
        id: 'rep-mad-1',
        cityId: 'madrid',
        lineId: 'mad-c3',
        lineCode: 'C-3',
        stopId: 'mad-sol',
        stopName: 'Sol',
        typeId: 'delay10',
        title: 'Demora de 7–10 min en túnel de Sol sentido Chamartín',
        description: 'Aviso oficial Adif/Renfe por regulación de tráfico en cabecera Atocha.',
        source: 'official',
        severity: 'minor',
        delayMinutes: 8,
        confirmations: 24,
        minutesAgo: 9
      },
      {
        id: 'rep-mad-2',
        cityId: 'madrid',
        lineId: 'mad-l1',
        lineCode: 'L1',
        stopId: 'mad-atocha',
        stopName: 'Atocha Cercanías',
        typeId: 'crowded',
        title: 'Andén L1 muy lleno en enlace Cercanías',
        description: 'Trenes completos en tramo Atocha–Sol; siguiente unidad en 3 min.',
        source: 'crowd',
        severity: 'minor',
        delayMinutes: 2,
        confirmations: 15,
        minutesAgo: 6
      }
    ]
  },

  barcelona: {
    id: 'barcelona',
    name: 'Barcelona',
    region: 'Àrea Metropolitana · ATM',
    center: [41.3875, 2.164],
    zoom: 12,
    fareMatrix: {
      recurrente: { rail: 0.0, metro: 0.55, bus: 0.55, ld: 19.0 },
      abono: { rail: 0.85, metro: 0.72, bus: 0.72, ld: 26.0 },
      sencillo: { rail: 2.55, metro: 2.55, bus: 2.55, ld: 44.0 }
    },
    stops: [
      {
        id: 'bcn-sants',
        code: '2001',
        name: 'Barcelona-Sants',
        lat: 41.379,
        lng: 2.1401,
        modes: ['rail', 'metro'],
        zone: '1',
        hub: true,
        platforms: { R2: 'Via 9', R1: 'Via 7', AVE: 'Via 4 · Alta Velocitat', L3: 'Andana 1' }
      },
      {
        id: 'bcn-aeroport',
        code: '2002',
        name: 'Aeroport T2',
        lat: 41.3042,
        lng: 2.0731,
        modes: ['rail'],
        zone: '4',
        hub: true,
        platforms: { R2: 'Via 1' }
      },
      {
        id: 'bcn-pgracia',
        code: '2003',
        name: 'Passeig de Gràcia',
        lat: 41.3917,
        lng: 2.1651,
        modes: ['rail', 'metro', 'bus'],
        zone: '1',
        hub: true,
        platforms: { R2: 'Via 2', L3: 'Andana 2', V15: 'Pg. de Gràcia - Aragó' }
      },
      {
        id: 'bcn-clot',
        code: '2004',
        name: 'El Clot-Aragó',
        lat: 41.409,
        lng: 2.1872,
        modes: ['rail', 'metro'],
        zone: '1',
        hub: true,
        platforms: { R2: 'Via 1', R1: 'Via 2', L1: 'Andana 1' }
      },
      {
        id: 'bcn-catalunya',
        code: '2005',
        name: 'Plaça Catalunya',
        lat: 41.387,
        lng: 2.17,
        modes: ['rail', 'metro', 'bus'],
        zone: '1',
        hub: true,
        platforms: { R1: 'Via 2', L1: 'Andana 1', L3: 'Andana 2', V15: 'Ronda Sant Pere' }
      },
      {
        id: 'bcn-arctriomf',
        code: '2006',
        name: 'Arc de Triomf',
        lat: 41.3913,
        lng: 2.1806,
        modes: ['rail'],
        zone: '1',
        hub: false,
        platforms: { R1: 'Via 1' }
      },
      {
        id: 'bcn-badalona',
        code: '2007',
        name: 'Badalona',
        lat: 41.448,
        lng: 2.2484,
        modes: ['rail'],
        zone: '1',
        hub: false,
        platforms: { R1: 'Via 1' }
      },
      {
        id: 'bcn-espanya',
        code: '2008',
        name: 'Plaça Espanya',
        lat: 41.375,
        lng: 2.1492,
        modes: ['metro', 'bus'],
        zone: '1',
        hub: true,
        platforms: { L1: 'Andana 1', L3: 'Andana 2', H12: 'Gran Via - Pl. Espanya' }
      },
      {
        id: 'bcn-universitat',
        code: '2009',
        name: 'Universitat',
        lat: 41.3855,
        lng: 2.1636,
        modes: ['metro', 'bus'],
        zone: '1',
        hub: true,
        platforms: { L1: 'Andana 2', H12: 'Gran Via - Balmes' }
      },
      {
        id: 'bcn-glories',
        code: '2010',
        name: 'Glòries',
        lat: 41.4033,
        lng: 2.187,
        modes: ['metro', 'bus'],
        zone: '1',
        hub: true,
        platforms: { L1: 'Andana 1', H12: 'Gran Via - Badajoz' }
      },
      {
        id: 'bcn-liceu',
        code: '2011',
        name: 'Liceu',
        lat: 41.3812,
        lng: 2.1734,
        modes: ['metro'],
        zone: '1',
        hub: false,
        platforms: { L3: 'Andana 1' }
      },
      {
        id: 'bcn-diagonal',
        code: '2012',
        name: 'Diagonal',
        lat: 41.3958,
        lng: 2.1618,
        modes: ['metro', 'bus'],
        zone: '1',
        hub: true,
        platforms: { L3: 'Andana 2', V15: 'Via Augusta - Diagonal' }
      },
      {
        id: 'bcn-tetuan',
        code: '2013',
        name: 'Tetuan',
        lat: 41.3948,
        lng: 2.1753,
        modes: ['bus'],
        zone: '1',
        hub: false,
        platforms: { H12: 'Gran Via - Pg. Sant Joan' }
      },
      {
        id: 'bcn-barceloneta',
        code: '2014',
        name: 'Barceloneta · Passeig Joan de Borbó',
        lat: 41.3806,
        lng: 2.1856,
        modes: ['bus'],
        zone: '1',
        hub: false,
        platforms: { V15: 'Pg. Joan de Borbó' }
      },
      {
        id: 'bcn-ave-corredor',
        code: '2099',
        name: 'Corredor AVE Camp de Tarragona · Madrid',
        lat: 41.348,
        lng: 2.049,
        modes: ['rail'],
        zone: 'LD',
        hub: false,
        platforms: { AVE: 'Línia Alta Velocitat' }
      }
    ],
    lines: [
      {
        id: 'bcn-r2',
        code: 'R2',
        name: 'Aeroport T2 — Sants — Passeig de Gràcia — El Clot',
        mode: 'rail',
        tag: 'Rodalies',
        operator: 'Rodalies de Catalunya',
        color: '#16A34A',
        textColor: '#FFFFFF',
        headwayPeakMin: 15,
        headwayOffPeakMin: 22,
        travelMinutes: 27,
        stops: ['bcn-aeroport', 'bcn-sants', 'bcn-pgracia', 'bcn-clot'],
        polyline: [
          [41.3042, 2.0731],
          [41.345, 2.104],
          [41.379, 2.1401],
          [41.3917, 2.1651],
          [41.409, 2.1872]
        ]
      },
      {
        id: 'bcn-r1',
        code: 'R1',
        name: 'Sants — Plaça Catalunya — Arc de Triomf — Badalona',
        mode: 'rail',
        tag: 'Rodalies',
        operator: 'Rodalies de Catalunya',
        color: '#0284C7',
        textColor: '#FFFFFF',
        headwayPeakMin: 8,
        headwayOffPeakMin: 14,
        travelMinutes: 24,
        stops: ['bcn-sants', 'bcn-catalunya', 'bcn-arctriomf', 'bcn-clot', 'bcn-badalona'],
        polyline: [
          [41.379, 2.1401],
          [41.387, 2.17],
          [41.3913, 2.1806],
          [41.409, 2.1872],
          [41.448, 2.2484]
        ]
      },
      {
        id: 'bcn-ave',
        code: 'AVE',
        name: 'Barcelona Sants — Zaragoza — Madrid Atocha',
        mode: 'rail',
        tag: 'Larga Distancia',
        operator: 'Renfe AVE',
        color: '#9B1C31',
        textColor: '#FFFFFF',
        headwayPeakMin: 30,
        headwayOffPeakMin: 45,
        travelMinutes: 16,
        longDistance: true,
        stops: ['bcn-sants', 'bcn-ave-corredor'],
        polyline: [
          [41.379, 2.1401],
          [41.363, 2.095],
          [41.348, 2.049]
        ]
      },
      {
        id: 'bcn-l1',
        code: 'L1',
        name: 'Espanya — Universitat — Catalunya — Glòries — El Clot',
        mode: 'metro',
        tag: 'Metro TMB',
        operator: 'TMB Metro',
        color: '#DC2626',
        textColor: '#FFFFFF',
        headwayPeakMin: 3,
        headwayOffPeakMin: 6,
        travelMinutes: 16,
        stops: ['bcn-espanya', 'bcn-universitat', 'bcn-catalunya', 'bcn-glories', 'bcn-clot'],
        polyline: [
          [41.375, 2.1492],
          [41.3855, 2.1636],
          [41.387, 2.17],
          [41.4033, 2.187],
          [41.409, 2.1872]
        ]
      },
      {
        id: 'bcn-l3',
        code: 'L3',
        name: 'Sants Estació — Espanya — Liceu — Catalunya — Diagonal',
        mode: 'metro',
        tag: 'Metro TMB',
        operator: 'TMB Metro',
        color: '#15803D',
        textColor: '#FFFFFF',
        headwayPeakMin: 4,
        headwayOffPeakMin: 6,
        travelMinutes: 18,
        stops: [
          'bcn-sants',
          'bcn-espanya',
          'bcn-liceu',
          'bcn-catalunya',
          'bcn-pgracia',
          'bcn-diagonal'
        ],
        polyline: [
          [41.379, 2.1401],
          [41.375, 2.1492],
          [41.3812, 2.1734],
          [41.387, 2.17],
          [41.3917, 2.1651],
          [41.3958, 2.1618]
        ]
      },
      {
        id: 'bcn-h12',
        code: 'H12',
        name: 'Plaça Espanya — Gran Via — Tetuan — Glòries',
        mode: 'bus',
        tag: 'Bus TMB',
        operator: 'TMB Bus',
        color: '#D97706',
        textColor: '#FFFFFF',
        headwayPeakMin: 7,
        headwayOffPeakMin: 11,
        travelMinutes: 21,
        stops: ['bcn-espanya', 'bcn-universitat', 'bcn-tetuan', 'bcn-glories'],
        polyline: [
          [41.375, 2.1492],
          [41.3855, 2.1636],
          [41.3948, 2.1753],
          [41.4033, 2.187]
        ]
      },
      {
        id: 'bcn-v15',
        code: 'V15',
        name: 'Barceloneta — Catalunya — Passeig de Gràcia — Diagonal',
        mode: 'bus',
        tag: 'Bus TMB',
        operator: 'TMB Bus',
        color: '#0D9488',
        textColor: '#FFFFFF',
        headwayPeakMin: 8,
        headwayOffPeakMin: 12,
        travelMinutes: 19,
        stops: ['bcn-barceloneta', 'bcn-catalunya', 'bcn-pgracia', 'bcn-diagonal'],
        polyline: [
          [41.3806, 2.1856],
          [41.387, 2.17],
          [41.3917, 2.1651],
          [41.3958, 2.1618]
        ]
      }
    ],
    defaultFavorites: [
      {
        id: 'fav-bcn-commute',
        type: 'commute',
        label: 'Casa → Trabajo (Sants → Pg. Gràcia)',
        stopId: 'bcn-sants',
        destStopId: 'bcn-pgracia',
        lineId: 'bcn-r2',
        scheduleSlot: 'morning',
        cityId: 'barcelona'
      },
      {
        id: 'fav-bcn-cat',
        type: 'stop',
        label: 'Plaça Catalunya',
        stopId: 'bcn-catalunya',
        scheduleSlot: 'evening',
        cityId: 'barcelona'
      },
      {
        id: 'fav-bcn-esp',
        type: 'stop',
        label: 'Plaça Espanya',
        stopId: 'bcn-espanya',
        scheduleSlot: 'evening',
        cityId: 'barcelona'
      }
    ],
    seedAlerts: [
      {
        id: 'rep-bcn-1',
        cityId: 'barcelona',
        lineId: 'bcn-r2',
        lineCode: 'R2',
        stopId: 'bcn-sants',
        stopName: 'Barcelona-Sants',
        typeId: 'delay10',
        title: 'Circulación lenta R2 Nord/Sud por limitación en Sants',
        description: 'Retrasos puntuales de 6–9 minutos hacia Aeroport T2 y El Clot.',
        source: 'official',
        severity: 'minor',
        delayMinutes: 8,
        confirmations: 19,
        minutesAgo: 11
      },
      {
        id: 'rep-bcn-2',
        cityId: 'barcelona',
        lineId: 'bcn-l1',
        lineCode: 'L1',
        stopId: 'bcn-catalunya',
        stopName: 'Plaça Catalunya',
        typeId: 'elevator',
        title: 'Ascensor vestíbulo Rambla fuera de servicio',
        description: 'Acceso PMR operativo por ascensor Ronda Universitat.',
        source: 'crowd',
        severity: 'minor',
        delayMinutes: 0,
        confirmations: 9,
        minutesAgo: 18
      }
    ]
  },

  bilbao: {
    id: 'bilbao',
    name: 'Bilbao / Euskadi',
    region: 'Euskadi · Barik / Mugi / BAT',
    center: [43.268, -2.936],
    zoom: 12,
    fareMatrix: {
      recurrente: { rail: 0.0, metro: 0.48, bus: 0.48, ld: 16.0 },
      abono: { rail: 0.72, metro: 0.62, bus: 0.62, ld: 20.0 },
      sencillo: { rail: 1.9, metro: 1.95, bus: 1.5, ld: 28.0 }
    },
    stops: [
      {
        id: 'bio-abando',
        code: '1042',
        name: 'Estación Abando Indalecio Prieto',
        lat: 43.2602,
        lng: -2.9277,
        modes: ['rail', 'metro', 'bus'],
        zone: '1',
        hub: true,
        platforms: { C1: 'Vía 4', L1: 'Andén 1', L2: 'Andén 2', TRB: 'Andén Tranvía', '77': 'Plaza Circular', '38': 'Hurtado Amézaga 2' }
      },
      {
        id: 'bio-zabalburu',
        code: '3002',
        name: 'Zabalburu',
        lat: 43.2571,
        lng: -2.9333,
        modes: ['rail', 'bus'],
        zone: '1',
        hub: false,
        platforms: { C1: 'Vía 1', '77': 'Hurtado Amézaga' }
      },
      {
        id: 'bio-olabeaga',
        code: '3003',
        name: 'Olabeaga',
        lat: 43.2662,
        lng: -2.9562,
        modes: ['rail'],
        zone: '1',
        hub: false,
        platforms: { C1: 'Vía 2' }
      },
      {
        id: 'bio-barakaldo',
        code: '3004',
        name: 'Barakaldo',
        lat: 43.2974,
        lng: -2.9873,
        modes: ['rail', 'metro'],
        zone: '2',
        hub: true,
        platforms: { C1: 'Vía 1', L2: 'Andén 1' }
      },
      {
        id: 'bio-santurtzi',
        code: '3005',
        name: 'Santurtzi',
        lat: 43.3292,
        lng: -3.032,
        modes: ['rail'],
        zone: '2',
        hub: false,
        platforms: { C1: 'Vía 1' }
      },
      {
        id: 'bio-matiko',
        code: '3006',
        name: 'Matiko',
        lat: 43.2683,
        lng: -2.9255,
        modes: ['rail'],
        zone: '1',
        hub: true,
        platforms: { E1: 'Andén 1', E3: 'Andén 2' }
      },
      {
        id: 'bio-cascoviejo',
        code: '3007',
        name: 'Zazpikaleak / Casco Viejo',
        lat: 43.2598,
        lng: -2.9219,
        modes: ['rail', 'metro'],
        zone: '1',
        hub: true,
        platforms: { E1: 'Vía Euskotren', E3: 'Vía L3', L1: 'Andén 1', L2: 'Andén 2', TRB: 'Arriaga' }
      },
      {
        id: 'bio-bolueta',
        code: '3008',
        name: 'Bolueta',
        lat: 43.2464,
        lng: -2.9056,
        modes: ['rail', 'metro'],
        zone: '1',
        hub: true,
        platforms: { E1: 'Vía 2', L1: 'Andén 1', L2: 'Andén 2' }
      },
      {
        id: 'bio-etxebarri',
        code: '3009',
        name: 'Etxebarri / Kukullaga',
        lat: 43.2443,
        lng: -2.8935,
        modes: ['rail', 'metro'],
        zone: '2',
        hub: true,
        platforms: { E1: 'Vía 1', E3: 'Vía 2', L1: 'Andén Único' }
      },
      {
        id: 'bio-durango',
        code: '3010',
        name: 'Galdakao / Corredor Durango',
        lat: 43.2314,
        lng: -2.8435,
        modes: ['rail'],
        zone: '3',
        hub: false,
        platforms: { E1: 'Vía 1' }
      },
      {
        id: 'bio-moyua',
        code: '3011',
        name: 'Moyua',
        lat: 43.2627,
        lng: -2.9351,
        modes: ['metro', 'bus'],
        zone: '1',
        hub: true,
        platforms: { L1: 'Andén 1', L2: 'Andén 2', A3247: 'Alameda Recalde 14', A3414: 'Gran Vía 42', '38': 'Elcano 16' }
      },
      {
        id: 'bio-indautxu',
        code: '3012',
        name: 'Indautxu',
        lat: 43.2608,
        lng: -2.9412,
        modes: ['metro', 'bus'],
        zone: '1',
        hub: true,
        platforms: { L1: 'Andén 1', '38': 'Urquijo 68' }
      },
      {
        id: 'bio-sanmames',
        code: '3013',
        name: 'San Mamés Intermodal',
        lat: 43.2621,
        lng: -2.9486,
        modes: ['metro', 'bus'],
        zone: '1',
        hub: true,
        platforms: { L1: 'Andén 1', L2: 'Andén 2', TRB: 'Sabino Arana', A3247: 'Intermodal Dársena 12', A3414: 'Luis Briñas' }
      },
      {
        id: 'bio-deusto',
        code: '3014',
        name: 'Deusto',
        lat: 43.2718,
        lng: -2.9495,
        modes: ['metro', 'bus'],
        zone: '1',
        hub: true,
        platforms: { L1: 'Andén 1', '77': 'Av. Lehendakari Aguirre' }
      },
      {
        id: 'bio-areeta',
        code: '3015',
        name: 'Areeta',
        lat: 43.3257,
        lng: -3.0099,
        modes: ['metro', 'bus'],
        zone: '2',
        hub: true,
        platforms: { L1: 'Andén 1', A3414: 'Las Arenas / Puente Bizkaia' }
      },
      {
        id: 'bio-loiu',
        code: '3016',
        name: 'Aeropuerto de Bilbao (Loiu)',
        lat: 43.3011,
        lng: -2.9106,
        modes: ['bus'],
        zone: '2',
        hub: true,
        platforms: { A3247: 'Salidas Terminal' }
      },
      {
        id: 'bio-ayuntamiento',
        code: '3017',
        name: 'Ayuntamiento / Udaletxea',
        lat: 43.2637,
        lng: -2.9234,
        modes: ['bus'],
        zone: '1',
        hub: true,
        platforms: { '77': 'Plaza Ernesto Erkoreka', '38': 'Sendeja 5' }
      },
      {
        id: 'bio-atxuri',
        code: '3018',
        name: 'Atxuri',
        lat: 43.2537,
        lng: -2.9222,
        modes: ['metro'],
        zone: '1',
        hub: false,
        platforms: { TRB: 'Cabecera Tranvía' }
      },
      {
        id: 'bio-guggenheim',
        code: '3019',
        name: 'Guggenheim / Abandoibarra',
        lat: 43.2676,
        lng: -2.9345,
        modes: ['metro'],
        zone: '1',
        hub: false,
        platforms: { TRB: 'Andén Único' }
      },
      {
        id: 'bio-lacasilla',
        code: '3020',
        name: 'La Casilla / Basurto',
        lat: 43.2568,
        lng: -2.9442,
        modes: ['metro', 'bus'],
        zone: '1',
        hub: true,
        platforms: { TRB: 'Cabecera La Casilla', '38': 'Autonomía 50' }
      },
      {
        id: 'bio-txurdinaga',
        code: '3021',
        name: 'Txurdinaga',
        lat: 43.2564,
        lng: -2.9061,
        modes: ['rail', 'bus'],
        zone: '1',
        hub: true,
        platforms: { E3: 'Andén L3', '38': 'Av. Gabriel Aresti' }
      },
      {
        id: 'bio-sondika',
        code: '3022',
        name: 'Sondika · Txorierri',
        lat: 43.2977,
        lng: -2.9224,
        modes: ['rail'],
        zone: '2',
        hub: false,
        platforms: { E3: 'Vía 1' }
      },
      {
        id: 'bio-leioa-upv',
        code: '3023',
        name: 'Campus Leioa UPV/EHU',
        lat: 43.3315,
        lng: -2.9685,
        modes: ['bus'],
        zone: '2',
        hub: false,
        platforms: { A3414: 'Rectorado' }
      },
      {
        id: 'vit-angulema',
        code: '4001',
        name: 'Vitoria · Angulema',
        lat: 42.8439,
        lng: -2.6689,
        modes: ['metro'],
        zone: 'Vitoria',
        remoteZone: true,
        hub: true,
        platforms: { TGV: 'Cabecera Sur' }
      },
      {
        id: 'vit-parlamento',
        code: '4002',
        name: 'Vitoria · Parlamento / Legebiltzarra',
        lat: 42.8466,
        lng: -2.6736,
        modes: ['metro'],
        zone: 'Vitoria',
        remoteZone: true,
        hub: false,
        platforms: { TGV: 'Andén Centro' }
      },
      {
        id: 'vit-lakua',
        code: '4003',
        name: 'Vitoria · Lakua / Ibaiondo',
        lat: 42.8634,
        lng: -2.6838,
        modes: ['metro'],
        zone: 'Vitoria',
        remoteZone: true,
        hub: false,
        platforms: { TGV: 'Cabecera Norte' }
      },
      {
        id: 'don-boulevard',
        code: '5001',
        name: 'Donostia · Boulevard',
        lat: 43.322,
        lng: -1.9842,
        modes: ['bus'],
        zone: 'Donostia',
        remoteZone: true,
        hub: true,
        platforms: { D28: 'Poste Dbus 28' }
      },
      {
        id: 'don-anoeta',
        code: '5002',
        name: 'Donostia · Anoeta / Amara',
        lat: 43.3028,
        lng: -1.9746,
        modes: ['bus'],
        zone: 'Donostia',
        remoteZone: true,
        hub: false,
        platforms: { D28: 'Av. Madrid' }
      },
      {
        id: 'don-hospitales',
        code: '5003',
        name: 'Donostia · Ospitaleak / Hospitales',
        lat: 43.2923,
        lng: -1.9701,
        modes: ['bus'],
        zone: 'Donostia',
        remoteZone: true,
        hub: false,
        platforms: { D28: 'Cabecera Ospitaleak' }
      }
    ],
    lines: [
      {
        id: 'bio-c1',
        code: 'C1',
        name: 'Abando — Zabalburu — Barakaldo — Santurtzi',
        mode: 'rail',
        tag: 'Cercanías',
        operator: 'Renfe Cercanías Bilbao',
        color: '#DC2626',
        textColor: '#FFFFFF',
        headwayPeakMin: 10,
        headwayOffPeakMin: 18,
        travelMinutes: 22,
        directions: [
          { id: 0, label: 'Sentido Santurtzi' },
          { id: 1, label: 'Sentido Bilbao Abando' }
        ],
        stops: ['bio-abando', 'bio-zabalburu', 'bio-olabeaga', 'bio-barakaldo', 'bio-santurtzi'],
        polyline: [
          [43.2602, -2.9277],
          [43.2571, -2.9333],
          [43.2662, -2.9562],
          [43.2974, -2.9873],
          [43.3292, -3.032]
        ]
      },
      {
        id: 'bio-e1',
        code: 'E1',
        name: 'Matiko — Casco Viejo — Bolueta — Durango',
        mode: 'rail',
        tag: 'Euskotren',
        operator: 'Euskotren',
        color: '#0284C7',
        textColor: '#FFFFFF',
        headwayPeakMin: 12,
        headwayOffPeakMin: 20,
        travelMinutes: 20,
        directions: [
          { id: 0, label: 'Sentido Durango' },
          { id: 1, label: 'Sentido Matiko / Bilbao' }
        ],
        stops: ['bio-matiko', 'bio-cascoviejo', 'bio-bolueta', 'bio-etxebarri', 'bio-durango'],
        polyline: [
          [43.2683, -2.9255],
          [43.2598, -2.9219],
          [43.2464, -2.9056],
          [43.2443, -2.8935],
          [43.2314, -2.8435]
        ]
      },
      {
        id: 'bio-e3',
        code: 'E3',
        name: 'Kukullaga / Etxebarri — Txurdinaga — Casco Viejo — Matiko — Sondika',
        mode: 'rail',
        tag: 'Euskotren L3',
        operator: 'Euskotren Txorierri',
        color: '#0EA5E9',
        textColor: '#FFFFFF',
        headwayPeakMin: 7,
        headwayOffPeakMin: 12,
        travelMinutes: 16,
        directions: [
          { id: 0, label: 'Sentido Sondika / Lezama' },
          { id: 1, label: 'Sentido Kukullaga / Etxebarri' }
        ],
        stops: ['bio-etxebarri', 'bio-txurdinaga', 'bio-cascoviejo', 'bio-matiko', 'bio-sondika'],
        polyline: [
          [43.2443, -2.8935],
          [43.2564, -2.9061],
          [43.2598, -2.9219],
          [43.2683, -2.9255],
          [43.2977, -2.9224]
        ]
      },
      {
        id: 'bio-l1',
        code: 'L1',
        name: 'Etxebarri — Casco Viejo — Abando — San Mamés — Areeta',
        mode: 'metro',
        tag: 'Metro Bilbao',
        operator: 'Metro Bilbao',
        color: '#E85D04',
        textColor: '#FFFFFF',
        headwayPeakMin: 4,
        headwayOffPeakMin: 7,
        travelMinutes: 23,
        directions: [
          { id: 0, label: 'Sentido Areeta / Plentzia' },
          { id: 1, label: 'Sentido Etxebarri' }
        ],
        stops: [
          'bio-etxebarri',
          'bio-bolueta',
          'bio-cascoviejo',
          'bio-abando',
          'bio-moyua',
          'bio-indautxu',
          'bio-sanmames',
          'bio-deusto',
          'bio-areeta'
        ],
        polyline: [
          [43.2443, -2.8935],
          [43.2464, -2.9056],
          [43.2598, -2.9219],
          [43.2602, -2.9277],
          [43.2627, -2.9351],
          [43.2608, -2.9412],
          [43.2621, -2.9486],
          [43.2718, -2.9495],
          [43.3257, -3.0099]
        ]
      },
      {
        id: 'bio-l2',
        code: 'L2',
        name: 'Bolueta — Abando — San Mamés — Barakaldo',
        mode: 'metro',
        tag: 'Metro Bilbao',
        operator: 'Metro Bilbao',
        color: '#0F172A',
        textColor: '#FFFFFF',
        headwayPeakMin: 5,
        headwayOffPeakMin: 8,
        travelMinutes: 19,
        directions: [
          { id: 0, label: 'Sentido Barakaldo / Kabiezes' },
          { id: 1, label: 'Sentido Bolueta / Basauri' }
        ],
        stops: ['bio-bolueta', 'bio-cascoviejo', 'bio-abando', 'bio-moyua', 'bio-sanmames', 'bio-barakaldo'],
        polyline: [
          [43.2464, -2.9056],
          [43.2598, -2.9219],
          [43.2602, -2.9277],
          [43.2627, -2.9351],
          [43.2621, -2.9486],
          [43.2974, -2.9873]
        ]
      },
      {
        id: 'bio-trb',
        code: 'TRB',
        name: 'Tranvía Bilbao · Atxuri — Abando — Guggenheim — La Casilla',
        mode: 'metro',
        tag: 'Tranvía Bilbao',
        operator: 'Euskotren Tranbia',
        color: '#65A30D',
        textColor: '#FFFFFF',
        headwayPeakMin: 8,
        headwayOffPeakMin: 12,
        travelMinutes: 18,
        directions: [
          { id: 0, label: 'Sentido La Casilla' },
          { id: 1, label: 'Sentido Atxuri / Bolueta' }
        ],
        stops: ['bio-atxuri', 'bio-cascoviejo', 'bio-abando', 'bio-guggenheim', 'bio-sanmames', 'bio-lacasilla'],
        polyline: [
          [43.2537, -2.9222],
          [43.2598, -2.9219],
          [43.2602, -2.9277],
          [43.2676, -2.9345],
          [43.2621, -2.9486],
          [43.2568, -2.9442]
        ]
      },
      {
        id: 'bio-a3247',
        code: 'A3247',
        name: 'San Mamés Intermodal — Moyua — Aeropuerto Loiu',
        mode: 'bus',
        tag: 'Bizkaibus',
        operator: 'Bizkaibus',
        color: '#16A34A',
        textColor: '#FFFFFF',
        headwayPeakMin: 15,
        headwayOffPeakMin: 20,
        travelMinutes: 18,
        directions: [
          { id: 0, label: 'Sentido Aeropuerto Loiu' },
          { id: 1, label: 'Sentido Bilbao Intermodal' }
        ],
        stops: ['bio-sanmames', 'bio-moyua', 'bio-loiu'],
        polyline: [
          [43.2621, -2.9486],
          [43.2627, -2.9351],
          [43.278, -2.925],
          [43.3011, -2.9106]
        ]
      },
      {
        id: 'bio-a3414',
        code: 'A3414',
        name: 'Bilbao Intermodal — Moyua — Campus Leioa UPV — Areeta',
        mode: 'bus',
        tag: 'Bizkaibus UPV',
        operator: 'Bizkaibus',
        color: '#15803D',
        textColor: '#FFFFFF',
        headwayPeakMin: 12,
        headwayOffPeakMin: 20,
        travelMinutes: 22,
        directions: [
          { id: 0, label: 'Sentido Campus Leioa / Getxo' },
          { id: 1, label: 'Sentido Bilbao Intermodal' }
        ],
        stops: ['bio-sanmames', 'bio-moyua', 'bio-leioa-upv', 'bio-areeta'],
        polyline: [
          [43.2621, -2.9486],
          [43.2627, -2.9351],
          [43.298, -2.952],
          [43.3315, -2.9685],
          [43.3257, -3.0099]
        ]
      },
      {
        id: 'bio-77',
        code: '77',
        name: 'Zabalburu — Abando — Ayuntamiento — Deusto',
        mode: 'bus',
        tag: 'Bilbobus',
        operator: 'Bilbobus',
        color: '#DC2626',
        textColor: '#FFFFFF',
        headwayPeakMin: 10,
        headwayOffPeakMin: 14,
        travelMinutes: 16,
        directions: [
          { id: 0, label: 'Sentido Deusto / Elorrieta' },
          { id: 1, label: 'Sentido Zabalburu / Peñascal' }
        ],
        stops: ['bio-zabalburu', 'bio-abando', 'bio-ayuntamiento', 'bio-deusto'],
        polyline: [
          [43.2571, -2.9333],
          [43.2602, -2.9277],
          [43.2637, -2.9234],
          [43.2718, -2.9495]
        ]
      },
      {
        id: 'bio-38',
        code: '38',
        name: 'Txurdinaga — Ayuntamiento — Abando — Indautxu — Basurto',
        mode: 'bus',
        tag: 'Bilbobus',
        operator: 'Bilbobus',
        color: '#B91C1C',
        textColor: '#FFFFFF',
        headwayPeakMin: 9,
        headwayOffPeakMin: 13,
        travelMinutes: 20,
        directions: [
          { id: 0, label: 'Sentido Basurto / Termibus' },
          { id: 1, label: 'Sentido Otxarkoaga / Txurdinaga' }
        ],
        stops: ['bio-txurdinaga', 'bio-ayuntamiento', 'bio-abando', 'bio-moyua', 'bio-indautxu', 'bio-lacasilla'],
        polyline: [
          [43.2564, -2.9061],
          [43.2637, -2.9234],
          [43.2602, -2.9277],
          [43.2627, -2.9351],
          [43.2608, -2.9412],
          [43.2568, -2.9442]
        ]
      },
      {
        id: 'vit-tgv',
        code: 'TGV',
        name: 'Tranvía Vitoria-Gasteiz · Angulema — Parlamento — Lakua',
        mode: 'metro',
        tag: 'Tranvía Vitoria',
        operator: 'Euskotren Tranbia',
        color: '#0D9488',
        textColor: '#FFFFFF',
        headwayPeakMin: 7,
        headwayOffPeakMin: 12,
        travelMinutes: 15,
        remoteZone: true,
        directions: [
          { id: 0, label: 'Sentido Lakua / Ibaiondo' },
          { id: 1, label: 'Sentido Angulema / Unibertsitatea' }
        ],
        stops: ['vit-angulema', 'vit-parlamento', 'vit-lakua'],
        polyline: [
          [42.8439, -2.6689],
          [42.8466, -2.6736],
          [42.8634, -2.6838]
        ]
      },
      {
        id: 'don-d28',
        code: 'D28',
        name: 'Dbus Donostia 28 · Boulevard — Amara — Ospitaleak',
        mode: 'bus',
        tag: 'Dbus Donostia',
        operator: 'Dbus Donostia',
        color: '#2563EB',
        textColor: '#FFFFFF',
        headwayPeakMin: 6,
        headwayOffPeakMin: 10,
        travelMinutes: 17,
        remoteZone: true,
        directions: [
          { id: 0, label: 'Sentido Ospitaleak / Miramón' },
          { id: 1, label: 'Sentido Boulevard' }
        ],
        stops: ['don-boulevard', 'don-anoeta', 'don-hospitales'],
        polyline: [
          [43.322, -1.9842],
          [43.3028, -1.9746],
          [43.2923, -1.9701]
        ]
      }
    ],
    defaultFavorites: [
      {
        id: 'fav-bio-abando',
        type: 'stop',
        label: 'Estación Abando',
        stopId: 'bio-abando',
        scheduleSlot: 'morning',
        cityId: 'bilbao'
      },
      {
        id: 'fav-bio-commute',
        type: 'commute',
        label: 'Casa → Trabajo (Abando → San Mamés)',
        stopId: 'bio-abando',
        destStopId: 'bio-sanmames',
        lineId: 'bio-l1',
        scheduleSlot: 'morning',
        cityId: 'bilbao'
      },
      {
        id: 'fav-bio-moyua',
        type: 'stop',
        label: 'Moyua · Bus Aeropuerto',
        stopId: 'bio-moyua',
        scheduleSlot: 'evening',
        cityId: 'bilbao'
      }
    ],
    seedAlerts: [
      {
        id: 'rep-bio-1',
        cityId: 'bilbao',
        lineId: 'bio-c1',
        lineCode: 'C1',
        stopId: 'bio-barakaldo',
        stopName: 'Barakaldo',
        typeId: 'delay10',
        title: 'Retraso de 6 min en C1 hacia Santurtzi',
        description: 'Cruce puntual en paso de Olabeaga.',
        source: 'crowd',
        severity: 'minor',
        delayMinutes: 6,
        confirmations: 11,
        minutesAgo: 8
      }
    ]
  },

  valencia: {
    id: 'valencia',
    name: 'Valencia',
    region: 'Àrea Metropolitana · ATMV',
    center: [39.469, -0.376],
    zoom: 12,
    fareMatrix: {
      recurrente: { rail: 0.0, metro: 0.45, bus: 0.45, ld: 15.0 },
      abono: { rail: 0.7, metro: 0.58, bus: 0.58, ld: 19.0 },
      sencillo: { rail: 1.8, metro: 1.5, bus: 1.5, ld: 27.0 }
    },
    stops: [
      { id: 'vlc-nord', code: '4601', name: 'València Nord', lat: 39.467, lng: -0.3774, modes: ['rail', 'bus'], zone: 'A', hub: true, platforms: { C1: 'Vía 3', C6: 'Vía 5', '19': 'Xàtiva 24' } },
      { id: 'vlc-xativa', code: '4602', name: 'Xàtiva', lat: 39.4673, lng: -0.3763, modes: ['metro'], zone: 'A', hub: true, platforms: { L3: 'Andén 1', L5: 'Andén 2' } },
      { id: 'vlc-colon', code: '4603', name: 'Colón', lat: 39.4701, lng: -0.3709, modes: ['metro', 'bus'], zone: 'A', hub: true, platforms: { L3: 'Andén 1', L5: 'Andén 2', '19': 'Porta de la Mar' } },
      { id: 'vlc-alameda', code: '4604', name: 'Alameda', lat: 39.4738, lng: -0.3652, modes: ['metro'], zone: 'A', hub: true, platforms: { L3: 'Andén 1', L5: 'Andén 2' } },
      { id: 'vlc-benimaclet', code: '4605', name: 'Benimaclet', lat: 39.4852, lng: -0.3598, modes: ['metro'], zone: 'A', hub: false, platforms: { L3: 'Andén 1' } },
      { id: 'vlc-cabanyal', code: '4606', name: 'València Cabanyal', lat: 39.4697, lng: -0.3358, modes: ['rail', 'bus'], zone: 'A', hub: true, platforms: { C6: 'Vía 1', '19': 'Marítim' } },
      { id: 'vlc-maritim', code: '4607', name: 'Marítim', lat: 39.4648, lng: -0.3396, modes: ['metro'], zone: 'A', hub: true, platforms: { L5: 'Andén 1' } },
      { id: 'vlc-aeroport', code: '4608', name: 'Aeroport', lat: 39.4917, lng: -0.4744, modes: ['metro'], zone: 'B', hub: true, platforms: { L3: 'Andén 1', L5: 'Andén 2' } },
      { id: 'vlc-alfafar', code: '4609', name: 'Alfafar - Benetússer', lat: 39.4232, lng: -0.3885, modes: ['rail'], zone: 'B', hub: false, platforms: { C1: 'Vía 1' } }
    ],
    lines: [
      {
        id: 'vlc-c1',
        code: 'C1',
        name: 'València Nord — Alfafar — Gandia',
        mode: 'rail',
        tag: 'Cercanías',
        operator: 'Renfe Cercanías',
        color: '#0284C7',
        textColor: '#FFFFFF',
        headwayPeakMin: 15,
        headwayOffPeakMin: 25,
        travelMinutes: 14,
        stops: ['vlc-nord', 'vlc-alfafar'],
        polyline: [[39.467, -0.3774], [39.445, -0.382], [39.4232, -0.3885]]
      },
      {
        id: 'vlc-c6',
        code: 'C6',
        name: 'València Nord — Cabanyal — Castelló',
        mode: 'rail',
        tag: 'Cercanías',
        operator: 'Renfe Cercanías',
        color: '#16A34A',
        textColor: '#FFFFFF',
        headwayPeakMin: 18,
        headwayOffPeakMin: 30,
        travelMinutes: 12,
        stops: ['vlc-nord', 'vlc-cabanyal'],
        polyline: [[39.467, -0.3774], [39.464, -0.355], [39.4697, -0.3358]]
      },
      {
        id: 'vlc-l3',
        code: 'L3',
        name: 'Aeroport — Xàtiva — Colón — Benimaclet',
        mode: 'metro',
        tag: 'Metrovalencia',
        operator: 'Metrovalencia',
        color: '#DC2626',
        textColor: '#FFFFFF',
        headwayPeakMin: 7,
        headwayOffPeakMin: 12,
        travelMinutes: 25,
        stops: ['vlc-aeroport', 'vlc-xativa', 'vlc-colon', 'vlc-alameda', 'vlc-benimaclet'],
        polyline: [[39.4917, -0.4744], [39.4673, -0.3763], [39.4701, -0.3709], [39.4738, -0.3652], [39.4852, -0.3598]]
      },
      {
        id: 'vlc-l5',
        code: 'L5',
        name: 'Aeroport — Xàtiva — Alameda — Marítim',
        mode: 'metro',
        tag: 'Metrovalencia',
        operator: 'Metrovalencia',
        color: '#15803D',
        textColor: '#FFFFFF',
        headwayPeakMin: 8,
        headwayOffPeakMin: 12,
        travelMinutes: 24,
        stops: ['vlc-aeroport', 'vlc-xativa', 'vlc-colon', 'vlc-alameda', 'vlc-maritim'],
        polyline: [[39.4917, -0.4744], [39.4673, -0.3763], [39.4701, -0.3709], [39.4738, -0.3652], [39.4648, -0.3396]]
      },
      {
        id: 'vlc-19',
        code: '19',
        name: 'València Nord — Colón — La Malva-rosa',
        mode: 'bus',
        tag: 'EMT València',
        operator: 'EMT València',
        color: '#D97706',
        textColor: '#FFFFFF',
        headwayPeakMin: 8,
        headwayOffPeakMin: 12,
        travelMinutes: 19,
        stops: ['vlc-nord', 'vlc-colon', 'vlc-cabanyal'],
        polyline: [[39.467, -0.3774], [39.4701, -0.3709], [39.4697, -0.3358]]
      }
    ],
    defaultFavorites: [
      { id: 'fav-vlc-1', type: 'commute', label: 'Casa → Trabajo (Nord → Colón)', stopId: 'vlc-xativa', destStopId: 'vlc-colon', lineId: 'vlc-l3', scheduleSlot: 'morning', cityId: 'valencia' },
      { id: 'fav-vlc-2', type: 'stop', label: 'València Nord', stopId: 'vlc-nord', scheduleSlot: 'evening', cityId: 'valencia' }
    ],
    seedAlerts: [
      { id: 'rep-vlc-1', cityId: 'valencia', lineId: 'vlc-l3', lineCode: 'L3', stopId: 'vlc-xativa', stopName: 'Xàtiva', typeId: 'crowded', title: 'Alta ocupación en L3 hacia Benimaclet', description: 'Hora punta universitaria en tramo centro.', source: 'crowd', severity: 'minor', delayMinutes: 2, confirmations: 7, minutesAgo: 12 }
    ]
  },

  sevilla: {
    id: 'sevilla',
    name: 'Sevilla',
    region: 'Consorcio Sevilla · CTAS',
    center: [37.386, -5.984],
    zoom: 12,
    fareMatrix: {
      recurrente: { rail: 0.0, metro: 0.44, bus: 0.4, ld: 15.0 },
      abono: { rail: 0.72, metro: 0.56, bus: 0.49, ld: 19.0 },
      sencillo: { rail: 1.85, metro: 1.35, bus: 1.4, ld: 28.0 }
    },
    stops: [
      { id: 'svq-santajusta', code: '4101', name: 'Sevilla-Santa Justa', lat: 37.392, lng: -5.9756, modes: ['rail', 'bus'], zone: 'A', hub: true, platforms: { C1: 'Vía 6', EA: 'Parada Terminal' } },
      { id: 'svq-sanbernardo', code: '4102', name: 'San Bernardo', lat: 37.3792, lng: -5.9788, modes: ['rail', 'metro'], zone: 'A', hub: true, platforms: { C1: 'Vía 2', L1: 'Andén 1' } },
      { id: 'svq-prado', code: '4103', name: 'Prado de San Sebastián', lat: 37.3806, lng: -5.9866, modes: ['metro', 'bus'], zone: 'A', hub: true, platforms: { L1: 'Andén 1', C3: 'Prado' } },
      { id: 'svq-pjerez', code: '4104', name: 'Puerta de Jerez', lat: 37.3818, lng: -5.9942, modes: ['metro'], zone: 'A', hub: false, platforms: { L1: 'Andén 1' } },
      { id: 'svq-nervion', code: '4105', name: 'Nervión', lat: 37.3834, lng: -5.9746, modes: ['metro'], zone: 'A', hub: false, platforms: { L1: 'Andén 2' } },
      { id: 'svq-plazaarmas', code: '4106', name: 'Plaza de Armas', lat: 37.3917, lng: -6.0021, modes: ['bus'], zone: 'A', hub: true, platforms: { EA: 'Cabecera', C3: 'Torneo' } },
      { id: 'svq-aeropuerto', code: '4107', name: 'Aeropuerto de Sevilla', lat: 37.419, lng: -5.899, modes: ['bus'], zone: 'B', hub: true, platforms: { EA: 'Llegadas' } },
      { id: 'svq-doshermanas', code: '4108', name: 'Virgen del Rocío', lat: 37.3612, lng: -5.9752, modes: ['rail'], zone: 'A', hub: false, platforms: { C1: 'Vía 1' } }
    ],
    lines: [
      {
        id: 'svq-c1',
        code: 'C1',
        name: 'Santa Justa — San Bernardo — Virgen del Rocío',
        mode: 'rail',
        tag: 'Cercanías',
        operator: 'Renfe Cercanías',
        color: '#DC2626',
        textColor: '#FFFFFF',
        headwayPeakMin: 12,
        headwayOffPeakMin: 20,
        travelMinutes: 14,
        stops: ['svq-santajusta', 'svq-sanbernardo', 'svq-doshermanas'],
        polyline: [[37.392, -5.9756], [37.3792, -5.9788], [37.3612, -5.9752]]
      },
      {
        id: 'svq-l1',
        code: 'L1',
        name: 'Puerta Jerez — Prado — San Bernardo — Nervión',
        mode: 'metro',
        tag: 'Metro Sevilla',
        operator: 'Metro de Sevilla',
        color: '#15803D',
        textColor: '#FFFFFF',
        headwayPeakMin: 5,
        headwayOffPeakMin: 8,
        travelMinutes: 12,
        stops: ['svq-pjerez', 'svq-prado', 'svq-sanbernardo', 'svq-nervion'],
        polyline: [[37.3818, -5.9942], [37.3806, -5.9866], [37.3792, -5.9788], [37.3834, -5.9746]]
      },
      {
        id: 'svq-ea',
        code: 'EA',
        name: 'Plaza de Armas — Santa Justa — Aeropuerto',
        mode: 'bus',
        tag: 'TUSSAM Especial',
        operator: 'TUSSAM',
        color: '#0284C7',
        textColor: '#FFFFFF',
        headwayPeakMin: 15,
        headwayOffPeakMin: 22,
        travelMinutes: 28,
        stops: ['svq-plazaarmas', 'svq-santajusta', 'svq-aeropuerto'],
        polyline: [[37.3917, -6.0021], [37.392, -5.9756], [37.419, -5.899]]
      },
      {
        id: 'svq-c3',
        code: 'C3',
        name: 'Circular · Prado — Plaza de Armas',
        mode: 'bus',
        tag: 'TUSSAM',
        operator: 'TUSSAM',
        color: '#D97706',
        textColor: '#FFFFFF',
        headwayPeakMin: 9,
        headwayOffPeakMin: 14,
        travelMinutes: 15,
        stops: ['svq-prado', 'svq-plazaarmas'],
        polyline: [[37.3806, -5.9866], [37.387, -5.995], [37.3917, -6.0021]]
      }
    ],
    defaultFavorites: [
      { id: 'fav-svq-1', type: 'stop', label: 'San Bernardo Intercambiador', stopId: 'svq-sanbernardo', scheduleSlot: 'morning', cityId: 'sevilla' },
      { id: 'fav-svq-2', type: 'commute', label: 'Casa → Trabajo (Santa Justa → Prado)', stopId: 'svq-santajusta', destStopId: 'svq-prado', lineId: 'svq-c1', scheduleSlot: 'morning', cityId: 'sevilla' }
    ],
    seedAlerts: [
      { id: 'rep-svq-1', cityId: 'sevilla', lineId: 'svq-ea', lineCode: 'EA', stopId: 'svq-santajusta', stopName: 'Sevilla-Santa Justa', typeId: 'delay10', title: 'Tráfico denso en Av. Kansas City', description: 'Bus EA con +6 min de demora hacia Aeropuerto.', source: 'crowd', severity: 'minor', delayMinutes: 6, confirmations: 5, minutesAgo: 14 }
    ]
  },

  malaga: {
    id: 'malaga',
    name: 'Málaga',
    region: 'Costa del Sol · CTMAM',
    center: [36.705, -4.442],
    zoom: 12,
    fareMatrix: {
      recurrente: { rail: 0.0, metro: 0.42, bus: 0.48, ld: 16.0 },
      abono: { rail: 0.75, metro: 0.52, bus: 0.65, ld: 21.0 },
      sencillo: { rail: 1.8, metro: 1.35, bus: 1.4, ld: 29.0 }
    },
    stops: [
      { id: 'agp-centro', code: '2901', name: 'Málaga Centro-Alameda', lat: 36.7161, lng: -4.4252, modes: ['rail', 'bus'], zone: 'A', hub: true, platforms: { C1: 'Vía 1', A: 'Alameda Principal' } },
      { id: 'agp-zambrano', code: '2902', name: 'María Zambrano / El Perchel', lat: 36.7116, lng: -4.4321, modes: ['rail', 'metro', 'bus'], zone: 'A', hub: true, platforms: { C1: 'Vía 3', L1: 'Andén 1', A: 'Explanada Estación' } },
      { id: 'agp-atarazanas', code: '2903', name: 'Atarazanas', lat: 36.7176, lng: -4.4241, modes: ['metro'], zone: 'A', hub: false, platforms: { L1: 'Andén Único' } },
      { id: 'agp-teatinos', code: '2904', name: 'Universidad · Teatinos', lat: 36.7163, lng: -4.4742, modes: ['metro'], zone: 'A', hub: false, platforms: { L1: 'Andén 1' } },
      { id: 'agp-aeropuerto', code: '2905', name: 'Aeropuerto AGP', lat: 36.6749, lng: -4.4917, modes: ['rail', 'bus'], zone: 'B', hub: true, platforms: { C1: 'Vía 1', A: 'Terminal T3' } },
      { id: 'agp-torremolinos', code: '2906', name: 'Torremolinos', lat: 36.6238, lng: -4.4995, modes: ['rail'], zone: 'B', hub: false, platforms: { C1: 'Vía 2' } }
    ],
    lines: [
      {
        id: 'agp-c1',
        code: 'C1',
        name: 'Centro-Alameda — M. Zambrano — Aeropuerto — Torremolinos',
        mode: 'rail',
        tag: 'Cercanías',
        operator: 'Renfe Cercanías Málaga',
        color: '#0284C7',
        textColor: '#FFFFFF',
        headwayPeakMin: 15,
        headwayOffPeakMin: 20,
        travelMinutes: 22,
        stops: ['agp-centro', 'agp-zambrano', 'agp-aeropuerto', 'agp-torremolinos'],
        polyline: [[36.7161, -4.4252], [36.7116, -4.4321], [36.6749, -4.4917], [36.6238, -4.4995]]
      },
      {
        id: 'agp-l1',
        code: 'L1',
        name: 'Atarazanas — El Perchel — Universidad Teatinos',
        mode: 'metro',
        tag: 'Metro Málaga',
        operator: 'Metro de Málaga',
        color: '#DC2626',
        textColor: '#FFFFFF',
        headwayPeakMin: 6,
        headwayOffPeakMin: 9,
        travelMinutes: 14,
        stops: ['agp-atarazanas', 'agp-zambrano', 'agp-teatinos'],
        polyline: [[36.7176, -4.4241], [36.7116, -4.4321], [36.7163, -4.4742]]
      },
      {
        id: 'agp-a',
        code: 'A',
        name: 'Línea A Exprés · Alameda — M. Zambrano — Aeropuerto',
        mode: 'bus',
        tag: 'EMT Exprés',
        operator: 'EMT Málaga',
        color: '#16A34A',
        textColor: '#FFFFFF',
        headwayPeakMin: 18,
        headwayOffPeakMin: 25,
        travelMinutes: 19,
        stops: ['agp-centro', 'agp-zambrano', 'agp-aeropuerto'],
        polyline: [[36.7161, -4.4252], [36.7116, -4.4321], [36.6749, -4.4917]]
      }
    ],
    defaultFavorites: [
      { id: 'fav-agp-1', type: 'stop', label: 'María Zambrano / El Perchel', stopId: 'agp-zambrano', scheduleSlot: 'morning', cityId: 'malaga' },
      { id: 'fav-agp-2', type: 'commute', label: 'Centro → Universidad', stopId: 'agp-atarazanas', destStopId: 'agp-teatinos', lineId: 'agp-l1', scheduleSlot: 'morning', cityId: 'malaga' }
    ],
    seedAlerts: [
      { id: 'rep-agp-1', cityId: 'malaga', lineId: 'agp-c1', lineCode: 'C1', stopId: 'agp-aeropuerto', stopName: 'Aeropuerto AGP', typeId: 'crowded', title: 'C1 con alta ocupación desde Aeropuerto', description: 'Tren completo con equipaje sentido Centro-Alameda.', source: 'crowd', severity: 'minor', delayMinutes: 2, confirmations: 8, minutesAgo: 10 }
    ]
  },

  zaragoza: {
    id: 'zaragoza',
    name: 'Zaragoza',
    region: 'Área Metropolitana · CTAZ',
    center: [41.651, -0.892],
    zoom: 13,
    fareMatrix: {
      recurrente: { rail: 0.0, metro: 0.45, bus: 0.45, ld: 17.5 },
      abono: { rail: 0.7, metro: 0.5, bus: 0.5, ld: 23.0 },
      sencillo: { rail: 1.75, metro: 1.6, bus: 1.6, ld: 39.0 }
    },
    stops: [
      { id: 'zaz-delicias', code: '5001', name: 'Zaragoza-Delicias', lat: 41.659, lng: -0.9114, modes: ['rail', 'bus'], zone: 'A', hub: true, platforms: { C1: 'Vía 1', AVE: 'Vía 4 · Alta Velocidad', '34': 'Llegadas' } },
      { id: 'zaz-goya', code: '5002', name: 'Zaragoza-Goya', lat: 41.6443, lng: -0.8928, modes: ['rail', 'metro'], zone: 'A', hub: true, platforms: { C1: 'Vía 2', L1: 'Parada Gran Vía' } },
      { id: 'zaz-miraflores', code: '5003', name: 'Miraflores', lat: 41.6371, lng: -0.8732, modes: ['rail'], zone: 'A', hub: false, platforms: { C1: 'Vía 1' } },
      { id: 'zaz-sanfrancisco', code: '5004', name: 'Plaza San Francisco', lat: 41.6416, lng: -0.8965, modes: ['metro'], zone: 'A', hub: false, platforms: { L1: 'Andén Sur/Norte' } },
      { id: 'zaz-plazaespana', code: '5005', name: 'Plaza España', lat: 41.6524, lng: -0.8809, modes: ['metro', 'bus'], zone: 'A', hub: true, platforms: { L1: 'Paseo Independencia', '34': 'Coso 56' } },
      { id: 'zaz-grancasa', code: '5006', name: 'GranCasa / Actur', lat: 41.6673, lng: -0.8878, modes: ['metro'], zone: 'A', hub: false, platforms: { L1: 'María Zambrano' } },
      { id: 'zaz-ave-corredor', code: '5099', name: 'Corredor AVE Madrid / Barcelona', lat: 41.653, lng: -0.955, modes: ['rail'], zone: 'LD', hub: false, platforms: { AVE: 'Línea Alta Velocidad' } }
    ],
    lines: [
      {
        id: 'zaz-c1',
        code: 'C1',
        name: 'Delicias — Goya — Miraflores',
        mode: 'rail',
        tag: 'Cercanías',
        operator: 'Renfe Cercanías',
        color: '#DC2626',
        textColor: '#FFFFFF',
        headwayPeakMin: 20,
        headwayOffPeakMin: 35,
        travelMinutes: 12,
        stops: ['zaz-delicias', 'zaz-goya', 'zaz-miraflores'],
        polyline: [[41.659, -0.9114], [41.6443, -0.8928], [41.6371, -0.8732]]
      },
      {
        id: 'zaz-ave',
        code: 'AVE',
        name: 'Zaragoza Delicias — Madrid / Barcelona',
        mode: 'rail',
        tag: 'Larga Distancia',
        operator: 'Renfe AVE',
        color: '#9B1C31',
        textColor: '#FFFFFF',
        headwayPeakMin: 25,
        headwayOffPeakMin: 40,
        travelMinutes: 12,
        longDistance: true,
        stops: ['zaz-delicias', 'zaz-ave-corredor'],
        polyline: [[41.659, -0.9114], [41.653, -0.955]]
      },
      {
        id: 'zaz-l1',
        code: 'L1',
        name: 'Tranvía · P. San Francisco — Goya — Pl. España — GranCasa',
        mode: 'metro',
        tag: 'Tranvía ZGZ',
        operator: 'Tranvías de Zaragoza',
        color: '#E85D04',
        textColor: '#FFFFFF',
        headwayPeakMin: 5,
        headwayOffPeakMin: 8,
        travelMinutes: 16,
        stops: ['zaz-sanfrancisco', 'zaz-goya', 'zaz-plazaespana', 'zaz-grancasa'],
        polyline: [[41.6416, -0.8965], [41.6443, -0.8928], [41.6524, -0.8809], [41.6673, -0.8878]]
      },
      {
        id: 'zaz-34',
        code: '34',
        name: 'Estación Delicias — Plaza España',
        mode: 'bus',
        tag: 'Avanza Bus',
        operator: 'Avanza Zaragoza',
        color: '#0284C7',
        textColor: '#FFFFFF',
        headwayPeakMin: 8,
        headwayOffPeakMin: 12,
        travelMinutes: 14,
        stops: ['zaz-delicias', 'zaz-plazaespana'],
        polyline: [[41.659, -0.9114], [41.654, -0.895], [41.6524, -0.8809]]
      }
    ],
    defaultFavorites: [
      { id: 'fav-zaz-1', type: 'stop', label: 'Zaragoza-Goya', stopId: 'zaz-goya', scheduleSlot: 'morning', cityId: 'zaragoza' },
      { id: 'fav-zaz-2', type: 'commute', label: 'Delicias → Plaza España', stopId: 'zaz-delicias', destStopId: 'zaz-plazaespana', lineId: 'zaz-34', scheduleSlot: 'morning', cityId: 'zaragoza' }
    ],
    seedAlerts: [
      { id: 'rep-zaz-1', cityId: 'zaragoza', lineId: 'zaz-l1', lineCode: 'L1', stopId: 'zaz-plazaespana', stopName: 'Plaza España', typeId: 'inspector', title: 'Control de billetes en Tranvía L1', description: 'Revisión en tramo Plaza España – Goya.', source: 'crowd', severity: 'info', delayMinutes: 0, confirmations: 6, minutesAgo: 15 }
    ]
  },

  asturias: {
    id: 'asturias',
    name: 'Asturias',
    region: 'Núcleo Central · CTA CONECTA',
    center: [43.44, -5.77],
    zoom: 11,
    fareMatrix: {
      recurrente: { rail: 0.0, metro: 0.45, bus: 0.45, ld: 14.0 },
      abono: { rail: 0.65, metro: 0.55, bus: 0.55, ld: 18.0 },
      sencillo: { rail: 1.85, metro: 1.2, bus: 1.2, ld: 24.0 }
    },
    stops: [
      { id: 'ast-oviedo', code: '3301', name: 'Oviedo / Uviéu', lat: 43.3666, lng: -5.8548, modes: ['rail', 'bus'], zone: 'A', hub: true, platforms: { C1: 'Vía 3', C3: 'Vía 5', L1: 'Uría Norte' } },
      { id: 'ast-llamaquique', code: '3302', name: 'Llamaquique', lat: 43.3596, lng: -5.8558, modes: ['rail'], zone: 'A', hub: false, platforms: { C1: 'Vía 1' } },
      { id: 'ast-lugones', code: '3303', name: 'Lugones', lat: 43.4021, lng: -5.8124, modes: ['rail'], zone: 'B', hub: false, platforms: { C1: 'Vía 1', C3: 'Vía 2' } },
      { id: 'ast-gijon', code: '3304', name: 'Gijón Sanz Crespo', lat: 43.5396, lng: -5.6754, modes: ['rail', 'bus'], zone: 'C', hub: true, platforms: { C1: 'Vía 2', C4f: 'Vía Ancho Métrico', L1: 'Humedal' } },
      { id: 'ast-aviles', code: '3305', name: 'Avilés', lat: 43.5579, lng: -5.9203, modes: ['rail'], zone: 'C', hub: true, platforms: { C3: 'Vía 1', C4f: 'Vía 3' } },
      { id: 'ast-huca', code: '3306', name: 'HUCA · La Cadellada', lat: 43.3771, lng: -5.8336, modes: ['bus'], zone: 'A', hub: false, platforms: { L1: 'Hospital Central' } }
    ],
    lines: [
      {
        id: 'ast-c1',
        code: 'C1',
        name: 'Llamaquique — Oviedo — Lugones — Gijón',
        mode: 'rail',
        tag: 'Cercanías',
        operator: 'Renfe Cercanías Asturias',
        color: '#DC2626',
        textColor: '#FFFFFF',
        headwayPeakMin: 18,
        headwayOffPeakMin: 30,
        travelMinutes: 30,
        stops: ['ast-llamaquique', 'ast-oviedo', 'ast-lugones', 'ast-gijon'],
        polyline: [[43.3596, -5.8558], [43.3666, -5.8548], [43.4021, -5.8124], [43.5396, -5.6754]]
      },
      {
        id: 'ast-c3',
        code: 'C3',
        name: 'Oviedo — Lugones — Avilés',
        mode: 'rail',
        tag: 'Cercanías',
        operator: 'Renfe Cercanías Asturias',
        color: '#0284C7',
        textColor: '#FFFFFF',
        headwayPeakMin: 25,
        headwayOffPeakMin: 35,
        travelMinutes: 32,
        stops: ['ast-oviedo', 'ast-lugones', 'ast-aviles'],
        polyline: [[43.3666, -5.8548], [43.4021, -5.8124], [43.5579, -5.9203]]
      },
      {
        id: 'ast-c4f',
        code: 'C4f',
        name: 'Avilés — Gijón Sanz Crespo',
        mode: 'rail',
        tag: 'Ancho Métrico',
        operator: 'Renfe AM',
        color: '#16A34A',
        textColor: '#FFFFFF',
        headwayPeakMin: 25,
        headwayOffPeakMin: 40,
        travelMinutes: 34,
        stops: ['ast-aviles', 'ast-gijon'],
        polyline: [[43.5579, -5.9203], [43.549, -5.79], [43.5396, -5.6754]]
      },
      {
        id: 'ast-l1',
        code: 'L1',
        name: 'Oviedo Uría — HUCA — Conexión Gijón',
        mode: 'bus',
        tag: 'TUA / Alsa CTA',
        operator: 'CTA Asturias',
        color: '#D97706',
        textColor: '#FFFFFF',
        headwayPeakMin: 10,
        headwayOffPeakMin: 15,
        travelMinutes: 26,
        stops: ['ast-oviedo', 'ast-huca', 'ast-gijon'],
        polyline: [[43.3666, -5.8548], [43.3771, -5.8336], [43.5396, -5.6754]]
      }
    ],
    defaultFavorites: [
      { id: 'fav-ast-1', type: 'stop', label: 'Oviedo / Uviéu', stopId: 'ast-oviedo', scheduleSlot: 'morning', cityId: 'asturias' },
      { id: 'fav-ast-2', type: 'commute', label: 'Oviedo → Gijón Sanz Crespo', stopId: 'ast-oviedo', destStopId: 'ast-gijon', lineId: 'ast-c1', scheduleSlot: 'morning', cityId: 'asturias' }
    ],
    seedAlerts: [
      { id: 'rep-ast-1', cityId: 'asturias', lineId: 'ast-c1', lineCode: 'C1', stopId: 'ast-lugones', stopName: 'Lugones', typeId: 'delay10', title: 'Demora de 5 min en C1 por obras en Villabona', description: 'Limitación temporal de velocidad entre Lugones y Serín.', source: 'official', severity: 'minor', delayMinutes: 5, confirmations: 10, minutesAgo: 17 }
    ]
  }
};
