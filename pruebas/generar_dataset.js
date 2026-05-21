/**
 * generar_dataset.js — Generador determinístico del dataset de prueba (Fase 0.7).
 *
 * Produce `dataset_pruebas.json` en el formato exacto del backup de la herramienta
 * (exportBackup): { appVersion, schemaVersion, exportedAt, equipos, pendientes,
 * asignaciones, contactos, session }. Se carga con Configuración → "Restaurar backup".
 *
 * Determinístico: usa un PRNG con semilla fija, así cada corrida produce el mismo
 * archivo y las simulaciones son reproducibles.
 *
 * Uso:  node pruebas/generar_dataset.js
 */
'use strict';
const fs = require('fs');
const path = require('path');

/* ---- PRNG con semilla (mulberry32) ---- */
let _seed = 0x9e3779b9;
function rng() {
  _seed |= 0; _seed = (_seed + 0x6D2B79F5) | 0;
  let t = Math.imul(_seed ^ (_seed >>> 15), 1 | _seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pick = (arr) => arr[Math.floor(rng() * arr.length)];
const pad = (n, l = 2) => String(n).padStart(l, '0');

/* ---- UUID determinístico ---- */
let _uuidCounter = 0;
function uuid() {
  _uuidCounter++;
  const hex = (n, l) => pad(n.toString(16), l);
  return `${hex(_uuidCounter, 8)}-0000-4000-8000-${hex(_uuidCounter, 12)}`;
}

/* ---- Parámetros del dominio (extraídos del HTML, Fase 0.6) ---- */
const ESTADOS = ['Operativo', 'NoOperativo', 'ServicioTecnico', 'Recepcionado', 'FueraDeServicio', 'DeBaja'];
const FRECUENCIAS = ['Mensual', 'Trimestral', 'Semestral', 'Anual'];
const SERVICIOS = [
  'UCI Adultos', 'UCI Pediátrica', 'Urgencia Adulto', 'Urgencia Infantil',
  'Pabellón Central', 'Neonatología', 'Medicina Interna', 'Cirugía',
  'Maternidad', 'Pediatría', 'Imagenología', 'Laboratorio Clínico',
];
const UNIDADES = ['Box 1', 'Box 2', 'Sala A', 'Sala B', 'Pasillo', 'Bodega', 'Estación de enfermería'];
const FAMILIAS = [
  'Ventilador mecánico', 'Monitor multiparámetros', 'Bomba de infusión',
  'Desfibrilador', 'Electrocardiógrafo', 'Incubadora neonatal',
  'Cuna de procedimientos', 'Aspirador de secreciones', 'Oxímetro de pulso',
  'Lámpara de fototerapia',
];
const MARCAS = ['Mindray', 'Philips', 'GE Healthcare', 'Dräger', 'Medtronic', 'Fresenius', 'Nihon Kohden'];
const TECNICOS = [
  'Ricardo Matus Aroca', 'Ignacio Berner Bergara', 'Matías Soazo Garrido',
  'Daniel Díaz Neira', 'Tito Millapán Riquelme', 'Carlos Bahamondes Seguel',
  'Cristián Beltrán Oviedo', 'Cristina Rozas Urrutia', 'Macarena Toledo', 'Marco Ulloa',
];
const EMPRESAS_ST = ['Mindray Chile', 'Importadora ACME', 'BioMédica Sur', 'TecnoSalud Ltda.'];
const CLASIFICACIONES = ['Crítico', 'Relevante', 'No crítico'];

const MARCAS_GRILLA = ['X', 'R', 'PM', 'RA', null];

/* ---- Helpers de fecha ---- */
const HOY = new Date('2026-05-21T12:00:00.000Z');
function diasAtras(d) { return new Date(HOY.getTime() - d * 86400000); }
function iso(d) { return d.toISOString(); }

/* ---- Generación de un equipo ---- */
function nuevoEquipo(i, estado, conGarantia) {
  const fam = pick(FAMILIAS);
  const servicio = pick(SERVICIOS);
  const creado = diasAtras(30 + Math.floor(rng() * 335)); // creación en los últimos ~12 meses
  const grilla = {};
  for (let m = 1; m <= 12; m++) {
    grilla[m] = rng() < 0.45 ? pick(MARCAS_GRILLA.slice(0, 4)) : null;
  }
  const diasEnEstado = (estado === 'Operativo' || estado === 'DeBaja')
    ? 5 + Math.floor(rng() * 120)
    : Math.floor(rng() * 75); // los no-operativos abarcan <30 y >30 días
  const estadoDesde = iso(diasAtras(diasEnEstado));

  const eq = {
    uuid: uuid(),
    id: 1000 + i,
    fam, famOriginal: fam,
    carpeta: 100 + i,
    inventario: 'INV-' + pad(20000 + i * 7, 5),
    nombre: `${fam} ${pick(['A', 'B', 'C', 'Plus', 'Pro', 'XR'])}`,
    servicio,
    unidad: pick(UNIDADES),
    ubicacion: `${servicio} · ${pick(UNIDADES)}`,
    procedencia: pick(['Donación', 'Compra MINSAL', 'Compra hospital', 'Comodato']),
    marca: pick(MARCAS),
    modelo: 'M-' + pad(Math.floor(rng() * 900) + 100),
    serie: 'SN' + pad(700000 + i * 131, 7),
    anio: String(2014 + Math.floor(rng() * 11)),
    vidaUtil: String(1 + Math.floor(rng() * 10)) + ' años',
    clasificacion: pick(CLASIFICACIONES),
    enu: '',
    observacion: rng() < 0.3 ? 'Equipo con accesorios incompletos (ñandú/áéíóú test).' : '',
    frecuencia: pick(FRECUENCIAS),
    responsableMaster: pick(TECNICOS),
    enGarantia: conGarantia,
    garantiaHasta: conGarantia ? iso(diasAtras(-180 - Math.floor(rng() * 200))) : null,
    garantiaProveedor: conGarantia ? pick(MARCAS) + ' Servicio Oficial' : '',
    estado,
    estadoDesde,
    esSlot: false,
    grilla,
    historial: [],
    eventos: [],
    correctivos: [],
    pendientesIds: [],
  };

  // Evento de creación inferido (para alimentar 3.10 retroactivo).
  eq.eventos.push({
    id: uuid(), ts: iso(creado), tsRegistro: iso(creado),
    tipo: 'GENERICO', payload: { desc: 'Alta de equipo (creación inferida).' },
  });

  // Historial de MP para ~70% de los equipos.
  if (rng() < 0.7) {
    const nMP = 1 + Math.floor(rng() * 4);
    for (let k = 0; k < nMP; k++) {
      const f = diasAtras(20 + Math.floor(rng() * 320));
      const resultado = pick(['SI', 'SI', 'SI', 'NO', 'C1', 'C2', 'C3', 'C5']);
      eq.historial.push({
        id: uuid(),
        fecha: iso(f), fechaEvento: iso(f), fechaRegistro: iso(f),
        mes: f.getUTCMonth() + 1,
        resultado,
        ejecutor: pick(TECNICOS),
        obs: resultado === 'SI' ? 'MP ejecutada sin observaciones.' : 'Pendiente de gestión.',
        estadoFinal: resultado === 'SI' ? 'Operativo' : null,
        tipoBaja: null, correctivoUuid: null, importadoDelMaestro: false,
        motivoCambioEjecutor: null,
      });
      eq.eventos.push({
        id: uuid(), ts: iso(f), tsRegistro: iso(f),
        tipo: 'MP', payload: { resultado, ejecutor: eq.historial[k].ejecutor, mes: eq.historial[k].mes },
      });
    }
  }

  // Para equipos no-operativos: evento ESTADO + ciclo correctivo abierto en algunos.
  if (['NoOperativo', 'ServicioTecnico', 'Recepcionado'].includes(estado)) {
    eq.eventos.push({
      id: uuid(), ts: estadoDesde, tsRegistro: estadoDesde,
      tipo: 'ESTADO', payload: { a: estado, origen: 'SIMULADO' },
    });
    if (rng() < 0.6) {
      const fSol = diasAtras(diasEnEstado + 3);
      const ciclo = {
        uuid: uuid(), abierto: true, enGarantia: conGarantia,
        solicitud: {
          fechaEvento: iso(fSol), fechaRegistro: iso(fSol),
          folioSigem: '26-' + pad(1000 + i, 4),
          responsable: pick(TECNICOS),
          observaciones: 'Falla detectada en ronda clínica.',
        },
        envios: [], recepciones: [], reparacion: null, eventos: [],
        creado: iso(fSol), cerrado: null, __migradoV34: true,
      };
      if (estado === 'ServicioTecnico' || estado === 'Recepcionado') {
        const fEnv = diasAtras(diasEnEstado + 1);
        ciclo.envios.push({
          uuid: uuid(), fechaEvento: iso(fEnv), fechaRegistro: iso(fEnv),
          numeroEnvio: String(500 + i), empresaST: pick(EMPRESAS_ST),
          responsable: pick(TECNICOS), observaciones: '', recepcionUuid: null, cerrado: false,
        });
      }
      eq.correctivos.push(ciclo);
    }
  }

  return eq;
}

/* ---- Slots disponibles ---- */
function nuevoSlot(i) {
  return {
    uuid: uuid(), id: 9000 + i, fam: '', famOriginal: '', carpeta: null,
    inventario: '', nombre: 'Slot disponible ' + (i + 1), servicio: pick(SERVICIOS),
    unidad: '', ubicacion: '', procedencia: '', marca: '', modelo: '', serie: '',
    anio: '', vidaUtil: '', clasificacion: '', enu: '', observacion: '',
    frecuencia: '', responsableMaster: '', enGarantia: false, garantiaHasta: null,
    garantiaProveedor: '', estado: 'Slot', estadoDesde: null, esSlot: true,
    grilla: Object.fromEntries(Array.from({ length: 12 }, (_, k) => [k + 1, null])),
    historial: [], eventos: [], correctivos: [], pendientesIds: [],
  };
}

/* ---- Construcción del dataset ---- */
const equipos = [];
// Distribución: mayoría operativos, resto repartido en los demás estados.
const plan = [];
for (let k = 0; k < 30; k++) plan.push('Operativo');
for (let k = 0; k < 8; k++) plan.push('NoOperativo');
for (let k = 0; k < 7; k++) plan.push('ServicioTecnico');
for (let k = 0; k < 4; k++) plan.push('Recepcionado');
for (let k = 0; k < 3; k++) plan.push('FueraDeServicio');
for (let k = 0; k < 3; k++) plan.push('DeBaja');
// 55 equipos reales + 5 slots = 60 registros.
plan.forEach((estado, i) => {
  equipos.push(nuevoEquipo(i, estado, rng() < 0.18));
});
for (let k = 0; k < 5; k++) equipos.push(nuevoSlot(k));

/* ---- Pendientes de prueba ---- */
const pendientes = [];
function nuevoPendiente(desc, estado, venceDias, equipoUuid, asignado) {
  const creado = diasAtras(10 + Math.floor(rng() * 30));
  const p = {
    id: uuid(), tipo: 'general', descripcion: desc, equipoUuid: equipoUuid || null,
    asignado: asignado || '', estado,
    creado: iso(creado),
    vence: venceDias == null ? null : iso(diasAtras(-venceDias)),
    log: [{ ts: iso(creado), nota: 'Creado' }],
    subtareas: [], meta: null,
  };
  if (estado === 'Cerrado') { p.cerrado = iso(diasAtras(2)); p.cerradoEn = p.cerrado; }
  pendientes.push(p);
  if (equipoUuid) {
    const e = equipos.find(x => x.uuid === equipoUuid);
    if (e) e.pendientesIds.push(p.id);
  }
  return p;
}
const eqNoOp = equipos.filter(e => e.estado === 'NoOperativo');
nuevoPendiente('Solicitar repuesto a proveedor (ñ/áéíóú).', 'Abierto', -8, eqNoOp[0]?.uuid, TECNICOS[0]);
nuevoPendiente('Confirmar cotización con servicio técnico.', 'EnCurso', 2, eqNoOp[1]?.uuid, TECNICOS[1]);
nuevoPendiente('Esperando autorización de jefatura.', 'Esperando', 10, null, TECNICOS[1]);
nuevoPendiente('Revisar diferencias del último maestro.', 'Abierto', 1, null, '');
nuevoPendiente('Gestión cerrada de ejemplo.', 'Cerrado', null, eqNoOp[0]?.uuid, TECNICOS[2]);
nuevoPendiente('Pendiente vencido sin responsable.', 'Abierto', -20, null, '');

/* ---- Asignación mensual de prueba ---- */
const periodo = `${HOY.getUTCFullYear()}-${pad(HOY.getUTCMonth() + 1)}`;
const asign = {
  __meta: {
    archivo: 'Plantilla_Asignacion_demo.xlsx', fechaCarga: iso(diasAtras(4)),
    mes: HOY.getUTCMonth() + 1, anio: HOY.getUTCFullYear(),
    total: 0, matcheados: 0, sinMatch: [], tecnicos: {},
  },
};
equipos.filter(e => !e.esSlot && e.estado !== 'DeBaja').forEach((e, idx) => {
  const t = TECNICOS[idx % 6]; // responsables repetidos para probar agrupaciones
  asign[e.uuid] = t;
  asign.__meta.total++; asign.__meta.matcheados++;
  asign.__meta.tecnicos[t] = (asign.__meta.tecnicos[t] || 0) + 1;
});

/* ---- Contactos de prueba ---- */
const contactos = {};
[SERVICIOS[0], SERVICIOS[1], SERVICIOS[4]].forEach(sv => {
  contactos[sv] = {
    supervisor: { nombreCompleto: 'María José Pérez', correo: 'mjperez@hhha.cl', anexo: '2451', celular: '+56 9 1111 2222' },
    encargadoEquipos: { nombreCompleto: 'Juan Carlos Soto', correo: '', anexo: '2460', celular: '' },
    jefeCR: { nombreCompleto: '', correo: '', anexo: '', celular: '' },
    notas: 'Contacto de demostración.',
  };
});

/* ---- Salida en formato backup ---- */
const backup = {
  appVersion: '3.0.0-it1',
  schemaVersion: 1,
  exportedAt: iso(HOY),
  _datasetDemo: true,
  _generadoPor: 'pruebas/generar_dataset.js (Fase 0.7)',
  equipos,
  pendientes,
  asignaciones: { [periodo]: asign },
  contactos,
  session: { archivoCargado: 'maestro_demo_2026.xlsx', fechaCarga: iso(diasAtras(4)), sheet: 'PMP2026' },
};

const outPath = path.join(__dirname, '..', 'dataset_pruebas.json');
fs.writeFileSync(outPath, JSON.stringify(backup, null, 2), 'utf8');
console.log(`OK · ${equipos.length} equipos (${equipos.filter(e => e.esSlot).length} slots) · ${pendientes.length} pendientes · escrito en ${outPath}`);
