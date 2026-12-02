En este archivo esta la documentacion de los planteamientos y procesos llevados a cabo con respecto al segmento del programa que me toco desarrollar: Logica de autenticacion y validacion de usuario y contrasenia.

Cambios realizados con respecto al archivo de settings.py en la carpeta de backend, en la carpeta apps y en la carpeta config. 

Jerarquia de las carpetas: Sublimaciones -> backend -> apps -> config que es donde esta alojado el archivo.

El cambio aplicado fue en el segmento de THIRD_PARTY_APPS, mas especificamnente en la linea 55 de ese archivo.

Funcion: 'rest_framework_simplejwt.token_blacklist' habilita la lista negra de tokens de Simple JWT: permite invalidar refresh tokens antes de que expiren, por ejemplo al cerrar sesión o al rotar tokens. No afecta directamente los access tokens de corta vida, que siguen siendo válidos hasta su expiración.

Con la app activa, Simple JWT:

Registra cada refresh token o sliding token generado en OutstandingToken.

Antes de aceptar un refresh o sliding token, verifica que no esté en BlacklistedToken.

Permite que un logout real invalide el refresh token, impidiendo que se use nuevamente para obtener un nuevo access token.

Habilita el uso de BLACKLIST_AFTER_ROTATION.

| Modelo           | Función                                                                                                                       |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| OutstandingToken | Guarda los refresh/sliding tokens emitidos (tokens “vigentes” o emitidos). django-rest-framework-simplejwt.readthedocs+1      |
| BlacklistedToken | Guarda los tokens revocados; un token que aparece aquí se rechaza al validarse. django-rest-framework-simplejwt.readthedocs+1 |

Y en la linea 221 que estaba esto "rest_framework.authentication.SessionAuthentication" anteriormente.

Funcion: DEFAULT_AUTHENTICATION_CLASSES define los mecanismos de autenticación que DRF intenta usar por defecto para resolver request.user y request.auth. Si dejas únicamente JWTAuthentication, tus endpoints REST usarán exclusivamente JWT de Simple JWT para autenticar peticiones.

SessionAuthentication
SessionAuthentication usa el backend de sesiones nativo de Django: identifica al usuario mediante la cookie de sesión del navegador. Está pensado principalmente para clientes AJAX que operan en el mismo contexto de sesión que el sitio web, por ejemplo el Django Admin o una interfaz tradicional renderizada por Django.

Cuando está habilitado, DRF exige protección CSRF para peticiones no seguras —POST, PUT, PATCH, DELETE— realizadas mediante sesión.

| Aspecto                          | Con ambas clases                                                                        | Solo JWTAuthentication                                            |
| -------------------------------- | --------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Navegador con sesión de Django   | Puede autenticarse por cookie de sesión                                                 | Debe enviar un JWT válido                                         |
| Django Admin                     | Puede seguir funcionando para vistas basadas en sesión, pero no mediante DRF por sesión | DRF no reconocerá la sesión como autenticación                    |
| CSRF en APIs DRF                 | DRF aplica verificación CSRF en escrituras autenticadas por sesión                      | No se aplica la verificación CSRF propia de SessionAuthentication |
| Cliente móvil, SPA o API externa | Puede usar JWT                                                                          | Usa JWT                                                           |
| request.user                     | Puede provenir de sesión o JWT, según el primer esquema que autentique                  | Proviene del JWT                                                  |

DRF recorre las clases de autenticación en el orden definido y usa la primera que autentique la petición; por eso, tener ambas clases puede hacer que una petición con cookie de sesión se autentique por sesión incluso si también incluye un JWT.

Qué NO se rompe
Quitar SessionAuthentication no desactiva las sesiones de Django ni el django.contrib.sessions ni el Django Admin. Solamente indica a DRF que no debe usar sesiones como mecanismo de autenticación para sus vistas.

Tampoco elimina automáticamente la protección CSRF global de Django para formularios HTML tradicionales; el efecto específico es que DRF ya no aplicará la comprobación CSRF asociada a SessionAuthentication en las vistas DRF.

Dejar solo JWT es habitual para una API consumida por:

Aplicaciones móviles.

SPAs en React, Vue, Angular, etc.

