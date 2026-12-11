"""Pruebas de facturación propia, stock, nota de entrega y anulación (RF-40, RF-41, RF-43)."""

from datetime import timedelta
from decimal import Decimal
from unittest.mock import patch

from django.core.exceptions import PermissionDenied
from django.test import TestCase, override_settings
from django.urls import include, path
from django.utils import timezone
from rest_framework.routers import DefaultRouter
from rest_framework.test import APITestCase

from backend.apps.inventory.choices import TipoMovimiento
from backend.apps.inventory.models import MovimientoStock, Stock
from backend.apps.sales import services
from backend.apps.sales.choices import (
    EstadoFactura,
    EstadoPedido,
    TipoFactura,
)
from backend.apps.sales.tests.test_pedido import PedidoFixturesMixin
from backend.apps.sales.views_factura import FacturaViewSet
from backend.apps.sales.views_pedido import PedidoViewSet

router = DefaultRouter()
router.register(r"pedidos", PedidoViewSet, basename="test-factura-pedido")
router.register(r"facturas", FacturaViewSet, basename="test-factura")

urlpatterns = [
    path("api/v1/sales/", include(router.urls)),
]


class FacturaFixturesMixin(PedidoFixturesMixin):
    """Agrega helpers y stock mutable por prueba para facturación."""

    def setUp(self):
        """Inicializa el stock disponible por prueba."""
        super().setUp()
        self.stock_l1 = Stock.objects.create(
            local=self.local_l1,
            variante=self.variante,
            cantidad_disponible=Decimal("20.0000"),
        )
        self.stock_l2 = Stock.objects.create(
            local=self.local_l2,
            variante=self.variante,
            cantidad_disponible=Decimal("10.0000"),
        )

    def avanzar_a_listo(self, pedido):
        """Lleva un pedido por la máquina de estados hasta LISTO."""
        pedido = services.confirmar_pedido(pedido, usuario=self.vendedor_l1)
        pedido = services.enviar_a_produccion(pedido, usuario=self.vendedor_l1)
        return services.marcar_pedido_listo(pedido, usuario=self.vendedor_l1)


