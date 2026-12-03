"""Pruebas de consulta de stock con alcance multi-local (RF-16/17)."""

from decimal import Decimal

from django.core.exceptions import PermissionDenied
from rest_framework import status
from rest_framework.test import APITestCase

from backend.apps.catalog.choices import TipoCategoria
from backend.apps.catalog.models import (
    Categoria,
    Material,
    Producto,
    UnidadMedida,
    VarianteProducto,
)
from backend.apps.core.choices import RolUsuario
from backend.apps.core.models import Local, Usuario
from backend.apps.inventory import services
from backend.apps.inventory.choices import TipoMovimiento
from backend.apps.inventory.models import MovimientoStock, Stock


class BaseInventarioTest(APITestCase):
    """Escenario base: 2 locales, 4 usuarios y stock en ambos."""

    @classmethod
    def setUpTestData(cls):
        """Locales y usuarios compartidos; evita hashear en cada test."""
        cls.local_l1 = Local.objects.create(
            codigo="L01", nombre="Local Principal"
        )
        cls.local_l2 = Local.objects.create(
            codigo="L02", nombre="Local 2"
        )
        cls.admin = Usuario.objects.create_user(
            nombre_usuario="admin_stock",
            correo="admin.stock@dll.test",
            password="x",
            rol=RolUsuario.ADMINISTRADOR,
            is_superuser=True,
        )
        cls.gerente_global = Usuario.objects.create_user(
            nombre_usuario="gerente_stock",
            correo="gerente.stock@dll.test",
            password="x",
            rol=RolUsuario.GERENTE,
            local=cls.local_l1,
            es_global=True,
        )
        cls.operario_l1 = Usuario.objects.create_user(
            nombre_usuario="operario_l1",
            correo="operario.l1@dll.test",
            password="x",
            rol=RolUsuario.OPERARIO,
            local=cls.local_l1,
        )
        cls.vendedor_l1 = Usuario.objects.create_user(
            nombre_usuario="vendedor_l1",
            correo="vendedor.l1@dll.test",
            password="x",
            rol=RolUsuario.VENDEDOR,
            local=cls.local_l1,
        )

    def setUp(self):
        """Catálogo y saldos mutables por prueba."""
        self.categoria = Categoria.objects.create(
            nombre="Tintas", tipo=TipoCategoria.MATERIAL
        )
        self.unidad = UnidadMedida.objects.create(
            codigo="und", nombre="Unidades"
        )
        self.material = Material.objects.create(
            codigo="TIN-001",
            nombre="Tinta Cyan",
            categoria=self.categoria,
            unidad_medida=self.unidad,
        )
        self.producto = Producto.objects.create(
            codigo="PRO-001", nombre="Taza Blanca 11oz"
        )
        self.variante = VarianteProducto.objects.create(
            producto=self.producto, sku="TAZ-11OZ-BLA"
        )

        self.stock_mat_l1 = Stock.objects.create(
            local=self.local_l1,
            material=self.material,
            cantidad_disponible=Decimal("10.0000"),
        )
        self.stock_var_l1 = Stock.objects.create(
            local=self.local_l1,
            variante=self.variante,
            cantidad_disponible=Decimal("5.0000"),
        )
        self.stock_mat_l2 = Stock.objects.create(
            local=self.local_l2,
            material=self.material,
            cantidad_disponible=Decimal("7.0000"),
        )
        self.stock_var_l2 = Stock.objects.create(
            local=self.local_l2,
            variante=self.variante,
            cantidad_disponible=Decimal("3.0000"),
        )