Servicios externos.

APIs donde el frontend no comparte cookies de sesión con Django.

Cambios aplicados en el segmento de SIMPLE_JWT, mas especificamente en la linea 237.

Funcion: ACCESS_TOKEN_LIFETIME define cuánto tiempo permanece válido el access token que el cliente envía en cada petición mediante Authorization: Bearer <token>. Cambiarlo de timedelta(hours=8) a timedelta(minutes=15) reduce la ventana durante la cual un access token robado o filtrado puede usarse.

| Configuración         | Vigencia del access token | Efecto                                              |
| --------------------- | ------------------------- | --------------------------------------------------- |
| timedelta(hours=8)    | 8 horas                   | Un token emitido a las 14:00 expira a las 22:00 UTC |
| timedelta(minutes=15) | 15 minutos                | Un token emitido a las 14:00 expira a las 14:15 UTC |

Qué implica para el cliente
Con 15 minutos, el frontend debe refrescar el access token con más frecuencia usando el refresh

Access token de 15 minutos: vida corta; limita el impacto si se filtra.

Refresh token de 7 días: permite renovar el access token sin pedir credenciales otra vez durante una semana.

Rotación activada: cada refresco devuelve un refresh token nuevo, con expiración recalculada desde ese momento.

Blacklist tras rotación: el refresh token enviado al endpoint de refresco queda invalidado; no podrá volver a usarse. Requiere tener rest_framework_simplejwt.token_blacklist en INSTALLED_APPS.

Efecto sobre tokens ya emitidos
Cambiar la configuración no invalida retroactivamente los access tokens ya generados con 8 horas. Un access token anterior seguirá siendo válido hasta su propio exp; la nueva configuración aplica a los tokens emitidos después de reiniciar el servidor y aplicar la configuración.

&------------------------------------------------------------------------------------------------&

Cambios llevados a cabo en el archivo de permissions.py el cual se tuvo que crear en la carpeta de core, que esta en la carpeta de apps que a su vez esta en la carpeta de backend

Jerarquia de las carpetas: Sublimaciones -> backend -> apps -> core -> (archivo: permissions.py) 

Este módulo define dos clases de permisos reutilizables para DRF. Ambas heredan de BasePermission y controlan el acceso según el rol, estado de activación y alcance del usuario. DRF evalúa has_permission a nivel de vista y, si esa comprobación pasa, puede evaluar has_object_permission para un objeto concreto.

Importaciones:

from rest_framework.permissions import BasePermission
from backend.apps.core.choices import RolUsuario

funcion: 

BasePermission: clase base de DRF para crear permisos personalizados.

SAFE_METHODS: tupla con los métodos considerados de solo lectura: GET, HEAD y OPTIONS.


class SoloAdministrador(BasePermission)

funcion:

Clase de permiso que permite el acceso únicamente a usuarios autenticados, activos y con rol ADMINISTRADOR. Es un permiso de nivel de vista: no examina un objeto específico.

def has_permission(self, request, view)

funcion:

Método que DRF llama antes de ejecutar la lógica principal de la vista. Debe retornar True para conceder acceso o False para denegarlo.

Se utilizan las compuertas logicas AND quobligatoriamente para que pase un '1' y no un '0' requiere de que ambas condiciones se cumplan.

user = request.user -> Obtiene el usuario asociado a la petición. Con JWTAuthentication, ese usuario proviene del access token válido enviado en el header Authorization.

| Condición                            | Significado                              |
| ------------------------------------ | ---------------------------------------- |
| user                                 | Existe un usuario asociado a la petición |
| user.is_authenticated                | El usuario está autenticado              |
| user.activo                          | La cuenta está habilitada                |
| user.rol == RolUsuario.ADMINISTRADOR | El rol es exactamente administrador      |

bool(...) convierte la expresión a un valor booleano, como exige DRF para has_permission.

Resultado:

Administrador activo: acceso permitido.

Usuario autenticado con otro rol: acceso denegado.

Usuario inactivo: acceso denegado.

Petición anónima o sin token válido: acceso denegado.

class AcessoLocal(BasePermission)

funcion:

