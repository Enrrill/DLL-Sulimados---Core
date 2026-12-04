"""Pruebas de valorización y niveles mínimos (RF-23, RF-24).

Las vistas se prueban con ``APIRequestFactory`` porque las rutas se
registran en ``urls.py`` en el Hito 2.
"""

from decimal import Decimal

from django.core.exceptions import PermissionDenied
from rest_framework import status
from rest_framework.test import APIRequestFactory, APITestCase, force_authenticate

from backend.apps.catalog.choices import TipoCategoria
from backend.apps.catalog.models import (
    Categoria,
    Material,
    Producto,
    UnidadMedida,
    VarianteProducto,
)
from backend.apps.core.choices import RolUsuario
from backend.apps.core.models import Local, TasaCambio, Usuario
from backend.apps.inventory import services
from backend.apps.inventory.models import Lote, NivelMinimo, Stock
from backend.apps.inventory.services import valorizacion as dominio
from backend.apps.inventory.views_valorizacion import (
    AlertaStockViewSet,
    NivelMinimoViewSet,
    ValorizacionViewSet,
)


class BaseValorizacionTest(APITestCase):
    """Escenario base: 2 locales, usuarios por rol, un material y un producto."""

    @classmethod
    def setUpTestData(cls):
        """Locales y usuarios compartidos; evita hashear en cada test."""
        cls.local_l1 = Local.objects.create(codigo="L01", nombre="Local 1")
        cls.local_l2 = Local.objects.create(codigo="L02", nombre="Local 2")
        cls.admin = Usuario.objects.create_user(
            nombre_usuario="admin_val",
            correo="admin.val@dll.test",
            password="x",
            rol=RolUsuario.ADMINISTRADOR,
            is_superuser=True,
        )
        cls.gerente_l1 = Usuario.objects.create_user(
            nombre_usuario="gerente_l1",
            correo="gerente.l1@dll.test",
            password="x",
            rol=RolUsuario.GERENTE,
            local=cls.local_l1,
        )
        cls.vendedor_l1 = Usuario.objects.create_user(
            nombre_usuario="vendedor_val",
            correo="vendedor.val@dll.test",
            password="x",
            rol=RolUsuario.VENDEDOR,
            local=cls.local_l1,
        )

    def setUp(self):
        """Catálogo mutable por prueba y utilidades de la vista."""
        categoria = Categoria.objects.create(
            nombre="Telas", tipo=TipoCategoria.MATERIAL
        )
        unidad = UnidadMedida.objects.create(codigo="m", nombre="Metro")
        self.material = Material.objects.create(
            codigo="TEL-001",
            nombre="Microdurazno",
            categoria=categoria,
            unidad_medida=unidad,
            es_continuo=True,
        )
        self.producto = Producto.objects.create(
            codigo="PRO-001", nombre="Franela"
        )
        self.variante_s = VarianteProducto.objects.create(
            producto=self.producto, sku="FRA-S"
        )
        self.variante_m = VarianteProducto.objects.create(
            producto=self.producto, sku="FRA-M"
        )
        self.factory = APIRequestFactory()
        self._lotes = 0

    def entrada(self, local, cantidad, costo, moneda="USD"):
        """Simula una entrada con lote: crea el lote, suma stock y valoriza."""
        self._lotes += 1
        Lote.objects.create(
            material=self.material,
            local=local,
            numero_lote=f"LOT-{self._lotes:03d}",
            costo_unitario=Decimal(costo),
            moneda=moneda,
        )
        services.entrada_a_stock(local, Decimal(cantidad), material=self.material)
        services.actualizar_costo_promedio(
            material=self.material,
            local=local,
            cantidad_entrante=Decimal(cantidad),
            costo_unitario=Decimal(costo),
            moneda=moneda,
        )

    def costo_promedio(self, local):
        """Costo unitario guardado en los lotes activos del local."""
        costos = set(
            Lote.objects.filter(
                material=self.material, local=local, activo=True
            ).values_list("costo_unitario", flat=True)
        )
        self.assertEqual(len(costos), 1, "Los lotes deben compartir el promedio")
        return costos.pop()

    def llamar(self, vista, acciones, usuario, metodo="get", datos=None,
               pk=None, params=None):
        """Ejecuta un viewset con APIRequestFactory autenticado."""
        peticion = getattr(self.factory, metodo)(
            "/api/v1/inventory/", data=datos if metodo != "get" else params,
            format="json" if metodo != "get" else None,
        )
        force_authenticate(peticion, user=usuario)
        kwargs = {"pk": pk} if pk is not None else {}
        return vista.as_view(acciones)(peticion, **kwargs)


