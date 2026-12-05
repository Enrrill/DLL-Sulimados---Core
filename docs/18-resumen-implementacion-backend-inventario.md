---
status: publicado
type: documento
tags:
  - inventario
  - backend
  - api
  - implementacion
created: 2026-12-02
version: 1.0
---

# 18 Resumen de la implementación del backend de inventario

Documento de cierre del módulo `inventory` (RF-16 a RF-24) más las lecturas de solo lectura de `catalog` (RF-17), construido por el Grupo Backend en cuatro ramas paralelas e integrado en `main`.

## Alcance entregado

| RF | Descripción | Dominio | Archivos |
| --- | --- | --- | --- |
| RF-16 | Alcance multi-local y permisos | Enrrill | `permissions.py`, `services/stock.py` |
| RF-17 | Consulta de stock y lecturas de `catalog` | Enrrill | `views_stock.py`, `serializers/stock.py`, `serializers/catalogo.py`, `catalog/urls.py` |
| RF-18 | Entradas con trazabilidad por lote | Gaby | `services/lote.py` |
| RF-19 | Consumo por medición | Gaby | `services/lote.py` |
| RF-20 | Desperdicio | Gaby | `services/lote.py` |
| RF-21 | Transferencias entre locales | Luis | `services/transferencia.py` |
| RF-22 | Estados híbridos por lote | Gaby | `services/lote.py`, `choices.py` |
| RF-23 | Valorización por promedio ponderado | Pablo | `services/valorizacion.py` |
| RF-24 | Niveles mínimos y alertas | Pablo | `services/valorizacion.py` |

## Arquitectura del módulo

```mermaid
graph TD
    V[Vistas DRF<br/>views_stock / views_lote / views_transferencia / views_valorizacion] --> F[Fachada<br/>inventory.services]
    F --> S[stock.py]
    F --> M[movimientos.py]
    F --> L[lote.py]
    F --> T[transferencia.py]
    F --> VZ[valorizacion.py]
    M --> VZ
    L --> M
    T --> M
    T --> L
```

- **Fachada única:** los dominios se comunican solo importando de `backend.apps.inventory.services`; ningún servicio escribe `Stock` o `Lote` directamente salvo el propio dominio que los posee.
- **`movimientos.py` es el núcleo compartido:** `entrada_a_stock()` y `salida_de_stock()` mueven saldos y registran `MovimientoStock`; `entrada_a_stock()` acepta `costo_unitario`/`moneda` opcionales que disparan el gancho de valorización (RF-23) sin duplicar cómputo con el camino propio de `lote.py`.
- **Seguridad (RF-16):** matriz RBAC en `permissions.py` (`PermisoInventario`), helpers `acceso_local_permitido()` y `locales_operables()`, y el permiso base `TienePermisoInventario` aplicado en todos los viewsets. Los usuarios `es_global` operan todos los locales.
- **Modelos:** se añadió `Lote.estado` (7 estados híbridos) y `Lote.motivo_desperdicio` con su check constraint (migración `0004`), coherente con `database/04_inventario.sql` y la documentación DDL.

## Endpoints

Prefijo global `/api/v1/`:

| Ruta | Viewset | Acciones |
| --- | --- | --- |
| `/inventory/stocks/` | `StockViewSet` | list, retrieve, `consolidado/` (solo `es_global`) |
| `/inventory/movimientos/` | `MovimientoStockViewSet` | list, retrieve |
| `/inventory/lotes/` | `LoteViewSet` | CRUD + `entrada/`, `consumo/`, `marcar-desperdicio/`, `estado/` |
| `/inventory/guias-transferencia/` | `GuiaTransferenciaViewSet` | list, retrieve, create, `despachar/`, `recibir/`, `rechazar/` |
| `/inventory/niveles-minimos/` | `NivelMinimoViewSet` | CRUD con scope local |
| `/inventory/alertas-stock/` | `AlertaStockViewSet` | list de alertas de reposición |
| `/inventory/valorizacion/` | `ValorizacionViewSet` | list del valor del inventario |
| `/catalog/{productos,variantes,materiales,categorias,subcategorias,unidades-medida,tallas,servicios}/` | viewsets de `catalog` | solo lectura (SAFE_METHODS) |

## Flujo de transferencia entre locales (RF-21)

```mermaid
stateDiagram-v2
    [*] --> BORRADOR: crear_guia
    BORRADOR --> EN_TRANSITO: despachar<br/>salidas en origen
    EN_TRANSITO --> RECIBIDA: recibir<br/>entradas en destino
    EN_TRANSITO --> RECHAZADA: rechazar<br/>reversa de salidas
    BORRADOR --> RECHAZADA: rechazar
    RECIBIDA --> [*]
    RECHAZADA --> [*]
```

## Calidad y pruebas

- **139 tests** en `backend/apps/inventory/tests/`: `test_modelos` (7), `test_stock` (24), `test_catalogo` (6), `test_lote` (22), `test_transferencia` (58), `test_valorizacion` (22). Suite completa del repositorio: **197 tests en verde**.
- `python manage.py check` y `flake8 backend/ manage.py` en verde.
- Los tests corren contra PostgreSQL local con `DATABASE_URL=` vacío; SQLite no sirve porque las migraciones ejecutan `CREATE SCHEMA`.
- **Fix de integración (Hito 2):** el correlativo de guías es por local (RF-54) pero `codigo_guia` tiene unicidad global, así que dos locales emitían `TRA-2026-000001` y chocaban. El código ahora incorpora el local de origen: `TRA-L01-2026-000001`.

## Distribución del trabajo

| Integrante | Rama | PR |
| --- | --- | --- |
| Enrrill | `feature/api-inventory-stock-enrrill` | #7 |
| Gaby | `feature/api-inventory-lotes-gaby` | #8 |
| Pablo | `feature/api-inventory-valorizacion-pablo` | #9 |
| Luis | `feature/api-inventory-transferencias-luis` | #10 |

El plan de tareas con el detalle por RF vive en `docs/tasks/tareas-grupo-backend-inventario.md` (integrado en `main` del fork; se traerá a `develop` con este documento).

## Decisiones diferidas

- La bitácora de auditoría (`audit`) queda pendiente: los servicios aceptan `usuario` y lo reservan para ese hook.
- `entrada_a_stock()` solo valúa cuando recibe `costo_unitario`; los llamadores actuales delegan la valorización en `lote.py`. Unificar el camino queda para cuando `purchasing` consume la fachada.
- Las guías no expusieron un endpoint `/lineas/` separado: las líneas viajan anidadas en el detalle de la guía.

## Referencias

- [03 Requerimientos del sistema](03-requerimientos-del-sistema.md) — RF-16 a RF-24.
- [04 Arquitectura del monolito modular](04-arquitectura-del-monolito-modular.md) — capa de servicios y fachadas.
- [11 Normas de código y POO](11-normas-de-codigo-y-poo.md) — estándares aplicados.
- [14 Convenciones de commits](14-convenciones-de-commits.md) — flujo Git y PRs.
- [Tareas del grupo backend de inventario](tasks/tareas-grupo-backend-inventario.md) — plan operativo por integrante.