Clase de permiso que restringe el acceso a recursos de tipo “local”. Permite lectura general a usuarios autenticados y activos, pero limita la lectura por objeto y todas las operaciones de escritura.

def has_permission: yo se que aparece en la clase anterior esta misma funcion, pero aqui lleva a cabo un proceso distinto.

funcion:

Comprueba el acceso a nivel de vista, antes de conocer un objeto concreto. DRF llama a este método primero; si retorna False, no se ejecuta has_object_permission.

En el condicional que se coloco junto con las compuertas logicas. en este caso la compuerta logica OR que depende de que una de las 2 condiciones se cumplas al menos para pasar un '1' y si no se cumple ninguna pasa un '0'.

Niega el acceso si:

No hay usuario.

El usuario no está autenticado.

El usuario está inactivo.

| Condición                            | Efecto                                                               |
| ------------------------------------ | -------------------------------------------------------------------- |
| request.method in SAFE_METHODS       | Permite GET, HEAD y OPTIONS a cualquier usuario autenticado y activo |
| user.rol == RolUsuario.ADMINISTRADOR | Permite cualquier método HTTP a un administrador activo              |

Resultado:

GET /locales/ con usuario activo: permitido.

POST /locales/ con usuario normal: denegado.

POST /locales/ con administrador activo: permitido.

DELETE /locales/1/ con usuario normal: denegado en esta fase.

SAFE_METHODS solo incluye GET, HEAD y OPTIONS; por tanto, POST, PUT, PATCH y DELETE no son métodos seguros.

def has_object_permission(self, request, view, obj)

funcion:

Comprueba el permiso para una instancia concreta, por ejemplo un objeto Local específico. Este método solo se ejecuta si has_permission ya retornó True y la vista invoca explícitamente check_object_permissions(request, obj).

En el caso del primer condicional if se encarga de revalidar que el usuario exista, esté autenticado y esté activo. Aunque has_permission ya lo comprobó, esta validación defensiva evita depender del orden de evaluación o de futuros cambios en la vista.

En el segundo condional if tiene la funcion para operaciones de escritura —POST, PUT, PATCH, DELETE— solo el administrador activo tiene permiso sobre el objeto.

y en el return que viene despues de el 2do condicional if cumple una funcion para lectura —GET, HEAD, OPTIONS— permite el acceso si el usuario cumple al menos una condición:

| Condición                            | Significado                                                  |
| ------------------------------------ | ------------------------------------------------------------ |
| user.rol == RolUsuario.ADMINISTRADOR | El administrador puede leer cualquier local                  |
| user.es_global                       | El usuario tiene alcance global y puede leer cualquier local |
| user.local_id == obj.pk              | El usuario solo puede leer el local que tiene asignado       |

Nota: has_object_permission no se ejecuta automáticamente en todos los casos. Para que DRF lo evalúe, la vista debe recuperar el objeto y llamar a self.check_object_permissions(request, obj); los ViewSets genéricos suelen hacerlo al recuperar un objeto por pk, pero una vista personalizada debe invocarlo manualmente.

&------------------------------------------------------------------------------------------------&

Cambios llevados a cabo en el archivo de views.py que esta alojado en la carpeta de core, que esta en la carpeta de apps que a su vez esta en la carpeta de backend.

Jerarquia de las carpetas: Backend -> apps -> core -> (views.py que es el archivo)

El cambio principal es que ahora LocalViewSet combina dos controles: AccesoLocal determina qué operaciones puede realizar el usuario y get_queryset() limita qué locales puede consultar. Además, la versión actual reconoce a los usuarios globales y deja sin resultados a los usuarios que no tienen un local asignado.

Propósito
Gestiona las operaciones de listado, consulta individual, creación, actualización y eliminación de locales mediante las acciones proporcionadas por ModelViewSet. Que esas acciones estén disponibles no significa que cualquier usuario pueda ejecutarlas: los permisos restringen su acceso.

queryset = Local.objects.filter(activo=True) -> Define la consulta base: únicamente locales con activo=True.

En este código, los filtros de get_queryset() parten siempre de esa consulta. Por tanto, incluso los administradores y usuarios globales reciben únicamente locales activos.

