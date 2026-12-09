"""Pruebas de pedidos de venta y su máquina de estados (RF-37..39, RF-43)."""

from decimal import Decimal

from django.core.exceptions import PermissionDenied
from django.test import TestCase, override_settings
from django.urls import include, path
from django.utils import timezone
from rest_framework.routers import DefaultRouter
from rest_framework.test import APITestCase

from backend.apps.catalog.choices import TipoCategoria
from backend.apps.catalog.models import (
    Categoria,
    Material,
    Producto,
    Servicio,
    UnidadMedida,
    VarianteProducto,
)
from backend.apps.core.choices import RolUsuario
from backend.apps.core.models import Local, Usuario
from backend.apps.hr.choices import CargoTrabajador
from backend.apps.hr.models import Trabajador
from backend.apps.pricing.choices import Moneda
from backend.apps.pricing.models import ItemMatrizPrecios
from backend.apps.sales import services
from backend.apps.sales.choices import (
    EstadoFactura,
    EstadoPedido,
    TipoFactura,
    TipoLineaPedido,
)
from backend.apps.sales.models import Cliente, Factura
from backend.apps.sales.views_pedido import PedidoViewSet

router = DefaultRouter()
router.register(r"pedidos", PedidoViewSet, basename="test-pedido")

urlpatterns = [
    path("api/v1/sales/", include(router.urls)),
]