class PromedioPonderadoTest(BaseValorizacionTest):
    """RF-23: costo promedio ponderado por entradas escalonadas."""

    def test_primera_entrada_toma_su_costo(self):
        """Sin existencias previas, el promedio es el costo de la entrada."""
        self.entrada(self.local_l1, "10", "2.00")
        self.assertEqual(self.costo_promedio(self.local_l1), Decimal("2.00"))

    def test_entradas_escalonadas_promedio_ponderado(self):
        """10 m a $2 + 30 m a $3 → (20 + 90) / 40 = $2.75."""
        self.entrada(self.local_l1, "10", "2.00")
        self.entrada(self.local_l1, "30", "3.00")
        self.assertEqual(self.costo_promedio(self.local_l1), Decimal("2.75"))

    def test_promedio_respeta_salidas_previas(self):
        """Tras consumir, pesa lo que queda: 4 m a $2 + 4 m a $4 → $3."""
        self.entrada(self.local_l1, "10", "2.00")
        services.salida_de_stock(
            self.local_l1, Decimal("6"), material=self.material
        )
        self.entrada(self.local_l1, "4", "4.00")
        self.assertEqual(self.costo_promedio(self.local_l1), Decimal("3.00"))

    def test_entrada_en_bolivares_se_convierte_a_usd(self):
        """Una entrada en VES se valora en USD con la tasa vigente."""
        TasaCambio.objects.create(dolares_a_bs=Decimal("50.0000"))
        self.entrada(self.local_l1, "10", "100.00", moneda="VES")
        self.assertEqual(self.costo_promedio(self.local_l1), Decimal("2.00"))

    def test_entrada_en_bolivares_sin_tasa_falla(self):
        """Sin tasa vigente no se puede convertir VES."""
        with self.assertRaises(ValueError):
            self.entrada(self.local_l1, "10", "100.00", moneda="VES")

    def test_cantidad_invalida_falla(self):
        """Cantidad cero o costo negativo son rechazados."""
        with self.assertRaises(ValueError):
            services.actualizar_costo_promedio(
                material=self.material, local=self.local_l1,
                cantidad_entrante=0, costo_unitario=1,
            )
        with self.assertRaises(ValueError):
            services.actualizar_costo_promedio(
                material=self.material, local=self.local_l1,
                cantidad_entrante=1, costo_unitario=-1,
            )


class ValorizacionActualTest(BaseValorizacionTest):
    """RF-23: valorización consolidada por material y por local."""

    def setUp(self):
        super().setUp()
        self.entrada(self.local_l1, "10", "2.00")  # 10 × 2 = 20
        self.entrada(self.local_l2, "5", "4.00")  # 5 × 4 = 20

    def test_valorizacion_por_local(self):
        """Cada local se valora por separado."""
        self.assertEqual(
            services.valorizacion_actual(local=self.local_l1), Decimal("20.00")
        )
        self.assertEqual(
            services.valorizacion_actual(local=self.local_l2), Decimal("20.00")
        )

    def test_valorizacion_consolidada_por_material(self):
        """Sin filtro de local se suman todos los locales."""
        self.assertEqual(
            services.valorizacion_actual(material=self.material),
            Decimal("40.00"),
        )

    def test_valorizacion_ignora_stock_inactivo(self):
        """Un saldo con borrado lógico no se valoriza."""
        stock = Stock.objects.get(
            local=self.local_l1, material=self.material
        )
        stock.activo = False
        stock.save(update_fields=["activo", "actualizado_en"])
        self.assertEqual(
            services.valorizacion_actual(local=self.local_l1), Decimal("0.00")
        )

    def test_endpoint_valorizacion_scope_local(self):
        """El gerente de L01 solo ve la valorización de su local."""
        respuesta = self.llamar(
            ValorizacionViewSet, {"get": "list"}, self.gerente_l1
        )
        self.assertEqual(respuesta.status_code, status.HTTP_200_OK)
        filas = respuesta.data["results"]
        self.assertEqual([f["local"] for f in filas], ["L01"])
        self.assertEqual(filas[0]["valor_total"], "20.00")

    def test_endpoint_valorizacion_requiere_permiso(self):
        """El vendedor no tiene inventory.valorizacion.ver."""
        respuesta = self.llamar(
            ValorizacionViewSet, {"get": "list"}, self.vendedor_l1
        )
        self.assertEqual(respuesta.status_code, status.HTTP_403_FORBIDDEN)