serializer_class = LocalSerializer -> Indica el serializador que utilizará la vista para representar los locales y validar los datos enviados al crear o actualizar registros. Es uno de los atributos de configuración de las vistas genéricas de DRF.

permission_classes = [AccesoLocal] -> Aplica la clase AccesoLocal que compartiste anteriormente. Según ese código:

Todos los usuarios deben estar autenticados y activos.

Los métodos de lectura están permitidos inicialmente.

Las operaciones de escritura están reservadas a administradores.

Para leer un objeto concreto, el usuario debe ser administrador, tener alcance global o tener asignado ese local.

Importaciones:

from backend.apps.core.choices import RolUsuario
from backend.apps.core.permissions import AccesoLocal, SoloAdministrador

Class LocalViewSet(viewsets.ModelViewSet) -> Esta clase ya existia, en realidad lo que se aplico aqui fueron algunos cambios con respecto a permission_classes ya que se remplazaron por get_queryset.

funcion:

get_queryset()

funcion: Devuelve el conjunto de locales al que puede acceder el usuario de la petición.

DRF utiliza get_queryset() tanto para los listados como para la consulta base con la que busca un objeto individual. Por ello, el filtro afecta al listado y también a las acciones de detalle, como consultar, actualizar o eliminar un local concreto.

queryset = super().get_queryset() -> Llama a la implementación heredada para obtener la consulta definida en el atributo queryset

Local.objects.filter(activo=True) -> No obtiene todos los locales de la base de datos: conserva la condición activo=True. La implementación predeterminada de get_queryset() utiliza el atributo queryset de la vista.

user = self.request.user -> Obtiene el usuario de la petición actual para consultar:

rol: rol asignado.

es_global: indicador de alcance global.

local_id: identificador del local asignado.

1er condicional se encarga de verificar si el usuario es administrador o tiene alcance global, devuelve todos los locales activos.

El alcance global amplía los registros visibles, pero no concede permisos de escritura: según tu clase AccesoLocal, un usuario global que no sea administrador sigue teniendo únicamente acceso de lectura.

2do condicional se encarga de verificar si el usuario no es administrador ni global y tampoco tiene local asignado, devuelve una consulta vacía.

La regla de negocio queda expresada así:

Un usuario sin alcance global y sin local asignado no tiene locales disponibles

return queryset.filter(pk=user.local_id) -> Restringe la consulta al local cuya clave primaria coincide con user.local_id.

Como la consulta base ya exige activo=True, el usuario solo obtiene su local si está activo.

Diferencias con respecto a como estaba escrito en codigo antes:

| Tipo de usuario                                 | Método anterior                               | Método actual                                    |
| ----------------------------------------------- | --------------------------------------------- | ------------------------------------------------ |
| Administrador                                   | Todos los locales activos                     | Todos los locales activos                        |
| Global, no administrador, con local asignado    | Solo su local activo                          | Todos los locales activos                        |
| Global, no administrador, sin local asignado    | Todos los locales activos, por no tener local | Todos los locales activos, por su alcance global |
| No global, no administrador, con local asignado | Solo su local activo                          | Solo su local activo                             |
| No global, no administrador, sin local asignado | Todos los locales activos                     | Ningún local                                     |

con respecto a class UsuarioViewSet(viewsets.ReadOnlyModelViewSet)

el unico cambio hecho en ese segmento fue con respecto a la linea 34 donde esta alojado permission_classes que a su vez esta aignando un valor a una lista que en su interior poseia anteriormente [permissions.IsAuthenticated] el cual se cambio por [SoloAdministrador]

funcion: 

El cambio en la línea 34 restringe el UsuarioViewSet de “cualquier usuario autenticado” a “solo administradores”, siempre que SoloAdministrador sea una clase de permiso personalizada correctamente implementada. En DRF, permission_classes recibe una lista de clases de permiso que se evalúan antes de ejecutar la vista.

Antes, la lista contenía: permission_classes = [permissions.IsAuthenticated]

Ahora contiene: [SoloAdministrador]

Esto significa que DRF ya no usa el permiso integrado IsAuthenticated; usa la clase personalizada SoloAdministrador, que debe estar definida e importada en el archivo. Un permiso personalizado se implementa heredando de BasePermission y sobrescribiendo has_permission() y, si corresponde, has_object_permission().