class PedidoFixturesMixin:
    """Escenario compartido: locales, usuarios, catálogo y matriz de precios."""

    @classmethod
    def setUpTestData(cls):
        """Datos e infraestructura inmutables para todas las pruebas."""
        cls.local_l1 = Local.objects.create(codigo="L01", nombre="Local 1")
        cls.local_l2 = Local.objects.create(codigo="L02", nombre="Local 2")
        cls.admin = Usuario.objects.create_superuser(
            nombre_usuario="admin_pedidos",
            correo="admin.pedidos@dll.test",
            password="x",
        )
        cls.gerente_l1 = Usuario.objects.create_user(
            nombre_usuario="gerente_pedidos_l1",
            correo="gerente.pedidos@dll.test",
            password="x",
            rol=RolUsuario.GERENTE,
            local=cls.local_l1,
        )
        cls.vendedor_l1 = Usuario.objects.create_user(
            nombre_usuario="vendedor_pedidos_l1",
            correo="vendedor.pedidos@dll.test",
            password="x",
            rol=RolUsuario.VENDEDOR,
            local=cls.local_l1,
        )
        cls.vendedor_l2 = Usuario.objects.create_user(
            nombre_usuario="vendedor_pedidos_l2",
            correo="vendedor2.pedidos@dll.test",
            password="x",
            rol=RolUsuario.VENDEDOR,
            local=cls.local_l2,
        )
        cls.operario_l1 = Usuario.objects.create_user(
            nombre_usuario="operario_pedidos_l1",
            correo="operario.pedidos@dll.test",
            password="x",
            rol=RolUsuario.OPERARIO,
            local=cls.local_l1,
        )
        cls.trabajador = Trabajador.objects.create(
            nombre_completo="Vendedor Uno",
            cargo=CargoTrabajador.VENDEDOR,
            usuario=cls.vendedor_l1,
        )
        cls.cliente = Cliente.objects.create(
            nombre="Cliente Mostrador", rif="J-12345678-9"
        )

        cls.categoria = Categoria.objects.create(
            nombre="Vinilos", tipo=TipoCategoria.MATERIAL
        )
        cls.metros = UnidadMedida.objects.create(codigo="M", nombre="Metros")
        cls.onzas = UnidadMedida.objects.create(codigo="OZ", nombre="Onzas")
        cls.material = Material.objects.create(
            codigo="VIN-001",
            nombre="Vinil blanco",
            categoria=cls.categoria,
            unidad_medida=cls.metros,
            es_continuo=True,
        )
        cls.producto = Producto.objects.create(codigo="P-FRA", nombre="Franela")
        cls.variante = VarianteProducto.objects.create(
            producto=cls.producto, sku="FRA-M"
        )
        cls.servicio = Servicio.objects.create(nombre="Sublimación por metro")

        cls.item_variante = ItemMatrizPrecios.objects.create(
            variante=cls.variante,
            precio_base=Decimal("5.00"),
            porcentaje_margen=Decimal("1.3000"),
            porcentaje_iva=Decimal("0.1600"),
            moneda=Moneda.USD,
        )
        cls.item_especifico = ItemMatrizPrecios.objects.create(
            variante=cls.variante,
            material=cls.material,
            medida_cantidad=Decimal("11"),
            unidad_medida_medida=cls.onzas,
            precio_base=Decimal("4.00"),
            porcentaje_margen=Decimal("1.3000"),
            porcentaje_iva=Decimal("0.1600"),
            moneda=Moneda.USD,
        )
        cls.item_servicio = ItemMatrizPrecios.objects.create(
            servicio=cls.servicio,
            precio_base=Decimal("2.00"),
            porcentaje_margen=Decimal("1.3000"),
            porcentaje_iva=Decimal("0.1600"),
            moneda=Moneda.USD,
        )

    def linea_producto(self, **overrides):
        """Devuelve los datos de una línea PRODUCTO válida."""
        datos = {
            "tipo_linea": TipoLineaPedido.PRODUCTO,
            "variante": self.variante,
            "cantidad": Decimal("2"),
        }
        datos.update(overrides)
        return datos

    def linea_personalizada(self, **overrides):
        """Devuelve los datos de una línea PRODUCTO_PERSONALIZADO válida."""
        datos = {
            "tipo_linea": TipoLineaPedido.PRODUCTO_PERSONALIZADO,
            "variante": self.variante,
            "material": self.material,
            "medida_cantidad": Decimal("11"),
            "unidad_medida_medida": self.onzas,
            "cantidad": Decimal("1"),
        }
        datos.update(overrides)
        return datos

    def linea_servicio(self, **overrides):
        """Devuelve los datos de una línea SERVICIO_PURO válida."""
        datos = {
            "tipo_linea": TipoLineaPedido.SERVICIO_PURO,
            "servicio": self.servicio,
            "cantidad": Decimal("1"),
        }
        datos.update(overrides)
        return datos

    def crear_pedido(self, *, usuario=None, local=None, lineas=None, **overrides):
        """Crea un pedido de prueba por la fachada de servicios."""
        if lineas is None:
            lineas = [self.linea_producto()]
        return services.crear_pedido(
            usuario or self.vendedor_l1,
            cliente=overrides.pop("cliente", self.cliente),
            local=local or self.local_l1,
            lineas=lineas,
            **overrides,
        )

    def avanzar_a_entregado(self, pedido):
        """Lleva un pedido por toda la máquina de estados hasta ENTREGADO."""
        pedido = services.confirmar_pedido(pedido, usuario=self.vendedor_l1)
        pedido = services.enviar_a_produccion(pedido, usuario=self.vendedor_l1)
        pedido = services.marcar_pedido_listo(pedido, usuario=self.vendedor_l1)
        return services.marcar_entregado(pedido, usuario=self.vendedor_l1)