class StockScopeServiceTest(BaseInventarioTest):
    """Alcance multi-local de los servicios de stock (RF-16)."""

    def test_listar_stock_scope_por_local(self):
        """El operario de L01 solo ve el stock de su local."""
        stocks = services.listar_stock(self.operario_l1)
        self.assertEqual(stocks.count(), 2)
        self.assertTrue(
            all(s.local == self.local_l1 for s in stocks)
        )

    def test_listar_stock_es_global_ve_todos(self):
        """Un usuario es_global ve el stock de todos los locales."""
        stocks = services.listar_stock(self.gerente_global)
        self.assertEqual(stocks.count(), 4)

    def test_listar_stock_local_ajeno_denegado(self):
        """Operario de L01 no puede consultar el stock de L02."""
        with self.assertRaises(PermissionDenied):
            services.listar_stock(self.operario_l1, local=self.local_l2)

    def test_listar_stock_por_tipo_material(self):
        """Filtro tipo=material devuelve solo materiales (RF-17)."""
        stocks = services.listar_stock(
            self.gerente_global, tipo="material"
        )
        self.assertEqual(stocks.count(), 2)
        self.assertTrue(all(s.material_id for s in stocks))

    def test_listar_stock_por_tipo_producto(self):
        """Filtro tipo=producto devuelve solo variantes (RF-17)."""
        stocks = services.listar_stock(
            self.gerente_global, tipo="producto"
        )
        self.assertEqual(stocks.count(), 2)
        self.assertTrue(all(s.variante_id for s in stocks))

    def test_listar_stock_tipo_invalido(self):
        """Un tipo no admitido lanza ValueError."""
        with self.assertRaises(ValueError):
            services.listar_stock(self.gerente_global, tipo="otra")

    def test_listar_stock_search(self):
        """El texto libre filtra por código o nombre del ítem."""
        stocks = services.listar_stock(
            self.gerente_global, search="TIN-001"
        )
        self.assertEqual(stocks.count(), 2)

    def test_consolidado_global(self):
        """El consolidado suma el mismo ítem en todos los locales."""
        filas = services.consolidado_global(self.gerente_global)
        self.assertEqual(len(filas), 2)
        material = next(
            f for f in filas if f["tipo"] == "material"
        )
        self.assertEqual(material["item_codigo"], "TIN-001")
        self.assertEqual(material["cantidad_total"], Decimal("17.0000"))

    def test_consolidado_sin_alcance_global(self):
        """Operario sin es_global no puede ver el consolidado."""
        with self.assertRaises(PermissionDenied):
            services.consolidado_global(self.operario_l1)

    def test_listar_stock_ignora_inactivos(self):
        """El borrado lógico excluye el saldo del listado."""
        self.stock_mat_l1.activo = False
        self.stock_mat_l1.save(update_fields=["activo", "actualizado_en"])
        stocks = services.listar_stock(self.operario_l1)
        self.assertEqual(list(stocks), [self.stock_var_l1])

    def test_listar_stock_ignora_item_inactivo(self):
        """Un material desactivado no expone su saldo."""
        self.material.activo = False
        self.material.save(update_fields=["activo", "actualizado_en"])
        stocks = services.listar_stock(self.gerente_global)
        self.assertEqual(
            {s.id for s in stocks}, {self.stock_var_l1.id, self.stock_var_l2.id}
        )

    def test_consolidado_ignora_inactivos(self):
        """El consolidado no suma saldos con borrado lógico."""
        self.stock_mat_l2.activo = False
        self.stock_mat_l2.save(update_fields=["activo", "actualizado_en"])
        filas = services.consolidado_global(self.gerente_global)
        material = next(f for f in filas if f["tipo"] == "material")
        self.assertEqual(material["cantidad_total"], Decimal("10.0000"))

    def test_obtener_stock_ajeno_denegado(self):
        """Detalle de stock de otro local deniega el acceso."""
        with self.assertRaises(PermissionDenied):
            services.obtener_stock(self.operario_l1, self.stock_mat_l2.id)

    def test_obtener_stock_inexistente(self):
        """Un id inexistente lanza DoesNotExist (404 en la API)."""
        with self.assertRaises(Stock.DoesNotExist):
            services.obtener_stock(self.operario_l1, 999999)


class MovimientosStockServiceTest(BaseInventarioTest):
    """Entradas y salidas del núcleo compartido de movimientos."""

    def test_entrada_a_stock_suma_y_registra(self):
        """La entrada incrementa el saldo y crea el movimiento ENTRADA."""
        services.entrada_a_stock(
            self.local_l1,
            Decimal("2.5"),
            material=self.material,
            referencia="OC-1",
        )
        self.stock_mat_l1.refresh_from_db()
        self.assertEqual(
            self.stock_mat_l1.cantidad_disponible, Decimal("12.5000")
        )
        mov = MovimientoStock.objects.get(referencia="OC-1")
        self.assertEqual(mov.tipo, TipoMovimiento.ENTRADA)
        self.assertEqual(mov.cantidad, Decimal("2.5000"))

    def test_salida_de_stock_valida_saldo(self):
        """Una salida mayor al saldo disponible lanza ValueError."""
        with self.assertRaises(ValueError):
            services.salida_de_stock(
                self.local_l2,
                Decimal("999"),
                material=self.material,
            )

    def test_salida_de_stock_resta_y_registra(self):
        """La salida descuenta el saldo y crea el movimiento SALIDA."""
        services.salida_de_stock(
            self.local_l2,
            Decimal("2"),
            material=self.material,
            referencia="OP-7",
        )
        self.stock_mat_l2.refresh_from_db()
        self.assertEqual(
            self.stock_mat_l2.cantidad_disponible, Decimal("5.0000")
        )
        mov = MovimientoStock.objects.get(referencia="OP-7")
        self.assertEqual(mov.tipo, TipoMovimiento.SALIDA)
        self.assertEqual(mov.material, self.material)
        self.assertIsNone(mov.variante)

    def test_movimiento_variante_guarda_item(self):
        """La salida de una variante registra su FK de trazabilidad."""
        services.salida_de_stock(
            self.local_l1,
            Decimal("2"),
            variante=self.variante,
            referencia="OP-VAR",
        )
        mov = MovimientoStock.objects.get(referencia="OP-VAR")
        self.assertEqual(mov.variante, self.variante)
        self.assertIsNone(mov.material)