permission_classes define qué clases de autorización aplicará DRF a esa vista. Para un ViewSet, la restricción se aplica a las acciones que expone la vista, por ejemplo list y retrieve en un ReadOnlyModelViewSet.

permission_classes = [SoloAdministrador] -> La lista indica los permisos que deben evaluarse para la solicitud.

Si la clase devuelve False, DRF lanza PermissionDenied y normalmente responde con HTTP 403 Forbidden.

SoloAdministrador debe existir; si no está importado, el proyecto fallará con un NameError al cargar el módulo.

IsAuthenticated
permissions.IsAuthenticated es una clase integrada de DRF. Permite la solicitud únicamente si request.user existe y está autenticado; rechaza usuarios anónimos.

Con esta configuración, cualquier usuario con sesión o token válido podía consultar el listado y el detalle de usuarios activos, independientemente de su rol.

SoloAdministrador
SoloAdministrador no es una clase estándar de DRF: es una clase de permiso propia del proyecto. Su comportamiento depende de cómo esté implementada, pero por su nombre debería permitir el acceso solamente a usuarios administradores.

Efecto en el ViewSet

| Acción                   | URL habitual                          | Antes con IsAuthenticated     | Ahora con SoloAdministrador                     |
| ------------------------ | ------------------------------------- | ----------------------------- | ----------------------------------------------- |
| Listar usuarios          | GET /usuarios/                        | Cualquier usuario autenticado | Solo administrador, según la lógica de la clase |
| Ver un usuario           | GET /usuarios/{id}/                   | Cualquier usuario autenticado | Solo administrador, según la lógica de la clase |
| Crear, editar o eliminar | No expuestos por ReadOnlyModelViewSet | No disponibles                | No disponibles                                  |

Diferencias principales

| Aspecto                         | IsAuthenticated                                                           | SoloAdministrador                                                                                    |
| ------------------------------- | ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Origen                          | Clase integrada de Django REST Framework. django-rest-framework           | Clase personalizada del proyecto. django-rest-framework                                              |
| Requisito básico                | Usuario autenticado. django-rest-framework                                | Depende de su implementación; normalmente, usuario autenticado con rol o condición de administrador. |
| Usuario anónimo                 | Denegado. django-rest-framework                                           | Denegado solo si la clase lo valida explícitamente.                                                  |
| Usuario autenticado común       | Permitido. django-rest-framework                                          | Denegado si no cumple la condición de administrador.                                                 |
| Usuario administrador           | Permitido, igual que cualquier usuario autenticado. django-rest-framework | Permitido si la clase lo reconoce como administrador.                                                |
| Nivel de restricción            | Autenticación.                                                            | Autorización por rol, permiso o condición personalizada.                                             |
| Implementación                  | No requiere código adicional.                                             | Requiere una clase que herede de BasePermission e implemente has_permission(). django-rest-framework |
| Riesgo si está mal implementada | Bajo, porque su comportamiento está definido por DRF.                     | Alto si no valida autenticación, rol o si retorna True incondicionalmente.                           |
| Ejemplo de uso                  | Proteger un endpoint para cualquier usuario logueado.                     | Proteger un endpoint sensible, como la gestión o consulta de usuarios.                               |

PerfilUsuarioView puede conservar IsAuthenticated, para que cualquier usuario autenticado vea su propio perfil.

&------------------------------------------------------------------------------------------------&

Cambios llevados a cabo con respecto al archivo de urls.py que esta alojado en la carpeta de core, que esta en la carpeta de apps que a su vez esta en la carpeta de backend y por ultimo donde estan todas las carpetas del sistemas que es la carpeta de sublimaciones.

Jerarquia de las carpetas: Sublimaciones -> backend -> apps -> core -> (urls.py) que es el archivo donde se esta trabajando en este segmnento de explicaciones.

Se agrego la importante opcion de que el usuario tuviera la oportunidad de poder cerrar sesion. Y esto lo permiten las lineas 5, 6, 7, 8 y 9 de la seccion agregada.

funcion:

Ese import agrega tres vistas de autenticación JWT de Simple JWT: iniciar sesión, renovar el token de acceso y invalidar un refresh token. Antes no estaba porque el proyecto no tenía registradas o utilizadas esas vistas de Simple JWT.