class CrearPedidoServiceTest(PedidoFixturesMixin, TestCase):
    """Creación y cotización multi-línea desde la matriz de precios."""

    def test_crear_pedido_cotiza_producto_con_matriz(self):
        """Un producto toma el precio de la matriz y genera correlativo."""
        pedido = self.crear_pedido()

        self.assertEqual(pedido.estado, EstadoPedido.COTIZADO)
        self.assertTrue(pedido.codigo.startswith("PRE-L01-"))
        self.assertEqual(pedido.vendedor_id, self.trabajador.pk)
        self.assertEqual(pedido.total, Decimal("15.08"))
        linea = pedido.lineas.get()
        self.assertEqual(linea.precio_unitario, Decimal("7.54"))
        self.assertEqual(linea.item_precio_id, self.item_variante.pk)

    def test_crear_pedido_elige_item_mas_especifico(self):
        """Material y medida eligen el ítem específico de la matriz."""
        pedido = self.crear_pedido(lineas=[self.linea_personalizada()])

        linea = pedido.lineas.get()
        self.assertEqual(linea.precio_unitario, Decimal("6.03"))
        self.assertEqual(linea.item_precio_id, self.item_especifico.pk)
        self.assertEqual(pedido.total, Decimal("6.03"))

    def test_crear_pedido_cotiza_servicio_puro(self):
        """Un servicio puro se cotiza con su ítem de servicio."""
        pedido = self.crear_pedido(lineas=[self.linea_servicio()])

        linea = pedido.lineas.get()
        self.assertEqual(linea.precio_unitario, Decimal("3.02"))
        self.assertEqual(linea.item_precio_id, self.item_servicio.pk)

    def test_crear_pedido_suma_total_multilinea(self):
        """El total suma las líneas activas de los tres tipos."""
        pedido = self.crear_pedido(
            lineas=[
                self.linea_producto(),
                self.linea_personalizada(),
                self.linea_servicio(),
            ]
        )

        self.assertEqual(pedido.total, Decimal("24.13"))
        self.assertEqual(pedido.lineas.filter(activo=True).count(), 3)

    def test_crear_pedido_acepta_precio_manual_en_cotizado(self):
        """En COTIZADO el precio explícito se respeta sin ítem de matriz."""
        pedido = self.crear_pedido(
            lineas=[self.linea_producto(precio_unitario=Decimal("9.99"))]
        )

        linea = pedido.lineas.get()
        self.assertEqual(linea.precio_unitario, Decimal("9.99"))
        self.assertIsNone(linea.item_precio_id)
        self.assertEqual(pedido.total, Decimal("19.98"))

    def test_crear_pedido_rechaza_producto_sin_variante(self):
        """Una línea PRODUCTO exige variante."""
        with self.assertRaises(ValueError):
            self.crear_pedido(lineas=[self.linea_producto(variante=None)])

    def test_crear_pedido_rechaza_personalizado_sin_material(self):
        """Una línea PRODUCTO_PERSONALIZADO exige material."""
        with self.assertRaises(ValueError):
            self.crear_pedido(lineas=[self.linea_personalizada(material=None)])

    def test_crear_pedido_rechaza_servicio_con_variante(self):
        """Una línea SERVICIO_PURO no admite variante."""
        with self.assertRaises(ValueError):
            self.crear_pedido(lineas=[self.linea_servicio(variante=self.variante)])

    def test_crear_pedido_rechaza_medida_sin_unidad(self):
        """La medida exige cantidad y unidad juntas."""
        with self.assertRaises(ValueError):
            self.crear_pedido(
                lineas=[self.linea_personalizada(unidad_medida_medida=None)]
            )

    def test_crear_pedido_rechaza_moneda_de_linea_distinta(self):
        """Todas las líneas deben usar la moneda del pedido."""
        with self.assertRaises(ValueError):
            self.crear_pedido(lineas=[self.linea_producto(moneda=Moneda.VES)])

    def test_crear_pedido_rechaza_matriz_en_otra_moneda(self):
        """Si la matriz solo tiene USD, un pedido VES no puede cotizar."""
        with self.assertRaises(ValueError):
            self.crear_pedido(
                moneda=Moneda.VES,
                lineas=[self.linea_producto(moneda=Moneda.VES)],
            )

    def test_crear_pedido_sin_lineas_falla(self):
        """Un pedido exige al menos una línea."""
        with self.assertRaises(ValueError):
            self.crear_pedido(lineas=[])

    def test_crear_pedido_fuera_de_local_falla(self):
        """Un vendedor de L02 no puede crear pedidos en L01."""
        with self.assertRaises(PermissionDenied):
            self.crear_pedido(usuario=self.vendedor_l2)

    def test_codigo_correlativo_por_local(self):
        """El código incluye el local y no colisiona entre locales."""
        pedido_l1 = self.crear_pedido()
        pedido_l1_bis = self.crear_pedido()
        pedido_l2 = self.crear_pedido(usuario=self.admin, local=self.local_l2)

        self.assertNotEqual(pedido_l1.codigo, pedido_l1_bis.codigo)
        self.assertTrue(pedido_l1_bis.codigo.startswith("PRE-L01-"))
        self.assertTrue(pedido_l2.codigo.startswith("PRE-L02-"))