class EmitirFacturaServiceTest(FacturaFixturesMixin, TestCase):
    """Emisión correlativa de facturas y descuento de stock (RF-40)."""

    def test_emitir_factura_desde_entregado_descuenta_stock(self):
        """Emite factura PROPIA, genera correlativo y descuenta stock físico."""
        pedido = self.avanzar_a_entregado(
            self.crear_pedido(
                lineas=[
                    self.linea_producto(cantidad=Decimal("2")),
                    self.linea_personalizada(cantidad=Decimal("1")),
                    self.linea_servicio(cantidad=Decimal("3")),
                ]
            )
        )

        factura = services.emitir_factura(pedido, usuario=self.vendedor_l1)

        pedido.refresh_from_db()
        self.stock_l1.refresh_from_db()
        self.assertEqual(factura.estado, EstadoFactura.EMITIDA)
        self.assertEqual(factura.tipo, TipoFactura.PROPIA)
        self.assertTrue(factura.numero.startswith("FAC-L01-"))
        self.assertEqual(factura.total, pedido.total)
        self.assertEqual(pedido.estado, EstadoPedido.FACTURADO)
        self.assertEqual(self.stock_l1.cantidad_disponible, Decimal("17.0000"))
        movimientos = MovimientoStock.objects.filter(
            local=self.local_l1,
            tipo=TipoMovimiento.SALIDA,
            referencia=factura.numero,
        )
        self.assertEqual(movimientos.count(), 2)

    def test_emitir_factura_desde_listo_y_consulta_saldo(self):
        """Acepta pedidos LISTO y consulta saldo_pedido sin fallar si es stub."""
        pedido = self.avanzar_a_listo(self.crear_pedido())

        with patch(
            "backend.apps.sales.services.cobro.saldo_pedido",
            return_value={
                "total_usd": Decimal("15.08"),
                "pagado_usd": Decimal("0.00"),
                "saldo_pendiente_usd": Decimal("15.08"),
            },
        ) as mock_saldo:
            factura = services.emitir_factura(
                pedido, usuario=self.vendedor_l1, tipo=TipoFactura.FISCAL
            )

        mock_saldo.assert_called_once()
        self.assertEqual(factura.tipo, TipoFactura.FISCAL)

    def test_correlativo_unico_por_local_y_anio(self):
        """Incrementa secuencialmente por local sin colisionar entre locales."""
        p1 = self.avanzar_a_listo(self.crear_pedido())
        p2 = self.avanzar_a_listo(self.crear_pedido())
        p3 = services.confirmar_pedido(
            self.crear_pedido(usuario=self.vendedor_l2, local=self.local_l2),
            usuario=self.vendedor_l2,
        )
        p3 = services.marcar_pedido_listo(p3, usuario=self.vendedor_l2)

        f1 = services.emitir_factura(p1, usuario=self.vendedor_l1)
        f2 = services.emitir_factura(p2, usuario=self.vendedor_l1)
        f3 = services.emitir_factura(p3, usuario=self.vendedor_l2)

        self.assertTrue(f1.numero.endswith("-000001"))
        self.assertTrue(f2.numero.endswith("-000002"))
        self.assertTrue(f3.numero.startswith("FAC-L02-"))
        self.assertTrue(f3.numero.endswith("-000001"))

    def test_emitir_factura_rechaza_estado_no_apto(self):
        """No permite facturar pedidos COTIZADO, CONFIRMADO o ANULADO."""
        cotizado = self.crear_pedido()
        with self.assertRaises(ValueError):
            services.emitir_factura(cotizado, usuario=self.vendedor_l1)

        confirmado = services.confirmar_pedido(
            self.crear_pedido(), usuario=self.vendedor_l1
        )
        with self.assertRaises(ValueError):
            services.emitir_factura(confirmado, usuario=self.vendedor_l1)

    def test_emitir_factura_rechaza_stock_insuficiente_y_revierte(self):
        """Si no hay stock suficiente, hace rollback sin crear factura."""
        pedido = self.avanzar_a_listo(
            self.crear_pedido(lineas=[self.linea_producto(cantidad=Decimal("50"))])
        )

        with self.assertRaises(ValueError):
            services.emitir_factura(pedido, usuario=self.vendedor_l1)

        pedido.refresh_from_db()
        self.stock_l1.refresh_from_db()
        self.assertEqual(pedido.estado, EstadoPedido.LISTO)
        self.assertFalse(pedido.facturas.exists())
        self.assertEqual(self.stock_l1.cantidad_disponible, Decimal("20.0000"))

    def test_emitir_factura_rechaza_duplicada_y_local_ajeno(self):
        """Impide doble factura activa y emisión desde otro local."""
        pedido = self.avanzar_a_listo(self.crear_pedido())
        services.emitir_factura(pedido, usuario=self.vendedor_l1)

        pedido.estado = EstadoPedido.ENTREGADO
        pedido.save(update_fields=["estado", "actualizado_en"])
        with self.assertRaises(ValueError):
            services.emitir_factura(pedido, usuario=self.vendedor_l1)

        otro = self.avanzar_a_listo(self.crear_pedido())
        with self.assertRaises(PermissionDenied):
            services.emitir_factura(otro, usuario=self.vendedor_l2)


class AnularFacturaServiceTest(FacturaFixturesMixin, TestCase):
    """Anulación de factura con motivo y reversa de stock (RF-43)."""

    def test_anular_factura_revierte_stock_y_libera_pedido(self):
        """Anula factura, repone stock y deja el pedido listo para re-operar."""
        pedido = self.avanzar_a_entregado(self.crear_pedido())
        factura = services.emitir_factura(pedido, usuario=self.vendedor_l1)
        self.stock_l1.refresh_from_db()
        self.assertEqual(self.stock_l1.cantidad_disponible, Decimal("18.0000"))

        anulada = services.anular_factura(
            factura, motivo="Error en datos fiscales", usuario=self.gerente_l1
        )

        pedido.refresh_from_db()
        self.stock_l1.refresh_from_db()
        self.assertEqual(anulada.estado, EstadoFactura.ANULADA)
        self.assertEqual(anulada.motivo_anulacion, "Error en datos fiscales")
        self.assertEqual(self.stock_l1.cantidad_disponible, Decimal("20.0000"))
        self.assertEqual(pedido.estado, EstadoPedido.LISTO)
        self.assertTrue(
            MovimientoStock.objects.filter(
                local=self.local_l1,
                tipo=TipoMovimiento.ENTRADA,
                referencia=f"ANUL-{factura.numero}",
            ).exists()
        )

        # Permite re-facturar o anular el pedido tras anular la factura
        nueva = services.emitir_factura(pedido, usuario=self.vendedor_l1)
        self.assertNotEqual(nueva.numero, factura.numero)

    def test_anular_factura_permite_anular_pedido_despues(self):
        """Tras anular la factura, se puede anular el pedido."""
        pedido = self.avanzar_a_listo(self.crear_pedido())
        factura = services.emitir_factura(pedido, usuario=self.vendedor_l1)

        services.anular_factura(
            factura, motivo="Cliente canceló compra", usuario=self.gerente_l1
        )
        pedido.refresh_from_db()
        pedido = services.anular_pedido(
            pedido, motivo="Pedido cancelado", usuario=self.gerente_l1
        )
        self.assertEqual(pedido.estado, EstadoPedido.ANULADO)

    def test_anular_factura_exige_motivo_y_bloquea_doble_anulacion(self):
        """Rechaza motivo vacío, demasiado largo y segunda anulación."""
        pedido = self.avanzar_a_listo(self.crear_pedido())
        factura = services.emitir_factura(pedido, usuario=self.vendedor_l1)

        with self.assertRaises(ValueError):
            services.anular_factura(factura, motivo="   ", usuario=self.gerente_l1)
        with self.assertRaises(ValueError):
            services.anular_factura(factura, motivo="x" * 201, usuario=self.gerente_l1)

        services.anular_factura(
            factura, motivo="Anulación válida", usuario=self.gerente_l1
        )
        with self.assertRaises(ValueError):
            services.anular_factura(
                factura, motivo="Segunda vez", usuario=self.gerente_l1
            )

    def test_anular_factura_fuera_de_alcance_falla(self):
        """Un usuario de L02 no puede anular una factura de L01."""
        pedido = self.avanzar_a_listo(self.crear_pedido())
        factura = services.emitir_factura(pedido, usuario=self.vendedor_l1)

        with self.assertRaises(PermissionDenied):
            services.anular_factura(
                factura, motivo="Intento ajeno", usuario=self.vendedor_l2
            )