Para qué sirve
Simple JWT implementa autenticación basada en JSON Web Tokens para Django REST Framework. Normalmente entrega dos tokens: un access token, usado para llamar endpoints protegidos, y un refresh token, usado para obtener un nuevo access token cuando el primero expira.

| Clase               | Función                                                                                                             | Endpoint habitual          |
| ------------------- | ------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| TokenObtainPairView | Autentica al usuario y devuelve un access token y un refresh token. django-rest-framework-simplejwt.readthedocs     | POST /api/token/           |
| TokenRefreshView    | Recibe un refresh token válido y devuelve un nuevo access token. django-rest-framework-simplejwt.readthedocs        | POST /api/token/refresh/   |
| TokenBlacklistView  | Invalida —pone en lista negra— un refresh token enviado por el cliente. django-rest-framework-simplejwt.readthedocs | POST /api/token/blacklist/ |

TokenObtainPairView
Es la vista de login. Recibe credenciales, normalmente username y password, y si son válidas devuelve los tokens JWT.

TokenRefreshView
Es la vista de renovación. Permite obtener un nuevo access token usando el refresh token, sin que el usuario tenga que volver a escribir usuario y contraseña.

TokenBlacklistView
Es la vista de cierre de sesión o revocación de tokens. Recibe un refresh token y lo agrega a la lista negra, impidiendo que vuelva a usarse para obtener nuevos access tokens.

Con ROTATE_REFRESH_TOKENS = True, cada renovación entrega un nuevo refresh token. Con BLACKLIST_AFTER_ROTATION = True, el refresh token anterior se agrega a la blacklist, reduciendo la reutilización de tokens comprometidos.

| Concepto       | TokenRefreshView                                               | TokenBlacklistView                                                    |
| -------------- | -------------------------------------------------------------- | --------------------------------------------------------------------- |
| Propósito      | Renovar el acceso. django-rest-framework-simplejwt.readthedocs | Revocar el refresh token. django-rest-framework-simplejwt.readthedocs |
| Token recibido | Refresh token.                                                 | Refresh token.                                                        |
| Token devuelto | Nuevo access token.                                            | No devuelve un token nuevo.                                           |
| Efecto         | El usuario puede seguir usando la API.                         | El refresh token deja de poder usarse.                                |
| Caso de uso    | El access token expiró.                                        | Logout, robo de token o cierre de sesión.                             |

ademas se agrego a ese mismo archivo, pero en la parte de las rutas urlpatterns.

path(
    "api/v1/auth/token/logout/",
    TokenBlacklistView.as_view(),
    name="token_blacklist",
),

funcion: 

Ese bloque registra el endpoint de logout basado en JWT: recibe el refresh token del usuario y lo agrega a la lista negra, de modo que ya no pueda usarse para generar nuevos access tokens. Es la implementación de Simple JWT para cerrar sesión de forma segura.

| Parte                        | Significado                                                                   |
| ---------------------------- | ----------------------------------------------------------------------------- |
| path(...)                    | Función de Django para registrar una URL.                                     |
| "api/v1/auth/token/logout/"  | Ruta pública del endpoint de cierre de sesión.                                |
| TokenBlacklistView.as_view() | Convierte la clase de vista de Simple JWT en una vista utilizable por Django. |
| name="token_blacklist"       | Nombre interno de la ruta, útil para reverse() y pruebas.                     |

Qué hace TokenBlacklistView
TokenBlacklistView espera un cuerpo JSON con el refresh token:

{
  "refresh": "eyJhbGciOiJIUzI1NiIs..."
}

Al recibirlo, Simple JWT busca el registro correspondiente en OutstandingToken y crea un registro en BlacklistedToken. Desde entonces, ese refresh token no podrá usarse en TokenRefreshView para obtener otro access token.

La vista no elimina físicamente el token de la base de datos: lo marca como revocado. Por eso, aunque el access token anterior pueda seguir siendo válido hasta su expiración, el refresh token ya no permite renovar la sesión.

