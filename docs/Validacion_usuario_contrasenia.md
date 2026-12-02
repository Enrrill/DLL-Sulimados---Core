En este archivo tambien explicare cambios que aplique en diferentes archivos, ya que el otro archivo ya se hizo como medio largo, por esa  razon hice otro archivo para documentacion.

Cambios aplicados en el archivo de settings.py que esta en la carpeta de config.

Jerarquia de carpetas: Sublimaciones -> backend -> config -> (settings.py que es el archivo a trabajar)

funcion: Agregar AUTH_USER_MODEL = "core.Usuario" le indica a Django que el modelo de usuario oficial del proyecto ya no es django.contrib.auth.models.User, sino Usuario dentro de la app core. Es el ajuste necesario para que autenticación, tokens JWT, relaciones ForeignKey a usuarios y comandos como createsuperuser usen tu modelo personalizado.

El valor se interpreta como "<app>.<Modelo>":

| Parte  | Valor                                                  | Significado                                                                      |
| ------ | ------------------------------------------------------ | -------------------------------------------------------------------------------- |
| App    | core                                                   | Debe estar registrada en INSTALLED_APPS. docs.djangoproject                      |
| Modelo | Usuario                                                | Debe existir en core/models.py o en un módulo importado por esa app.             |
| Efecto | Django usa core.Usuario como modelo de usuario global. | Reemplaza al User por defecto en autenticación y referencias. docs.djangoproject |

Qué no cambia por sí solo
Agregar únicamente esa línea no crea el modelo Usuario, ni agrega campos, ni modifica la base de datos automáticamente. Debe existir una clase llamada Usuario en la app core; si no existe, Django fallará al iniciar o al ejecutar migraciones.

Tampoco cambia por sí solo el comportamiento de DRF mostrado en tu configuración: JWTAuthentication seguirá identificando al usuario y IsAuthenticated seguirá exigiendo que exista un usuario autenticado. La diferencia es que el objeto cargado en request.user será una instancia de core.Usuario, no del User integrado.

Simple JWT validará el access token de la petición y asignará a request.user el usuario correspondiente en core.Usuario. Por ello, TokenObtainPairView, TokenRefreshView y TokenBlacklistView trabajarán con tu modelo personalizado, siempre que este sea compatible con el sistema de autenticación de Django.

Un requisito habitual es que el modelo herede de AbstractUser o AbstractBaseUser; en particular, debe definir o heredar correctamente USERNAME_FIELD, REQUIRED_FIELDS y el administrador correspondiente si usas el admin de Django.

| Ajuste                           | Efecto                                                                                       |
| -------------------------------- | -------------------------------------------------------------------------------------------- |
| AUTH_USER_MODEL = "core.Usuario" | Establece core.Usuario como modelo de usuario del proyecto. docs.djangoproject               |
| DEFAULT_AUTHENTICATION_CLASSES   | Usa JWT de Simple JWT para identificar al usuario en cada petición. django-rest-framework    |
| DEFAULT_PERMISSION_CLASSES       | Exige autenticación por defecto en las vistas DRF. django-rest-framework                     |
| DEFAULT_FILTER_BACKENDS          | Habilita filtrado por django-filter, búsqueda y ordenamiento en las vistas que los declaren. |
| DEFAULT_PAGINATION_CLASS         | Usa paginación por número de página.                                                         |
| PAGE_SIZE: 20                    | Devuelve máximo 20 objetos por página.                                                       |

&------------------------------------------------------------------------------------------&

Cambios llevados a cabo en el archivo de urls.py que esta en la carpeta de core

Jerarquia de carpetas: Sublimaciones -> backend -> core -> (urls.py que es el archivo a trabajar).

Lo que se cambio fue corregir la ruta de logout ya que ahora mismo la ruta de logout está en apps/core/urls.py, pero ese archivo se incluye bajo /api/v1/core/. Por eso, la ruta efectiva queda anidada como: /api/v1/core/api/v1/auth/token/logout/

Funcion:

| Aspecto                   | Ruta anterior: api/v1/auth/token/logout/                                          | Ruta actual: api/v1/core/api/v1/auth/token/logout/                                                  |
| ------------------------- | --------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Prefijo raíz              | No incluye api/v1/core/; probablemente estaba montada directamente bajo api/v1/.  | Incluye el prefijo adicional api/v1/core/.                                                          |
| Segmento de la app        | No expone explícitamente core en la URL.                                          | Expone core como segmento de la URL.                                                                |
| Ruta declarada en urls.py | path("api/v1/auth/token/logout/", ...)                                            | path("api/v1/core/api/v1/auth/token/logout/", ...)                                                  |
| URL final solicitada      | POST /api/v1/auth/token/logout/                                                   | POST /api/v1/core/api/v1/auth/token/logout/                                                         |
| Vista ejecutada           | TokenBlacklistView                                                                | TokenBlacklistView                                                                                  |
| Funcionalidad             | Revoca el refresh token enviado y lo agrega a la blacklist.                       | Revoca el refresh token enviado y lo agrega a la blacklist.                                         |
| Cuerpo requerido          | { "refresh": "<refresh_token>" }                                                  | { "refresh": "<refresh_token>" }                                                                    |
| Método HTTP               | POST                                                                              | POST                                                                                                |
| Respuesta exitosa         | Normalmente 200 OK con cuerpo vacío {}.                                           | Normalmente 200 OK con cuerpo vacío {}.                                                             |
| Comportamiento de negocio | Idéntico.                                                                         | Idéntico.                                                                                           |
| Cambio real               | Ninguno en la lógica de logout.                                                   | Solo cambia la ruta pública, no la vista ni la operación.                                           |
| Posible causa             | La ruta estaba registrada en un urls.py raíz o en un include con prefijo api/v1/. | La ruta quedó anidada bajo un include() con prefijo api/v1/core/, generando duplicación de api/v1/. |
| Problema de diseño        | No; la ruta es más limpia y coherente.                                            | Sí: repite api/v1/ dos veces, lo que suele indicar un prefijo duplicado en include().               |
| URL recomendada           | api/v1/auth/token/logout/                                                         | api/v1/core/auth/token/logout/ si se desea conservar el prefijo de la app.                          |

&------------------------------------------------------------------------------------------&

Cambios realizados en el archivo de urls.py alojado en la carpeta de config.

Jerarquia de las carpetas: Sublimaciones -> backend -> config -> (urls.py que es el archivo a trabajar)

Estos cambios aplicados aqui es para que pueda existir coincidencias con respecto al archivo de urls.py, pero de la carpeta de core. Por ello hicimos esto:

Se agrego en la linea 8 TokenBlacklistView para que coincidiera primeramente con la estructura de ese segmento con respecto al otro archivo.

TokenBlacklistView recibe un token por POST y lo agrega a la lista negra; para que funcione, rest_framework_simplejwt.token_blacklist debe estar en INSTALLED_APPS y debes ejecutar las migraciones.


&------------------------------------------------------------------------------------------&

Cambios llevados a cabo en el archivo de views.py en la carpeta de core.

Jerarquia de las carpetas: Sublimaciones -> backend -> core -> (views.py: archivo a actualizar)

GET /api/v1/core/perfil/
Authorization: Bearer <access> se llevo a cabo esta prueba en tests.py

Para probar el endpoint internamente con Django, pero no completar el caso con un access token válido porque PostgreSQL sigue sin estar disponible y no puedo obtener uno.

Durante la prueba encontré y corregí en settings.py un problema: la clase de autenticación estaba configurada como una cadena, no como una tupla. Tras corregirlo, el perfil respondió 401 sin token y también con un token inválido; ese rechazo es el esperado.

Para confirmar que GET /api/v1/core/perfil/ devuelve el perfil con un token válido, falta levantar PostgreSQL y obtener el token mediante el login. manage.py check pasa, aunque sigue mostrando una advertencia separada sobre la ruta de logout.

Posterior a llevar a cabo esos debidos procesos, que alli no se edito nada del codigo de views.py, pero ahora si se haran algunos cambios.

Importacion: from rest_framework.test import APITestCase

funcion: es el paquete de Django REST Framework.

test: es el módulo que proporciona herramientas para probar APIs.

APITestCase: es una clase de pruebas que adapta las herramientas de Django para trabajar con APIs. Incluye un cliente llamado self.client, de tipo APIClient, con el que puedes realizar solicitudes a tus endpoints desde las pruebas.


Clase implementada: class AutenticacionTests(APITestCase)

funcion: Agrupa las pruebas relacionadas con la autenticación.

(APITestCase)
Indica que AutenticacionTests hereda de APITestCase. Gracias a esa herencia, dispone de:

self.client: cliente para enviar solicitudes a la API.

Métodos de comprobación, como assertEqual() y assertIn().

Integración con el sistema de pruebas de Django y su entorno de base de datos de pruebas.


Funciones agregadas: 1. setUp(self), 2. test_login_correcto_entrega_tokens(self), 3. test_login_rechaza_contrasenia_incorrecta(self)

1. Funcion: setUp() se ejecuta antes de cada método de prueba. En este caso prepara un usuario para que cada prueba pueda intentar iniciar sesión con él. No se ejecuta una sola vez para toda la clase: se ejecuta antes de cada prueba.

self
Representa la instancia actual de la clase. Permite guardar y consultar atributos de esa instancia.

Por eso los valores guardados como self.password y self.usuario se pueden utilizar después en los métodos de prueba.