class NotaEntregaYConsultaFacturaTest(FacturaFixturesMixin, TestCase):
    """Nota de entrega (RF-41) y listado/consulta de facturas."""

    def test_datos_nota_entrega_incluye_solo_items_fisicos(self):
        """Prepara estructura serializable excluyendo servicios puros."""
        pedido = self.avanzar_a_listo(
            self.crear_pedido(
                lineas=[
                    self.linea_producto(cantidad=Decimal("2"), nota="Talla M"),
                    self.linea_personalizada(cantidad=Decimal("1")),
                    self.linea_servicio(cantidad=Decimal("4")),
                ]
            )
        )
        factura = services.emitir_factura(pedido, usuario=self.vendedor_l1)

        datos = services.datos_nota_entrega(pedido, usuario=self.vendedor_l1)

        self.assertEqual(datos["tipo_documento"], "nota_entrega")
        self.assertEqual(datos["pedido"]["codigo"], pedido.codigo)
        self.assertEqual(datos["factura"]["numero"], factura.numero)
        self.assertEqual(datos["cliente"]["nombre"], self.cliente.nombre)
        self.assertEqual(len(datos["items"]), 2)
        self.assertEqual(datos["items"][0]["sku"], self.variante.sku)
        self.assertEqual(datos["items"][0]["nota"], "Talla M")
        self.assertEqual(datos["items"][1]["medida"], "11.0000 OZ")

    def test_datos_nota_entrega_rechaza_cotizado_y_local_ajeno(self):
        """No genera nota de entrega en COTIZADO ni para otro local."""
        cotizado = self.crear_pedido()
        with self.assertRaises(ValueError):
            services.datos_nota_entrega(cotizado, usuario=self.vendedor_l1)

        listo = self.avanzar_a_listo(self.crear_pedido())
        with self.assertRaises(PermissionDenied):
            services.datos_nota_entrega(listo, usuario=self.vendedor_l2)

    def test_listar_facturas_respeta_scope_y_filtros(self):
        """Filtra por alcance, estado, tipo, fechas y búsqueda libre."""
        p1 = self.avanzar_a_listo(self.crear_pedido())
        f1 = services.emitir_factura(p1, usuario=self.vendedor_l1)

        p2 = services.confirmar_pedido(
            self.crear_pedido(usuario=self.vendedor_l2, local=self.local_l2),
            usuario=self.vendedor_l2,
        )
        p2 = services.marcar_pedido_listo(p2, usuario=self.vendedor_l2)
        f2 = services.emitir_factura(
            p2, usuario=self.vendedor_l2, tipo=TipoFactura.FISCAL
        )

        visibles_l1 = list(services.listar_facturas(self.vendedor_l1))
        self.assertEqual(visibles_l1, [f1])
        self.assertEqual(services.listar_facturas(self.admin).count(), 2)

        hoy = timezone.localdate()
        filtradas = services.listar_facturas(
            self.admin,
            estado=EstadoFactura.EMITIDA,
            tipo=TipoFactura.FISCAL,
            fecha_desde=hoy.isoformat(),
            fecha_hasta=hoy.isoformat(),
            search=f2.numero,
        )
        self.assertEqual(list(filtradas), [f2])

        with self.assertRaises(PermissionDenied):
            services.listar_facturas(self.vendedor_l1, local=self.local_l2)
        with self.assertRaises(ValueError):
            services.listar_facturas(
                self.admin,
                fecha_desde=(hoy + timedelta(days=1)).isoformat(),
                fecha_hasta=hoy.isoformat(),
            )