class EditarPedidoServiceTest(PedidoFixturesMixin, TestCase):
    """Edición de cabecera y líneas con bloqueo de precio (RF-39)."""

    def test_actualizar_lineas_en_cotizado_reemplaza(self):
        """En COTIZADO se reemplazan las líneas y se recalcula el total."""
        pedido = self.crear_pedido()
        linea_original = pedido.lineas.get()

        pedido = services.actualizar_pedido(
            pedido,
            datos={
                "lineas": [
                    self.linea_producto(cantidad=Decimal("3")),
                    self.linea_servicio(),
                ]
            },
            usuario=self.vendedor_l1,
        )

        linea_original.refresh_from_db()
        self.assertFalse(linea_original.activo)
        self.assertEqual(pedido.lineas.filter(activo=True).count(), 2)
        self.assertEqual(pedido.total, Decimal("25.64"))

    def test_vendedor_no_reautoriza_precio_tras_confirmar(self):
        """Un vendedor no puede cambiar el precio con el pedido confirmado."""
        pedido = self.crear_pedido()
        pedido = services.confirmar_pedido(pedido, usuario=self.vendedor_l1)
        linea = pedido.lineas.get()

        with self.assertRaises(ValueError):
            services.actualizar_pedido(
                pedido,
                datos={
                    "lineas": [
                        {
                            "id": linea.pk,
                            "precio_unitario": Decimal("1.00"),
                        }
                    ]
                },
                usuario=self.vendedor_l1,
            )

    def test_gerente_reautoriza_precio_tras_confirmar(self):
        """Un gerente puede reautorizar el precio de una línea existente."""
        pedido = self.crear_pedido()
        pedido = services.confirmar_pedido(pedido, usuario=self.vendedor_l1)
        linea = pedido.lineas.get()

        pedido = services.actualizar_pedido(
            pedido,
            datos={
                "lineas": [
                    {
                        "id": linea.pk,
                        "precio_unitario": Decimal("1.00"),
                    }
                ]
            },
            usuario=self.gerente_l1,
        )

        linea.refresh_from_db()
        self.assertEqual(linea.precio_unitario, Decimal("1.00"))
        self.assertEqual(pedido.total, Decimal("2.00"))

    def test_actualizar_pedido_facturado_falla(self):
        """Un pedido facturado ya no admite edición."""
        pedido = self.crear_pedido()
        pedido.estado = EstadoPedido.FACTURADO
        pedido.save(update_fields=["estado", "actualizado_en"])

        with self.assertRaises(ValueError):
            services.actualizar_pedido(
                pedido,
                datos={"fecha_compromiso": timezone.localdate()},
                usuario=self.vendedor_l1,
            )