class AlertasNivelMinimoTest(BaseValorizacionTest):
    """RF-24: alertas de stock bajo el mínimo."""

    def setUp(self):
        super().setUp()
        Stock.objects.create(
            local=self.local_l1, material=self.material,
            cantidad_disponible=Decimal("3"),
        )
        Stock.objects.create(
            local=self.local_l1, variante=self.variante_s,
            cantidad_disponible=Decimal("2"),
        )
        Stock.objects.create(
            local=self.local_l1, variante=self.variante_m,
            cantidad_disponible=Decimal("2"),
        )

    def test_material_bajo_minimo_genera_alerta(self):
        """3 m disponibles con mínimo 5 → alerta."""
        NivelMinimo.objects.create(
            local=self.local_l1, material=self.material,
            cantidad_minima_alerta=Decimal("5"),
        )
        alertas = services.verificar_niveles_minimos(local=self.local_l1)
        self.assertEqual(len(alertas), 1)
        self.assertEqual(alertas[0]["tipo_item"], "MATERIAL")
        self.assertEqual(alertas[0]["cantidad_disponible"], Decimal("3"))

    def test_material_sobre_minimo_no_alerta(self):
        """3 m disponibles con mínimo 2 → sin alerta."""
        NivelMinimo.objects.create(
            local=self.local_l1, material=self.material,
            cantidad_minima_alerta=Decimal("2"),
        )
        self.assertEqual(
            services.verificar_niveles_minimos(local=self.local_l1), []
        )

    def test_producto_suma_sus_variantes(self):
        """Franela S (2) + M (2) = 4: alerta con mínimo 5, no con 4."""
        nivel = NivelMinimo.objects.create(
            local=self.local_l1, producto=self.producto,
            cantidad_minima_alerta=Decimal("5"),
        )
        alertas = services.verificar_niveles_minimos(local=self.local_l1)
        self.assertEqual(alertas[0]["cantidad_disponible"], Decimal("4"))
        nivel.cantidad_minima_alerta = Decimal("4")
        nivel.save()
        self.assertEqual(
            services.verificar_niveles_minimos(local=self.local_l1), []
        )

    def test_alerta_producto_ignora_variante_inactiva(self):
        """El mínimo de producto no suma variantes con borrado lógico."""
        stock = Stock.objects.get(
            local=self.local_l1, variante=self.variante_m
        )
        stock.activo = False
        stock.save(update_fields=["activo", "actualizado_en"])
        NivelMinimo.objects.create(
            local=self.local_l1, producto=self.producto,
            cantidad_minima_alerta=Decimal("3"),
        )
        alertas = services.verificar_niveles_minimos(local=self.local_l1)
        self.assertEqual(len(alertas), 1)
        self.assertEqual(alertas[0]["cantidad_disponible"], Decimal("2"))

    def test_minimo_global_solo_sin_filtro_de_local(self):
        """El mínimo global del material se evalúa contra el total."""
        self.material.stock_minimo_global = Decimal("10")
        self.material.save()
        globales = [
            a for a in services.verificar_niveles_minimos()
            if a["alcance"] == "GLOBAL"
        ]
        self.assertEqual(len(globales), 1)
        self.assertEqual(
            services.verificar_niveles_minimos(local=self.local_l1), []
        )

    def test_endpoint_alertas_vendedor_ve_su_local(self):
        """El vendedor (inventory.stock.ver) ve las alertas de su local."""
        NivelMinimo.objects.create(
            local=self.local_l1, material=self.material,
            cantidad_minima_alerta=Decimal("5"),
        )
        respuesta = self.llamar(
            AlertaStockViewSet, {"get": "list"}, self.vendedor_l1
        )
        self.assertEqual(respuesta.status_code, status.HTTP_200_OK)
        self.assertEqual(len(respuesta.data), 1)
        self.assertEqual(respuesta.data[0]["local"], "L01")

    def test_endpoint_alertas_local_ajeno_denegado(self):
        """El vendedor de L01 no puede pedir alertas de L02."""
        respuesta = self.llamar(
            AlertaStockViewSet, {"get": "list"}, self.vendedor_l1,
            params={"local": self.local_l2.pk},
        )
        self.assertEqual(respuesta.status_code, status.HTTP_403_FORBIDDEN)


