# Resultados de ejecución del contrato funcional

**Última ejecución:** 2026-05-21
**Build auditado:** `PMP_V3_R10.html` (original, sin modificaciones — Fase 0)
**Runner:** Playwright 1.56.1 + Chromium 141 · `pruebas/contrato_funcional.spec.js`

## Resumen

| Métrica | Valor |
|---|---|
| Casos totales | 34 |
| **Pasados** | **34** |
| Fallados | 0 |
| Inestables (flaky) | 0 |
| Omitidos | 0 |
| Duración | ~13,6 s |

**Resultado: 34/34 PASA** sobre el HTML original.

## Detalle por caso (ejecución inicial — línea base Fase 0)

| ID | Caso | Resultado |
|---|---|---|
| T01 | La app bootea y muestra el Dashboard | ✅ PASA |
| T02 | Primera carga sin usuario abre el modal de identificación | ✅ PASA |
| T03 | Persistencia: los datos sobreviven a una recarga (F5) | ✅ PASA |
| T04 | Estado vacío: Dashboard sin equipos muestra empty state | ✅ PASA |
| T05 | Registrar MP "SI" agrega historial y deja equipo Operativo | ✅ PASA |
| T06 | Registrar MP sin ejecutor produce error y no guarda | ✅ PASA |
| T07 | Causal C3 abre el modal de vinculación a ciclo | ✅ PASA |
| T08 | Editar un registro MP existente actualiza la observación | ✅ PASA |
| T09 | Crear solicitud → equipo NoOperativo + pendiente automático | ✅ PASA |
| T10 | Solicitud sin folio SIGEM es rechazada | ✅ PASA |
| T11 | Flujo solicitud→envío→recepción→reparación cierra el ciclo | ✅ PASA |
| T12 | BUG PRE-EXISTENTE: vinculación C2 (crear ciclo nuevo) lanza error | ✅ PASA *(verifica el bug T-01)* |
| T13 | Crear pendiente desde la vista Pendientes | ✅ PASA |
| T14 | Crear pendiente sin descripción es rechazado | ✅ PASA |
| T15 | Cambiar estado de un pendiente queda en el log | ✅ PASA |
| T16 | Subtareas y notas se agregan y persisten | ✅ PASA |
| T17 | Filtro por estado en la vista Pendientes | ✅ PASA |
| T18 | Filtro por estado muestra solo equipos de ese estado | ✅ PASA |
| T19 | Combinar filtros estado + servicio (AND entre dimensiones) | ✅ PASA |
| T20 | Búsqueda libre en Inventario filtra por texto | ✅ PASA |
| T21 | Limpiar filtros restaura el listado completo | ✅ PASA |
| T22 | Vista rápida "En servicio técnico ahora" aplica el preset | ✅ PASA |
| T23 | Ctrl+K abre la paleta de comandos | ✅ PASA |
| T24 | Buscar un equipo por nombre devuelve resultados | ✅ PASA |
| T25 | Búsqueda insensible a tildes (normalización NFD) | ✅ PASA |
| T26 | Los conteos del Dashboard coinciden con los datos reales | ✅ PASA |
| T27 | Click en un KPI del Dashboard navega al Inventario filtrado | ✅ PASA |
| T28 | Exportar Inventario filtrado descarga un .xlsx | ✅ PASA |
| T29 | Importar maestro inválido (sin encabezados) es rechazado | ✅ PASA |
| T30 | Importar maestro válido agrega/actualiza equipos | ✅ PASA |
| T31 | "Borrar todos los datos" pide confirmación antes de ejecutar | ✅ PASA |
| T32 | Restaurar backup pide confirmación (acción destructiva) | ✅ PASA |
| T33 | Equipo >30d en estado crítico genera alerta danger | ✅ PASA |
| T34 | revisarEquiposVencidos crea pendientes (idempotente) | ✅ PASA |

## Notas

- **Diagnóstico de consola:** recorrido automatizado de las 9 vistas con el
  dataset cargado → **0 errores y 0 warnings de consola**.
- **T12** valida deliberadamente el bug pre-existente **T-01** descrito en
  `FASE_0_REPORTE.md` (la vinculación de causal C2 está rota). El test
  comprueba el comportamiento *actual*; cuando la Fase 1 corrija T-01, este
  caso se actualizará para verificar el comportamiento correcto.
- Las pruebas de Excel (T28, T30) corren gracias a que el harness vendorea
  SheetJS/JSZip localmente. En el HTML real, esas funciones dependen de CDN y
  fallarían sin conexión (hallazgo **T-04**).

Este archivo se regenerará al cierre de cada fase con los resultados de la
ejecución más reciente.