class MaquinaEstadosServiceTest(PedidoFixturesMixin, TestCase):
    """Transiciones válidas e inválidas del pedido (RF-37)."""

    def test_maquina_de_estados_completa(self):
        """Recorre COTIZADO -> CONFIRMADO -> EN_PRODUCCION -> LISTO -> ENTREGADO."""
        pedido = self.crear_pedido()

        pedido = services.confirmar_pedido(pedido, usuario=self.vendedor_l1)
        self.assertEqual(pedido.estado, EstadoPedido.CONFIRMADO)
        self.assertIsNotNone(pedido.confirmado_en)

        pedido = services.enviar_a_produccion(pedido, usuario=self.vendedor_l1)
        self.assertEqual(pedido.estado, EstadoPedido.EN_PRODUCCION)

        pedido = services.marcar_pedido_listo(pedido, usuario=self.vendedor_l1)
        self.assertEqual(pedido.estado, EstadoPedido.LISTO)

        pedido = services.marcar_entregado(pedido, usuario=self.vendedor_l1)
        self.assertEqual(pedido.estado, EstadoPedido.ENTREGADO)

    def test_transiciones_invalidas_rechazadas(self):
        """No se puede saltar pasos ni reconfirmar un pedido."""
        pedido = self.crear_pedido()

        with self.assertRaises(ValueError):
            services.enviar_a_produccion(pedido)
        with self.assertRaises(ValueError):
            services.marcar_pedido_listo(pedido)
        with self.assertRaises(ValueError):
            services.marcar_entregado(pedido)

        pedido = services.confirmar_pedido(pedido)
        with self.assertRaises(ValueError):
            services.confirmar_pedido(pedido)

    def test_confirmar_pedido_sin_lineas_falla(self):
        """Un pedido sin líneas activas no se puede confirmar."""
        pedido = self.crear_pedido()
        pedido.lineas.update(activo=False)

        with self.assertRaises(ValueError):
            services.confirmar_pedido(pedido)

    def test_marcar_listo_desde_produccion(self):
        """La fachada transiciona pedidos confirmados y respeta los no aplicables."""
        self.assertIsNone(services.marcar_pedido_listo_desde_produccion(999999))

        pedido = self.crear_pedido()
        self.assertIsNone(services.marcar_pedido_listo_desde_produccion(pedido.pk))

        pedido = services.confirmar_pedido(pedido)
        pedido = services.marcar_pedido_listo_desde_produccion(
            pedido.pk, usuario=self.vendedor_l1
        )
        self.assertEqual(pedido.estado, EstadoPedido.LISTO)

        mismo = services.marcar_pedido_listo_desde_produccion(pedido.pk)
        self.assertEqual(mismo.pk, pedido.pk)

        services.marcar_entregado(pedido)
        self.assertIsNone(services.marcar_pedido_listo_desde_produccion(pedido.pk))

    def test_marcar_listo_desde_produccion_ignora_anulados(self):
        """Un pedido anulado no se marca listo desde producción."""
        pedido = self.crear_pedido()
        services.anular_pedido(pedido, motivo="Cliente desistió")

        self.assertIsNone(services.marcar_pedido_listo_desde_produccion(pedido.pk))


class ListarPedidosServiceTest(PedidoFixturesMixin, TestCase):
    """Vistas del RF-38 y alcance multi-local."""

    def test_listar_pedidos_respeta_scope_multilocal(self):
        """Cada usuario ve solo los pedidos de sus locales operables."""
        pedido_l1 = self.crear_pedido()
        pedido_l2 = self.crear_pedido(usuario=self.vendedor_l2, local=self.local_l2)

        visibles_l1 = list(services.listar_pedidos(self.vendedor_l1))
        self.assertIn(pedido_l1, visibles_l1)
        self.assertNotIn(pedido_l2, visibles_l1)
        self.assertEqual(services.listar_pedidos(self.admin).count(), 2)

    def test_admin_sin_bandera_global_ve_pedidos_de_todos_los_locales(self):
        """El rol administrador implica alcance global aunque es_global sea False."""
        pedido_l1 = self.crear_pedido()
        pedido_l2 = self.crear_pedido(usuario=self.vendedor_l2, local=self.local_l2)
        admin_no_global = Usuario.objects.create_user(
            nombre_usuario="admin_no_global_pedidos",
            correo="admin.no.global.pedidos@dll.test",
            password="x",
            rol=RolUsuario.ADMINISTRADOR,
            es_global=False,
            local=self.local_l1,
        )

        visibles = list(services.listar_pedidos(admin_no_global))

        self.assertIn(pedido_l1, visibles)
        self.assertIn(pedido_l2, visibles)

    def test_listar_pedidos_local_ajeno_falla(self):
        """Pedir un local fuera del alcance lanza PermissionDenied."""
        with self.assertRaises(PermissionDenied):
            services.listar_pedidos(self.vendedor_l1, local=self.local_l2)

    def test_vista_abiertos_y_ventas(self):
        """Cada vista devuelve solo los estados que le corresponden."""
        abierto = self.crear_pedido()
        vendido = self.avanzar_a_entregado(self.crear_pedido())

        abiertos = services.listar_pedidos(self.vendedor_l1, vista="abiertos")
        ventas = services.listar_pedidos(self.vendedor_l1, vista="ventas")

        self.assertIn(abierto, abiertos)
        self.assertNotIn(vendido, abiertos)
        self.assertIn(vendido, ventas)
        self.assertNotIn(abierto, ventas)

    def test_filtros_y_busqueda(self):
        """Filtra por estado, cliente y término de búsqueda."""
        pedido = self.crear_pedido()

        por_estado = services.listar_pedidos(
            self.vendedor_l1, estado=EstadoPedido.COTIZADO
        )
        por_cliente = services.listar_pedidos(self.vendedor_l1, cliente=self.cliente)
        por_codigo = services.listar_pedidos(self.vendedor_l1, search=pedido.codigo)
        por_nombre = services.listar_pedidos(self.vendedor_l1, search="Mostrador")

        self.assertIn(pedido, por_estado)
        self.assertIn(pedido, por_cliente)
        self.assertIn(pedido, por_codigo)
        self.assertIn(pedido, por_nombre)

    def test_vista_y_estado_invalidos_fallan(self):
        """Los filtros de vista y estado se validan contra los choices."""
        with self.assertRaises(ValueError):
            services.listar_pedidos(self.vendedor_l1, vista="otra")
        with self.assertRaises(ValueError):
            services.listar_pedidos(self.vendedor_l1, estado="OTRO")

    def test_obtener_pedido_fuera_de_scope_falla(self):
        """El detalle de un pedido de otro local no es accesible."""
        pedido = self.crear_pedido(usuario=self.vendedor_l2, local=self.local_l2)

        with self.assertRaises(PermissionDenied):
            services.obtener_pedido(self.vendedor_l1, pedido.pk)