| Endpoint                         | Vista               | Acción                                                                                               |
| -------------------------------- | ------------------- | ---------------------------------------------------------------------------------------------------- |
| POST /api/v1/auth/token/         | TokenObtainPairView | Inicia sesión y entrega access y refresh tokens. django-rest-framework-simplejwt.readthedocs         |
| POST /api/v1/auth/token/refresh/ | TokenRefreshView    | Usa el refresh token para obtener un nuevo access token. django-rest-framework-simplejwt.readthedocs |
| POST /api/v1/auth/token/logout/  | TokenBlacklistView  | Revoca el refresh token y evita futuras renovaciones.                                                |

&------------------------------------------------------------------------------------------------&

Comandos ejecutados despues de los cambios aplicados en el archivo de urls.py:

python manage.py migrate

python manage.py test backend.apps.core.tests


&------------------------------------------------------------------------------------------&

Resultado de la ejecucion de los comandos

Se intentaron ejecutar los dos comandos anteriores desde la raiz del proyecto. Ninguno pudo terminar porque PostgreSQL no estaba disponible en localhost, puerto 5432.

python manage.py migrate

Resultado:

El comando no pudo conectarse a la base de datos configurada, llamada dll_sublimados. La conexion fue rechazada antes de que Django pudiera consultar o aplicar las migraciones. Por lo tanto, en este intento no se modifico ninguna tabla ni se registro ninguna migracion como aplicada.

Cuando PostgreSQL este disponible y la conexion este configurada, migrate compara las migraciones existentes en las aplicaciones con las que ya aparecen en django_migrations. Luego aplica solamente las pendientes, en el orden indicado por sus dependencias. En este proyecto, las migraciones pendientes pueden crear o actualizar las tablas de los modulos, crear el esquema nucleo y crear las tablas de Simple JWT para registrar y revocar refresh tokens.

python manage.py test backend.apps.core.tests

Resultado:

Django encontro 4 pruebas en backend.apps.core.tests, pero no pudo crear la base de datos temporal de pruebas porque tampoco pudo conectarse a PostgreSQL. Las pruebas no llegaron a ejecutarse.

Cuando se ejecuta correctamente, el comando crea una base de datos temporal para las pruebas, prepara su estructura, ejecuta las pruebas indicadas y elimina la base temporal al terminar. No aplica las migraciones de este comando a la base de datos habitual del proyecto.

Prueba adicional con SQLite

Se intento ejecutar la suite con SQLite para comprobar si se podia evitar la falta del servidor PostgreSQL. No fue posible porque las migraciones del proyecto contienen instrucciones propias de PostgreSQL, incluyendo CREATE SCHEMA. SQLite reporto un error de sintaxis cerca de SCHEMA. Por ello, SQLite no sustituye a PostgreSQL para ejecutar estas migraciones.

Verificacion de configuracion de Django

Se ejecuto:

python manage.py check

Resultado:

System check identified no issues (0 silenced).

Este comando comprueba errores comunes de configuracion y de los modelos cargados por Django. No se conecta a la base de datos ni aplica migraciones; por eso pudo finalizar correctamente aunque PostgreSQL no estuviera disponible.

Correcciones necesarias para poder ejecutar Django

Al principio faltaba instalar dj-database-url, dependencia declarada en requirements.txt. Se instalo la version 2.3.0, que cumple con el rango definido en ese archivo (dj-database-url>=2.1,<3.0). La instalacion se hizo en el entorno de Python y no cambio requirements.txt.

Tambien se corrigio la importacion de psycopg_version en backend/common/pgschema/introspection.py. El codigo la importaba desde django.db.backends.postgresql.introspection, pero la version instalada de Django la expone desde django.db.backends.postgresql.base. Este cambio permite cargar el backend PostgreSQL propio del proyecto y no modifica los modelos ni sus campos.

Como continuar

Antes de volver a ejecutar los comandos, inicia el servicio PostgreSQL y verifica que la base de datos y las credenciales configuradas correspondan al entorno de desarrollo. Si se usa una conexion configurada mediante variables de entorno, no se deben compartir contrasenas ni cadenas de conexion en archivos publicos o chats.

Desde la raiz del proyecto, ejecutar:

python manage.py migrate
python manage.py test backend.apps.core.tests