@override_settings(ROOT_URLCONF=__name__)
class FacturaAPITest(FacturaFixturesMixin, APITestCase):
    """Endpoints REST de facturación propia y nota de entrega."""

    def test_emitir_listar_y_detalle_factura_por_api(self):
        """POST /facturas/emitir/ crea factura 201 y GET lista/detalla."""
        pedido = self.avanzar_a_listo(self.crear_pedido())
        self.client.force_authenticate(self.vendedor_l1)

        emitir = self.client.post(
            "/api/v1/sales/facturas/emitir/",
            {"pedido": pedido.pk},
            format="json",
        )
        self.assertEqual(emitir.status_code, 201)
        self.assertEqual(emitir.data["estado"], EstadoFactura.EMITIDA)
        factura_id = emitir.data["id"]

        listado = self.client.get("/api/v1/sales/facturas/")
        self.assertEqual(listado.status_code, 200)
        self.assertEqual(listado.data["count"], 1)

        detalle = self.client.get(f"/api/v1/sales/facturas/{factura_id}/")
        self.assertEqual(detalle.status_code, 200)
        self.assertEqual(detalle.data["pedido_codigo"], pedido.codigo)

    def test_facturar_y_nota_entrega_desde_pedidos_por_api(self):
        """POST /pedidos/{id}/facturar/ y GET /pedidos/{id}/nota-entrega/."""
        pedido = self.avanzar_a_listo(self.crear_pedido())
        self.client.force_authenticate(self.vendedor_l1)

        facturar = self.client.post(
            f"/api/v1/sales/pedidos/{pedido.pk}/facturar/",
            {},
            format="json",
        )
        self.assertEqual(facturar.status_code, 201)

        nota = self.client.get(f"/api/v1/sales/pedidos/{pedido.pk}/nota-entrega/")
        self.assertEqual(nota.status_code, 200)
        self.assertEqual(nota.data["tipo_documento"], "nota_entrega")
        self.assertEqual(len(nota.data["items"]), 1)

    def test_anular_factura_por_api_respeta_rbac_y_revierte_stock(self):
        """Vendedor recibe 403; gerente anula con motivo y repone stock."""
        pedido = self.avanzar_a_listo(self.crear_pedido())
        factura = services.emitir_factura(pedido, usuario=self.vendedor_l1)

        self.client.force_authenticate(self.vendedor_l1)
        rechazo = self.client.post(
            f"/api/v1/sales/facturas/{factura.pk}/anular/",
            {"motivo": "Sin permiso"},
            format="json",
        )
        self.assertEqual(rechazo.status_code, 403)

        self.client.force_authenticate(self.gerente_l1)
        sin_motivo = self.client.post(
            f"/api/v1/sales/facturas/{factura.pk}/anular/",
            {},
            format="json",
        )
        self.assertEqual(sin_motivo.status_code, 400)

        anulada = self.client.post(
            f"/api/v1/sales/facturas/{factura.pk}/anular/",
            {"motivo": "Devolución de mercancía"},
            format="json",
        )
        self.assertEqual(anulada.status_code, 200)
        self.assertEqual(anulada.data["estado"], EstadoFactura.ANULADA)
        self.stock_l1.refresh_from_db()
        self.assertEqual(self.stock_l1.cantidad_disponible, Decimal("20.0000"))

    def test_emitir_factura_stock_insuficiente_responde_400(self):
        """Stock insuficiente responde 400 sin emitir factura."""
        pedido = self.avanzar_a_listo(
            self.crear_pedido(lineas=[self.linea_producto(cantidad=Decimal("99"))])
        )
        self.client.force_authenticate(self.vendedor_l1)

        response = self.client.post(
            "/api/v1/sales/facturas/emitir/",
            {"pedido": pedido.pk},
            format="json",
        )
        self.assertEqual(response.status_code, 400)

    def test_operario_no_puede_emitir_factura(self):
        """Un operario recibe 403 al intentar facturar."""
        pedido = self.avanzar_a_listo(self.crear_pedido())
        self.client.force_authenticate(self.operario_l1)

        response = self.client.post(
            "/api/v1/sales/facturas/emitir/",
            {"pedido": pedido.pk},
            format="json",
        )
        self.assertEqual(response.status_code, 403)