self.password = "ClaveDePrueba-123" -> Guarda la contraseña de prueba en un atributo. Luego se reutiliza al crear el usuario y al enviar las credenciales correctas. 

self.usuario = Usuario.objects.create_user(...) -> Guarda el objeto de usuario que devuelve create_user().

| Elemento         | Función en tu código                                                                         |
| ---------------- | -------------------------------------------------------------------------------------------- |
| Usuario          | Es el modelo de usuario que estás utilizando.                                                |
| objects          | Es el administrador del modelo, a través del cual accedes a operaciones sobre sus registros. |
| create_user(...) | Invoca el método de creación de usuarios del administrador.                                  |
| nombre_usuario   | Recibe el identificador "usuario_prueba".                                                    |
| correo           | Recibe el correo "prueba@example.com".                                                       |
| password         | Recibe el valor almacenado en self.password.                                                 |

Django utiliza este mismo patrón de objects.create_user(...) para preparar usuarios en sus ejemplos de pruebas. Como tu modelo y sus campos son personalizados, la implementación concreta depende de tu administrador de usuarios.

En el fragmento compartido no aparece la importación de Usuario: ese nombre debe estar importado o definido en el archivo.

2. funcion: El prefijo test_ permite que el sistema de pruebas reconozca el método como una prueba que debe ejecutar. Su nombre describe el comportamiento que se quiere comprobar.

response = self.client.post(...) -> Envía una solicitud POST mediante el cliente de pruebas y guarda la respuesta en la variable local response. Django REST Framework documenta este patrón para probar endpoints.

"/api/v1/auth/token/" -> es la ruta del endpoint de inicio de sesión que estás probando

nombre_usuario: utiliza el nombre del usuario creado en setUp().

password: utiliza la misma contraseña con la que se creó ese usuario.

format="json" -> Indica al cliente de pruebas que envíe los datos en formato JSON.

self.assertEqual(response.status_code, 200) -> assertEqual(a, b) comprueba que ambos valores sean iguales. Aquí la prueba exige que el código de respuesta sea 200; si recibe otro, falla. La documentación de Django REST Framework utiliza este tipo de aserción para comprobar los resultados de las solicitudes.

self.assertIn("access", response.data) -> Comprueba que exista la clave "access" en los datos de la respuesta.

self.assertIn("refresh", response.data) -> Comprueba que exista la clave "refresh".

response.data permite inspeccionar los datos de la respuesta directamente, sin trabajar con el contenido JSON como una cadena de texto. Por su parte, assertIn() verifica pertenencia: cuando se aplica a un diccionario, comprueba sus claves.

La entrega de un par de tokens access y refresh corresponde al propósito de TokenObtainPairView.

Una limitación importante de tu prueba: comprueba que las dos claves existan, pero no valida el contenido de los tokens ni intenta utilizarlos.

3. comprobar el rechazo

Esta prueba utiliza el mismo endpoint y el usuario preparado en setUp(), pero cambia deliberadamente la contraseña.

El nombre de usuario corresponde al usuario creado.

La contraseña no coincide con "ClaveDePrueba-123".

format="json" -> Envía el cuerpo en formato JSON, igual que en la prueba anterior.

self.assertEqual(response.status_code, 401) -> Exige que la API responda con 401, el resultado esperado aquí para unas credenciales rechazadas por TokenObtainPairView. Si devuelve 200 o cualquier otro código, la prueba falla.

&------------------------------------------------------------------------------------------&

Corrección y ejecución de los comandos de Django

Se encontró que la clase AutenticacionTests estaba al final de views.py, aunque las pruebas ya están en tests.py. Ese bloque duplicado incluía un error de sintaxis en la llamada del POST. Se retiró de views.py la importación de APITestCase y la clase duplicada; las vistas de la API permanecen en ese archivo y las pruebas continúan en tests.py.

Desde la raíz del proyecto se intentaron los comandos:

python manage.py check
python manage.py migrate
python manage.py test backend.apps.core.tests

Resultados:

| Comando | Resultado |
| ------- | --------- |
| python manage.py check | Finalizó correctamente. Django informó una advertencia urls.W002 porque la ruta de logout en core/urls.py comienza con una barra inicial: /api/v1/core/api/v1/auth/token/logout/. |
| python manage.py migrate | No pudo conectarse a PostgreSQL en localhost:5432. No se aplicaron migraciones. |
| python manage.py test backend.apps.core.tests | Django encontró 6 pruebas, pero no pudo crear la base de datos temporal de pruebas porque PostgreSQL rechazó la conexión en localhost:5432. Las pruebas no llegaron a ejecutarse. |

Como continuar

Iniciar PostgreSQL y verificar que el servidor esté escuchando en el host y puerto configurados. Después, volver a ejecutar migrate y el comando de pruebas. La advertencia de la ruta de logout es independiente del problema de conexión a PostgreSQL.
