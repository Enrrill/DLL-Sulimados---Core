---
status: vigente
type: documento
tags:
  - autenticacion
  - sesiones
  - rf-01
created: 2026-12-07
version: 1.0
---

# Autenticación y sesiones

## Resumen

El módulo `core` gestiona la autenticación mediante JWT (`djangorestframework-simplejwt`), incluyendo inicio de sesión, renovación de tokens, revocación de *refresh tokens* y control de intentos fallidos (RF-01).

El control de intentos fallidos en el endpoint de autenticación (`api/v1/auth/token/`) aplica las siguientes reglas:

- Contabiliza los fallos en caché por combinación de usuario e IP (`login_failures:{username}:{ip}`).
- Tras cinco intentos fallidos, bloquea nuevos intentos durante 900 segundos y responde `HTTP 429`.
- Ante credenciales inválidas (usuario inexistente o contraseña incorrecta), responde `HTTP 401` con un mensaje genérico para evitar la enumeración de usuarios.
- Reinicia el contador de fallos tras un inicio de sesión exitoso.

## Sesión y cierre de sesión

La sesión de la aplicación opera con JWT en lugar de sesiones tradicionales de Django. El frontend almacena los tokens en `localStorage`, con un *access token* de 15 minutos y un *refresh token* de 7 días.

El backend expone un endpoint de cierre de sesión que registra el *refresh token* en la lista negra (*token blacklist*). El frontend invoca ese endpoint desde `cerrarSesion` (`frontend/src/services/auth.js`): limpia la sesión local de inmediato y envía el *refresh token* en segundo plano, de modo que un fallo del servidor no impide cerrar la sesión en el navegador.

## Dependencias de base de datos y caché

- **Base de datos SQL:** El inicio de sesión consulta la base de datos para validar al usuario y la lista negra de *refresh tokens* de SimpleJWT persiste en SQL. Para comprobar la revocación es necesario contar con conectividad a PostgreSQL y aplicar las migraciones de `rest_framework_simplejwt.token_blacklist`.
- **Caché de Django:** El contador de intentos fallidos utiliza la caché de Django, no la base de datos SQL. En despliegues con múltiples instancias o procesos se requiere una caché compartida (por ejemplo, Redis) para que los intentos no se cuenten por separado en cada proceso.
- **Entorno de pruebas:** La configuración `backend.config.settings_test` ignora `DATABASE_URL` y requiere PostgreSQL local, ya que las migraciones del proyecto usan esquemas no soportados por SQLite. La suite de pruebas no debe ejecutarse contra Neon ni contra la base de datos de producción.

## Verificaciones realizadas

1. El cierre de sesión del frontend invoca el endpoint de revocación y mantiene el borrado local aunque el servidor no responda.
2. La suite se ejecutó contra PostgreSQL local con `backend.config.settings_test`; las migraciones de `rest_framework_simplejwt.token_blacklist` están aplicadas.
3. Se cubrieron el inicio de sesión válido e inválido, la respuesta `HTTP 429` al superar el límite, el bloqueo por IP, el reinicio del contador y la revocación del *refresh token*.

## Verificaciones pendientes para producción

1. Confirmar que la caché configurada comparte el contador entre instancias si la aplicación se despliega con más de un proceso o servidor.

*Nota: No se incluyen credenciales ni valores de `.env` en este documento.*
