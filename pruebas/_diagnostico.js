// Diagnóstico Fase 0.1/0.3: recorre todas las vistas con el dataset cargado,
// captura consola (errores/warnings) y genera capturas en snapshots/before/.
const { chromium } = require('@playwright/test');
const { openApp } = require('./_helpers.js');
const path = require('path');

const VISTAS = ['dash', 'inv', 'pmp', 'ciclos', 'entregas', 'tareas', 'reportes', 'agenda', 'config'];

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  const log = [];
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') log.push(`[${m.type()}] ${m.text()}`); });
  page.on('pageerror', e => log.push(`[pageerror] ${e}`));

  await openApp(page, { dataset: true });

  for (const v of VISTAS) {
    await page.evaluate(view => window.__pmp.Router.go(view), v);
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.resolve(__dirname, '..', 'snapshots', 'before', `${v}.png`), fullPage: true });
  }

  // Captura de ficha de equipo y modal de registrar MP
  const uuid = await page.evaluate(() => window.__pmp.STATE.equipos.find(e => e.estado === 'ServicioTecnico').uuid);
  await page.evaluate(u => window.__pmp.openFicha ? window.__pmp.openFicha(u) : window.__pmp.Router.go('inv'), uuid);
  await page.waitForTimeout(500);

  console.log('=== Consola (errores/warnings) durante recorrido de 9 vistas ===');
  if (!log.length) console.log('  (sin errores ni warnings de consola)');
  log.forEach(l => console.log('  ' + l));
  console.log(`\n=== ${VISTAS.length} capturas escritas en snapshots/before/ ===`);

  await browser.close();
})();
