/**
 * _helpers.js — utilidades compartidas del contrato funcional.
 *
 * - openApp(page, opts): carga la herramienta con CDN vendoreado vía route
 *   interception (el entorno bloquea los CDN reales), siembra localStorage y
 *   espera el boot.
 *   opts.dataset  : true para precargar dataset_pruebas.json (default false)
 *   opts.usuario  : nombre del usuario sembrado (default 'Cristián Beltrán Oviedo')
 *   opts.skipBoot : true para NO sembrar usuario (probar modal de identificación)
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const PORT = process.env.PMP_TEST_PORT || 4321;
const HTML = `http://localhost:${PORT}/PMP_V3_R10.html`;
const XLSX_LOCAL = path.join(ROOT, 'node_modules', 'xlsx', 'dist', 'xlsx.full.min.js');
const JSZIP_LOCAL = path.join(ROOT, 'node_modules', 'jszip', 'dist', 'jszip.min.js');
const DATASET = JSON.parse(fs.readFileSync(path.join(ROOT, 'dataset_pruebas.json'), 'utf8'));

const USUARIO_DEFAULT = 'Cristián Beltrán Oviedo';

async function routeCdn(page) {
  // SheetJS y JSZip: servir builds locales (el CDN real está bloqueado).
  await page.route(/cdn\.sheetjs\.com\/.*xlsx.*\.js/, route =>
    route.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(XLSX_LOCAL) }));
  await page.route(/cdnjs\.cloudflare\.com\/.*jszip.*\.js/, route =>
    route.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(JSZIP_LOCAL) }));
  // Iconos y fuentes: no son necesarios para la lógica; responder vacío y rápido.
  await page.route(/tabler-icons.*\.css/, route =>
    route.fulfill({ contentType: 'text/css', body: '' }));
  await page.route(/fonts\.googleapis\.com\/.*/, route =>
    route.fulfill({ contentType: 'text/css', body: '' }));
}

async function openApp(page, opts = {}) {
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page._pmpErrors = errors;

  await routeCdn(page);

  const usuario = opts.skipBoot ? null : (opts.usuario || USUARIO_DEFAULT);
  const dataset = opts.dataset ? DATASET : null;

  await page.addInitScript(({ usuario, dataset }) => {
    try {
      const P = 'pmp.v3.';
      if (usuario) {
        localStorage.setItem(P + 'usuario', usuario);
        localStorage.setItem(P + 'ultimaApertura', new Date().toISOString().slice(0, 10));
      }
      if (dataset) {
        localStorage.setItem(P + 'equipos', JSON.stringify(dataset.equipos));
        localStorage.setItem(P + 'pendientes', JSON.stringify(dataset.pendientes));
        localStorage.setItem(P + 'asignaciones', JSON.stringify(dataset.asignaciones));
        localStorage.setItem(P + 'contactos', JSON.stringify(dataset.contactos));
        localStorage.setItem(P + 'session', JSON.stringify(dataset.session));
        localStorage.setItem(P + 'meta', JSON.stringify({ schemaVersion: 1, appVersion: dataset.appVersion }));
      }
    } catch (e) { /* noop */ }
  }, { usuario, dataset });

  await page.goto(HTML, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__pmp && document.querySelector('#app') && !document.querySelector('#app').hidden, null, { timeout: 10000 });
  await page.waitForTimeout(750); // dejar correr los setTimeout del boot
}

/** Cierra cualquier modal abierto haciendo click en su botón .close. */
async function cerrarModales(page) {
  await page.evaluate(() => {
    document.querySelectorAll('#modals .backdrop .modal-h .close').forEach(b => b.click());
  });
  await page.waitForTimeout(250);
}

module.exports = { openApp, cerrarModales, routeCdn, DATASET, USUARIO_DEFAULT, HTML, ROOT };
