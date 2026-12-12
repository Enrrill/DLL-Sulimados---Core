---
status: revisar
type: documento
tags:
  - produccion
  - backend
  - api
  - limitaciones
  - mejoras
created: 2026-12-12
version: 0.1
---

# 22 Producción — alcance, limitaciones y mejoras

Documento de cierre del núcleo de `production` (RF-30 a RF-32, RF-34 y RF-35), implementado por Gaby e integrado en el `develop` del fork. Resume qué quedó funcionando, qué límites tiene hoy y qué conviene mejorar antes de exponer el módulo al frontend.

## Estado de integración

| Dominio | Rama o PR | Estado |
| --- | --- | --- |
| Sales pedidos (Enrrill) | `feature/api-sales-pedidos-enrrill` | Integrado en `develop` |
| Sales clientes y cobros (Luis) | `feature/api-sales-clientes-cobros-luis` | Integrado en `develop` el 2026-12-12; el PR #27 del repo original queda abierto y será absorbido por el resumen |
| Production máquinas (Pablo) | PR #16 | Integrado en `develop` |
| Production órdenes (Gaby) | PR #18 | Integrado en `develop` |
| Core usuarios y locales (Gaby) | PR #17 | Integrado en `develop` |
| Dashboard de reportes | PR #26 del repo original | Incorporado a la rama de resumen |

La rama de integración es `feature/api-sales-production-resumen`, creada desde `develop` y sincronizada con `upstream/develop`.

## Alcance implementado

| Dominio | Funcionalidad | Archivos principales |
| --- | --- | --- |
| Órdenes | Alta directa o desde pedido, código por local, inicio, actualización, anulación, cierre con costeo e ingreso a stock; aviso a ventas al terminar | `services/orden.py`, `views_orden.py`, `serializers/orden.py` |
| Pasos | Ruta multi-local encadenada, asignación de trabajador, inicio y término con control de secuencia | `services/paso.py`, `views_paso.py`, `serializers/paso.py` |
| Consumos | Consumo por lote o por stock, desperdicio con motivo y movimiento de inventario asociado | `services/consumo.py`, `views_consumo.py`, `serializers/consumo.py` |
| API | Viewsets delgados con RBAC y alcance multi-local | `views_*.py` |
| Pruebas | 61 pruebas nuevas de servicios y API para órdenes, pasos y consumos | `tests/test_orden.py`, `tests/test_paso.py`, `tests/test_consumo.py` |

## Limitaciones actuales

| Tema | Comportamiento actual | Impacto | Mitigación |
| --- | --- | --- | --- |
| Costo de consumos sobre stock | Solo los consumos desde `Lote` aportan a `costo_materiales`; los consumos desde `inventory.Stock` aportan `0` porque `Stock` no guarda costo | El costo del cierre puede quedar subestimado | Integrar la valorización de inventario al calcular el costo |
| Tarifa de mano de obra | `costo_horas` usa `tarifa_hora` opcional o `settings.PRODUCCION_TARIFA_HORA`; si no se configura, vale `0` | Un cierre sin tarifa no refleja el costo real | Guardar tarifas por local o por tipo de trabajador en base de datos |
| Conversión USD/VES | El cierre exige una `TasaCambio` vigente cuando la moneda no coincide | Sin tasa vigente el cierre falla | Precargar la tasa y reutilizarla durante todo el cierre |
| Funciones de actualización | `actualizar_orden` y `actualizar_paso` no están exportadas en la fachada `services/__init__.py` porque ese archivo pertenece al Hito 0 | Las vistas importan desde el submódulo y la fachada queda incompleta | Exportarlas en la fachada cuando el dueño del Hito 0 lo habilite |
| Trabajador asignado | No se valida que el trabajador pertenezca al local del paso mediante `TrabajadorLocal` | Se puede asignar un trabajador fuera de su local | Validar la asignación contra RRHH y el alcance del local |
| Motivo de anulación | El motivo se envía al hook de auditoría, pero no se persiste en `OrdenProduccion` | Consultar el motivo requiere ir a la bitácora | Agregar un campo de anulación o consultar siempre la auditoría |
| Registro de rutas | `production/urls.py` no se modificó; el registro de viewsets queda para el Hito 2 | Los endpoints aún no están expuestos al frontend | Registrar órdenes, pasos y consumos en el router del módulo |
| Lote vencido | Al consumir un lote vencido se marca `VENCIDO` y el rollback depende de la transacción externa | Si se llama fuera de `atomic`, la marca puede quedar aplicada | Documentar y exigir el uso dentro de una transacción, o aislar la operación |

## Mejoras propuestas

| Prioridad | Mejora | Motivo | Responsable sugerido |
| --- | --- | --- | --- |
| P1 | Registrar los viewsets en `production/urls.py` | Sin rutas el frontend no puede consumir el módulo | Hito 2 |
| P1 | Exportar `actualizar_orden` y `actualizar_paso` en la fachada | Mantener una única puerta de entrada a los servicios | Dueño del Hito 0 |
| P1 | Costear consumos sobre `Stock` con la valorización de inventario | Evitar cierres con costo incompleto | Backend |
| P2 | Configurar tarifas de mano de obra por local | El costo por hora no debería depender de un valor global | Base de datos y backend |
| P2 | Validar `TrabajadorLocal` al asignar pasos | Evitar asignaciones fuera del alcance del local | Backend y RRHH |
| P2 | Persistir el motivo de anulación en la orden | Facilitar reportes y consultas sin depender de auditoría | Base de datos y backend |
| P3 | Reutilizar una sola `TasaCambio` por cierre | Evitar consultas repetidas y variaciones dentro del mismo cierre | Backend |
| P3 | Actualizar la guía de APIs y la colección de Bruno | Mantener el contrato visible para frontend y QA | Backend |
| P3 | Agregar pruebas de integración ventas → producción → inventario | Cubrir el flujo completo con stock real | Backend |

## Cómo verificar

```bash
venv\Scripts\python.exe -m pytest -q
venv\Scripts\flake8.exe backend/ manage.py
venv\Scripts\python.exe manage.py check
venv\Scripts\python.exe manage.py makemigrations --check --dry-run
```

Resultado esperado al cierre de este documento:

- `545 passed, 4 subtests passed`.
- `flake8` sin hallazgos.
- `manage.py check` sin issues.
- Sin migraciones pendientes.

## Referencias

- [03 Requerimientos del sistema](03-requerimientos-del-sistema.md) — RF-30 a RF-35.
- [04 Arquitectura del monolito modular](04-arquitectura-del-monolito-modular.md) — capa de servicios y fachadas.
- [06b.6 Producción](ddl/06b.6-produccion.md) — esquema y restricciones del módulo.
- [Tareas del grupo backend de sales y producción](tasks/tareas-grupo-backend-sales-production.md) — plan operativo por integrante.
- [PR #18 — órdenes, pasos y consumos](https://github.com/Enrrill/DLL-Sulimados---Core/pull/18).
- [PR #27 — clientes y cobros de Luis](https://github.com/Marcelo3246/Sublimaciones/pull/27).
