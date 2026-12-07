# Auditoría — Lentitud anormal de la suite de pruebas

**Fecha:** 2026-12-03
**Alcance:** suite completa de `pytest` (214 tests) y configuración de pruebas del backend.
**Estado:** causa raíz identificada, corregida y verificada (214 tests en <35 s).

---

## 1. Resumen ejecutivo

La suite no estaba colgada: pasaba la mayor parte del tiempo hasheando
contraseñas con PBKDF2. Django 6.1 usa **1.500.000 iteraciones** y, en el
equipo auditado, cada `create_user` costaba **~3,24 s**. Con **~656**
creaciones de usuario repartidas en los `setUp`, el coste solo en hashing
rondaba **35 minutos**. En equipos más rápidos bajaba al rango reportado
de 20–30 minutos.

El problema se amplificó por dos decisiones de configuración:

1. `pyproject.toml` apuntaba a `backend.config.settings`, que carga `.env`
   y prioriza `DATABASE_URL`: los tests podían ejecutarse contra Neon.
2. `.env.example` traía `DATABASE_URL` con un valor de ejemplo no vacío,
   de modo que copiar la plantilla podía enviar la suite a un host remoto.

No existía `settings_test.py`, ni `conftest.py`, ni override de
`PASSWORD_HASHERS`, ni `setUpTestData`, ni `--reuse-db`.

---

## 2. Evidencia medida

| Medición | Resultado |
| --- | --- |
| Versión de Django | 6.1.3 |
| Hasher por defecto | `PBKDF2PasswordHasher` |
| Iteraciones | 1.500.000 |
| Tiempo por hash | ~3,24 s |
| 10 hashes | ~38,9 s |
| Tests colectados | 214 |
| `create_user` ejecutados en la suite | ~656 |
| Coste estimado solo en hashing | ~35 min |

Comando usado para medir:

```bash
python -c "import os,django,time; \
os.environ.setdefault('DJANGO_SETTINGS_MODULE','backend.config.settings'); \
django.setup(); from django.contrib.auth.hashers import make_password; \
t=time.time(); [make_password('x') for _ in range(10)]; \
print(round(time.time()-t,3))"
```

No se encontraron `sleep`, bucles infinitos, llamadas de red ni esperas
activas en los tests. El tiempo era CPU puro de hashing.

---

## 3. Causa raíz

**Los tests crean usuarios en cada `setUp` con el hasher de producción.**

El patrón se repite en toda la suite y se multiplica en los archivos con
más tests y más usuarios por escenario. La causa no es un test aislado,
sino una práctica colectiva sin presupuesto de rendimiento ni aislamiento
de configuración.

---

## 4. Factores secundarios

| Factor | Efecto |
| --- | --- |
| `settings.py` prioriza `DATABASE_URL` (`0a0dd30`) | `pytest` podía crear la BD de test en Neon. |
| `.env.example` con `DATABASE_URL` no vacía | Copiar la plantilla podía apuntar a un host remoto. |
| Workaround documentado en `0791831` | Solo corregía el comando (`DATABASE_URL= pytest`), no el código. |
| Sin `settings_test.py` ni `conftest.py` | Nada impedía volver a ejecutar tests contra producción. |
| `setUp` en lugar de `setUpTestData` | Usuarios y catálogo se recreaban en cada test. |
| Sin `--reuse-db` | La BD de test se recreaba en cada ejecución. |
| Sin `faulthandler_timeout` | Un futuro cuelgue no dejaba traza útil. |

---

## 5. Reparto del coste por archivo y autor

| Archivo | Autor principal | Tests | Usuarios/test | Hashes | Tiempo aprox. |
| --- | --- | ---: | ---: | ---: | ---: |
| `test_transferencia.py` | Luis (`sunshinebyun`, `039687e`) | 64 | 6 | 384 | ~21 min |
| `test_stock.py` | Enrrill (`213a806`) | 29 | 4 | 116 | ~6 min |
| `test_valorizacion.py` | Pablo (`4931b54`) | 24 | 3 | 72 | ~4 min |
| `test_lote.py` | Gaby (`5cdfa2c`) | 26 | 2 | 52 | ~3 min |
| Resto de apps | varios (`6cab31a`) | 71 | ~1 | ~32 | ~2 min |

Los conteos salen de `git log --follow` por archivo y del número de
`create_user` estáticos en cada `setUp`.

---

## 6. Responsabilidad y llamado de atención

- **Mayor contribuyente individual: Luis (`sunshinebyun`).**
  `test_transferencia.py` concentra ~59 % del hashing (~21 min) por crear
  seis usuarios en el `setUp` de 64 tests.
- **Responsable de configuración: Enrrill.**
  Introdujo la prioridad de `DATABASE_URL` en `settings.py` y el valor de
  ejemplo no vacío en `.env.example` (`0a0dd30`). El arreglo de `0791831`
  fue un parche de documentación, no una corrección en código.
- **Gaby y Pablo** replicaron el patrón en `test_lote.py` y
  `test_valorizacion.py`.
- **Equipo y revisión de PR:** no hubo presupuesto de rendimiento ni
  revisión del patrón de fixtures.

**Llamado de atención formal:** no es aceptable crear usuarios en `setUp`
sin justificación, ni ejecutar la suite contra Neon o contra el `.env` de
producción. Todo PR que agregue tests debe reportar el comando ejecutado y
el tiempo de la suite. Las reglas vinculantes quedan en
[15 Normas de pruebas](../15-normas-de-pruebas.md).

---

## 7. Corrección aplicada

1. `backend/config/settings_test.py` fuerza PostgreSQL local, ignora
   `DATABASE_URL` y usa `MD5PasswordHasher` solo en tests.
2. `conftest.py` falla si el hasher no es rápido o si el host de BD no es
   local.
3. `pyproject.toml` usa `settings_test`, `--reuse-db` y
   `faulthandler_timeout = 120`.
4. Los tests de inventario mueven usuarios, locales y catálogo inmutable a
   `setUpTestData`; el estado mutable queda en `setUp`.
5. `.env.example` deja `DATABASE_URL` vacía por defecto.
6. Se documentan las normas en [15 Normas de pruebas](../15-normas-de-pruebas.md).

### 7.1 Resultado medido

| Escenario | Comando | Tiempo |
| --- | --- | ---: |
| Primera ejecución (crea la BD de test) | `pytest -q` | 29,84 s |
| Reutilizando la BD de test | `pytest -q` | 15,47 s |
| Reconstrucción de la BD de test | `pytest --create-db` | 33,93 s |

Los 214 tests pasaron en todos los escenarios. `flake8 backend/ manage.py
conftest.py` y `python manage.py check` quedaron limpios. Los tiempos varían
según la máquina; el presupuesto de la norma es <2 min para la suite y <30 s
por archivo.

Resultado: de ~35 min estimados a menos de 35 s, sin conexiones a Neon y con
una traza automática si algo vuelve a tardar más de 120 s.

---

## 8. Prevención

- Usar `setUpTestData` para fixtures compartidos e inmutables.
- No crear usuarios en `setUp` salvo justificación explícita.
- No ejecutar tests contra Neon ni contra el `.env` de producción.
- Medir el tiempo de la suite en cada PR que agregue tests.
- Revisar en el PR el uso de hasher, base de datos y fixtures.

---

## 9. Referencias

- [15 Normas de pruebas](../15-normas-de-pruebas.md)
- [13 Instalación y entorno local](../13-instalacion-y-entorno-local.md)
- [11 Normas de código y POO](../11-normas-de-codigo-y-poo.md)
- [14 Convenciones de commits](../14-convenciones-de-commits.md)
