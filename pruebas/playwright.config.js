// Configuración del runner de pruebas del contrato funcional (Fase 0.5).
const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir: __dirname,
  testMatch: /contrato_funcional\.spec\.js/,
  timeout: 30000,
  fullyParallel: true,
  workers: 4,
  reporter: [['list'], ['json', { outputFile: __dirname + '/_resultados.json' }]],
  use: {
    headless: true,
    ignoreHTTPSErrors: true,
  },
  webServer: {
    command: 'node _server.js',
    cwd: __dirname,
    port: 4321,
    reuseExistingServer: true,
  },
});