class AdministrarNivelMinimoTest(BaseValorizacionTest):
    """RF-24: CRUD de niveles mínimos con alcance local."""

    def test_gerente_crea_nivel_en_su_local(self):
        """POST crea el nivel con material o producto."""
        respuesta = self.llamar(
            NivelMinimoViewSet, {"post": "create"}, self.gerente_l1,
            metodo="post",
            datos={
                "local": self.local_l1.pk,
                "material": self.material.pk,
                "cantidad_minima_alerta": "5",
            },
        )
        self.assertEqual(respuesta.status_code, status.HTTP_201_CREATED)
        self.assertTrue(
            NivelMinimo.objects.filter(
                local=self.local_l1, material=self.material
            ).exists()
        )

    def test_usuario_l1_no_administra_niveles_de_l2(self):
        """Crear un nivel en L02 desde L01 → 403; el servicio lo impide."""
        respuesta = self.llamar(
            NivelMinimoViewSet, {"post": "create"}, self.gerente_l1,
            metodo="post",
            datos={
                "local": self.local_l2.pk,
                "material": self.material.pk,
                "cantidad_minima_alerta": "5",
            },
        )
        self.assertEqual(respuesta.status_code, status.HTTP_403_FORBIDDEN)
        nivel_l2 = NivelMinimo.objects.create(
            local=self.local_l2, material=self.material,
            cantidad_minima_alerta=Decimal("1"),
        )
        with self.assertRaises(PermissionDenied):
            dominio.actualizar_nivel_minimo(
                self.gerente_l1, nivel_l2, cantidad_minima_alerta=3
            )

    def test_vendedor_no_puede_crear(self):
        """Sin inventory.nivel_minimo.administrar → 403."""
        respuesta = self.llamar(
            NivelMinimoViewSet, {"post": "create"}, self.vendedor_l1,
            metodo="post",
            datos={
                "local": self.local_l1.pk,
                "material": self.material.pk,
                "cantidad_minima_alerta": "5",
            },
        )
        self.assertEqual(respuesta.status_code, status.HTTP_403_FORBIDDEN)

    def test_material_y_producto_a_la_vez_es_invalido(self):
        """El nivel lleva material o producto, nunca ambos."""
        with self.assertRaises(ValueError):
            dominio.crear_nivel_minimo(
                self.gerente_l1, local=self.local_l1,
                material=self.material, producto=self.producto,
                cantidad_minima_alerta=1,
            )

    def test_patch_y_baja_logica(self):
        """PATCH cambia el umbral; DELETE lo desactiva y luego se reactiva."""
        nivel = NivelMinimo.objects.create(
            local=self.local_l1, material=self.material,
            cantidad_minima_alerta=Decimal("1"),
        )
        respuesta = self.llamar(
            NivelMinimoViewSet, {"patch": "partial_update"}, self.gerente_l1,
            metodo="patch", datos={"cantidad_minima_alerta": "8"}, pk=nivel.pk,
        )
        self.assertEqual(respuesta.status_code, status.HTTP_200_OK)
        nivel.refresh_from_db()
        self.assertEqual(nivel.cantidad_minima_alerta, Decimal("8"))

        respuesta = self.llamar(
            NivelMinimoViewSet, {"delete": "destroy"}, self.gerente_l1,
            metodo="delete", pk=nivel.pk,
        )
        self.assertEqual(respuesta.status_code, status.HTTP_204_NO_CONTENT)
        nivel.refresh_from_db()
        self.assertFalse(nivel.activo)

        reactivado = dominio.crear_nivel_minimo(
            self.gerente_l1, local=self.local_l1, material=self.material,
            cantidad_minima_alerta=2,
        )
        self.assertEqual(reactivado.pk, nivel.pk)
        self.assertTrue(reactivado.activo)

    def test_listado_respeta_alcance(self):
        """El gerente de L01 lista solo los niveles de su local."""
        NivelMinimo.objects.create(
            local=self.local_l1, material=self.material,
            cantidad_minima_alerta=Decimal("1"),
        )
        NivelMinimo.objects.create(
            local=self.local_l2, material=self.material,
            cantidad_minima_alerta=Decimal("1"),
        )
        niveles = services.listar_niveles_minimos(self.gerente_l1)
        self.assertEqual([n.local_id for n in niveles], [self.local_l1.pk])