class StockApiTest(BaseInventarioTest):
    """Endpoints /api/v1/inventory/stocks/ y /movimientos/ (RF-16/17)."""

    def test_stocks_sin_autenticar(self):
        """Sin token la API responde 401/403."""
        respuesta = self.client.get("/api/v1/inventory/stocks/")
        self.assertIn(
            respuesta.status_code,
            (status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN),
        )

    def test_stocks_scope_local_api(self):
        """El operario de L01 recibe solo sus 2 saldos paginados."""
        self.client.force_authenticate(user=self.operario_l1)
        respuesta = self.client.get("/api/v1/inventory/stocks/")
        self.assertEqual(respuesta.status_code, status.HTTP_200_OK)
        datos = respuesta.json()
        self.assertEqual(datos["count"], 2)
        codigos = {r["local_codigo"] for r in datos["results"]}
        self.assertEqual(codigos, {"L01"})

    def test_stocks_filtro_tipo_api(self):
        """El filtro tipo=material separa las dos vistas (RF-17)."""
        self.client.force_authenticate(user=self.gerente_global)
        respuesta = self.client.get(
            "/api/v1/inventory/stocks/?tipo=material"
        )
        self.assertEqual(respuesta.status_code, status.HTTP_200_OK)
        datos = respuesta.json()
        self.assertEqual(datos["count"], 2)
        self.assertTrue(
            all(r["tipo_item"] == "material" for r in datos["results"])
        )

    def test_stocks_tipo_invalido_api(self):
        """Un tipo no admitido responde 400."""
        self.client.force_authenticate(user=self.gerente_global)
        respuesta = self.client.get(
            "/api/v1/inventory/stocks/?tipo=xyz"
        )
        self.assertEqual(respuesta.status_code, status.HTTP_400_BAD_REQUEST)

    def test_stocks_local_inexistente_api(self):
        """Un local inexistente responde 404."""
        self.client.force_authenticate(user=self.gerente_global)
        respuesta = self.client.get(
            "/api/v1/inventory/stocks/?local=999999"
        )
        self.assertEqual(respuesta.status_code, status.HTTP_404_NOT_FOUND)

    def test_stocks_local_ajeno_api(self):
        """Pedir el stock de otro local responde 403."""
        self.client.force_authenticate(user=self.operario_l1)
        respuesta = self.client.get(
            f"/api/v1/inventory/stocks/?local={self.local_l2.id}"
        )
        self.assertEqual(
            respuesta.status_code, status.HTTP_403_FORBIDDEN
        )

    def test_consolidado_global_api(self):
        """El consolidado devuelve los totales para un usuario global."""
        self.client.force_authenticate(user=self.gerente_global)
        respuesta = self.client.get(
            "/api/v1/inventory/stocks/consolidado/"
        )
        self.assertEqual(respuesta.status_code, status.HTTP_200_OK)
        filas = respuesta.json()
        material = next(f for f in filas if f["tipo"] == "material")
        self.assertEqual(material["cantidad_total"], Decimal("17.0000"))

    def test_consolidado_operario_api(self):
        """El operario no tiene permiso ni alcance de consolidado."""
        self.client.force_authenticate(user=self.operario_l1)
        respuesta = self.client.get(
            "/api/v1/inventory/stocks/consolidado/"
        )
        self.assertEqual(
            respuesta.status_code, status.HTTP_403_FORBIDDEN
        )

    def test_movimientos_scope_api(self):
        """El historial de movimientos se acota al local del usuario."""
        services.entrada_a_stock(
            self.local_l2,
            Decimal("1"),
            material=self.material,
            referencia="MOV-L2",
        )
        self.client.force_authenticate(user=self.operario_l1)
        respuesta = self.client.get("/api/v1/inventory/movimientos/")
        self.assertEqual(respuesta.status_code, status.HTTP_200_OK)
        self.assertEqual(respuesta.json()["count"], 0)

    def test_detalle_stock_api(self):
        """El detalle de un saldo propio responde 200 con su ítem."""
        self.client.force_authenticate(user=self.operario_l1)
        respuesta = self.client.get(
            f"/api/v1/inventory/stocks/{self.stock_mat_l1.id}/"
        )
        self.assertEqual(respuesta.status_code, status.HTTP_200_OK)
        datos = respuesta.json()
        self.assertEqual(datos["tipo_item"], "material")
        self.assertEqual(datos["item_codigo"], "TIN-001")

    def test_movimiento_api_expone_item(self):
        """El historial resuelve el ítem del movimiento."""
        services.entrada_a_stock(
            self.local_l1,
            Decimal("1"),
            material=self.material,
            referencia="MOV-ITEM",
        )
        self.client.force_authenticate(user=self.operario_l1)
        respuesta = self.client.get("/api/v1/inventory/movimientos/")
        self.assertEqual(respuesta.status_code, status.HTTP_200_OK)
        mov = respuesta.json()["results"][0]
        self.assertEqual(mov["tipo_item"], "material")
        self.assertEqual(mov["item_codigo"], "TIN-001")
        self.assertEqual(mov["material"], self.material.id)
        self.assertIsNone(mov["variante"])