class AnularPedidoServiceTest(PedidoFixturesMixin, TestCase):
    """Anulación con motivo obligatorio y bloqueo por factura (RF-43)."""

    def test_anular_pedido_exige_motivo(self):
        """Un motivo vacío o solo espacios no anula el pedido."""
        pedido = self.crear_pedido()

        with self.assertRaises(ValueError):
            services.anular_pedido(pedido, motivo="")
        with self.assertRaises(ValueError):
            services.anular_pedido(pedido, motivo="   ")

    def test_anular_pedido_guarda_motivo(self):
        """La anulación guarda estado y justificación."""
        pedido = self.crear_pedido()

        pedido = services.anular_pedido(pedido, motivo="Cliente desistió")

        self.assertEqual(pedido.estado, EstadoPedido.ANULADO)
        self.assertEqual(pedido.motivo_anulacion, "Cliente desistió")

        with self.assertRaises(ValueError):
            services.anular_pedido(pedido, motivo="Segunda anulación")

    def test_anular_pedido_con_factura_activa_falla(self):
        """No se anula un pedido con una factura EMITIDA activa."""
        pedido = self.crear_pedido()
        Factura.objects.create(
            pedido_venta=pedido,
            local=self.local_l1,
            numero="FAC-L01-2026-000001",
            anio=timezone.now().year,
            tipo=TipoFactura.PROPIA,
            estado=EstadoFactura.EMITIDA,
            total=pedido.total,
            moneda=pedido.moneda,
            emitida_por=self.gerente_l1,
        )

        with self.assertRaises(ValueError):
            services.anular_pedido(pedido, motivo="Intento con factura")


@override_settings(ROOT_URLCONF=__name__)
class PedidoAPITest(PedidoFixturesMixin, APITestCase):
    """Endpoints del viewset de pedidos, sin registrar sales/urls.py."""

    def payload_pedido(self):
        """Payload mínimo válido para crear un pedido."""
        return {
            "cliente": self.cliente.pk,
            "local": self.local_l1.pk,
            "lineas": [
                {
                    "tipo_linea": TipoLineaPedido.PRODUCTO,
                    "variante": self.variante.pk,
                    "cantidad": "2",
                }
            ],
        }

    def test_crear_pedido_por_api(self):
        """POST /pedidos/ responde 201 y devuelve el total cotizado."""
        self.client.force_authenticate(self.vendedor_l1)

        response = self.client.post(
            "/api/v1/sales/pedidos/",
            self.payload_pedido(),
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["estado"], "COTIZADO")
        self.assertEqual(response.data["total"], "15.08")
        self.assertEqual(len(response.data["lineas"]), 1)

    def test_listar_pedidos_por_api(self):
        """GET /pedidos/?vista=abiertos devuelve los pedidos abiertos."""
        self.crear_pedido()
        self.client.force_authenticate(self.vendedor_l1)

        response = self.client.get("/api/v1/sales/pedidos/?vista=abiertos")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 1)
        self.assertEqual(response.data["results"][0]["estado"], "COTIZADO")

    def test_vista_invalida_por_api(self):
        """Una vista no admitida responde 400."""
        self.client.force_authenticate(self.vendedor_l1)

        response = self.client.get("/api/v1/sales/pedidos/?vista=otra")

        self.assertEqual(response.status_code, 400)

    def test_confirmar_y_anular_por_api(self):
        """Confirmar es de vendedor; anular exige gerente y motivo (RF-43)."""
        pedido = self.crear_pedido()
        self.client.force_authenticate(self.vendedor_l1)

        confirmar = self.client.post(f"/api/v1/sales/pedidos/{pedido.pk}/confirmar/")
        self.assertEqual(confirmar.status_code, 200)
        self.assertEqual(confirmar.data["estado"], "CONFIRMADO")

        rechazo_vendedor = self.client.post(
            f"/api/v1/sales/pedidos/{pedido.pk}/anular/",
            {"motivo": "Intento sin permiso"},
            format="json",
        )
        self.assertEqual(rechazo_vendedor.status_code, 403)

        self.client.force_authenticate(self.gerente_l1)
        sin_motivo = self.client.post(
            f"/api/v1/sales/pedidos/{pedido.pk}/anular/",
            {},
            format="json",
        )
        self.assertEqual(sin_motivo.status_code, 400)

        con_motivo = self.client.post(
            f"/api/v1/sales/pedidos/{pedido.pk}/anular/",
            {"motivo": "Cliente desistió"},
            format="json",
        )
        self.assertEqual(con_motivo.status_code, 200)
        self.assertEqual(con_motivo.data["estado"], "ANULADO")

    def test_transicion_invalida_por_api(self):
        """Reconfirmar un pedido responde 400."""
        pedido = self.crear_pedido()
        services.confirmar_pedido(pedido, usuario=self.vendedor_l1)
        self.client.force_authenticate(self.vendedor_l1)

        response = self.client.post(f"/api/v1/sales/pedidos/{pedido.pk}/confirmar/")

        self.assertEqual(response.status_code, 400)

    def test_reautorizacion_de_precio_por_api(self):
        """El vendedor recibe 400 y el gerente 200 al reautorizar precio."""
        pedido = self.crear_pedido()
        pedido = services.confirmar_pedido(pedido, usuario=self.vendedor_l1)
        linea = pedido.lineas.get()
        payload = {"lineas": [{"id": linea.pk, "precio_unitario": "1.00"}]}

        self.client.force_authenticate(self.vendedor_l1)
        rechazo = self.client.patch(
            f"/api/v1/sales/pedidos/{pedido.pk}/",
            payload,
            format="json",
        )
        self.assertEqual(rechazo.status_code, 400)

        self.client.force_authenticate(self.gerente_l1)
        aceptado = self.client.patch(
            f"/api/v1/sales/pedidos/{pedido.pk}/",
            payload,
            format="json",
        )
        self.assertEqual(aceptado.status_code, 200)
        self.assertEqual(aceptado.data["total"], "2.00")

    def test_operario_solo_puede_consultar(self):
        """Un operario lista pedidos pero no puede crearlos."""
        self.client.force_authenticate(self.operario_l1)

        listado = self.client.get("/api/v1/sales/pedidos/")
        creacion = self.client.post(
            "/api/v1/sales/pedidos/",
            self.payload_pedido(),
            format="json",
        )

        self.assertEqual(listado.status_code, 200)
        self.assertEqual(creacion.status_code, 403)

    def test_detalle_fuera_de_scope_por_api(self):
        """Un pedido de otro local responde 404 en el detalle."""
        pedido_l2 = self.crear_pedido(usuario=self.vendedor_l2, local=self.local_l2)
        self.client.force_authenticate(self.vendedor_l1)

        response = self.client.get(f"/api/v1/sales/pedidos/{pedido_l2.pk}/")

        self.assertEqual(response.status_code, 404)
