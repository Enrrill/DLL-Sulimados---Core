"""Pruebas del CRUD del catálogo (RF-10).

Cubre lectura para todos los roles, escritura solo para admin/gerente,
borrado lógico y reactivación con la misma clave única.
"""

from decimal import Decimal

from rest_framework import status
from rest_framework.test import APITestCase

from backend.apps.catalog.choices import TipoCategoria, TipoProducto
from backend.apps.catalog.models import (
    Categoria,
    Material,
    Producto,
    Subcategoria,
    Talla,
    UnidadMedida,
    VarianteProducto,
)
from backend.apps.core.choices import RolUsuario
from backend.apps.core.models import Usuario


class CatalogoApiBaseTest(APITestCase):
    """Usuarios compartidos y catálogo mínimo por prueba."""

    @classmethod
    def setUpTestData(cls):
        cls.admin = Usuario.objects.create_user(
            nombre_usuario="admin_catalogo",
            correo="admin.catalogo@dll.test",
            password="x",
            rol=RolUsuario.ADMINISTRADOR,
            is_superuser=True,
        )
        cls.gerente = Usuario.objects.create_user(
            nombre_usuario="gerente_catalogo",
            correo="gerente.catalogo@dll.test",
            password="x",
            rol=RolUsuario.GERENTE,
        )
        cls.vendedor = Usuario.objects.create_user(
            nombre_usuario="vendedor_catalogo",
            correo="vendedor.catalogo@dll.test",
            password="x",
            rol=RolUsuario.VENDEDOR,
        )
        cls.operario = Usuario.objects.create_user(
            nombre_usuario="operario_catalogo",
            correo="operario.catalogo@dll.test",
            password="x",
            rol=RolUsuario.OPERARIO,
        )

    def setUp(self):
        self.categoria = Categoria.objects.create(
            nombre="Productos Terminados", tipo=TipoCategoria.PRODUCTO
        )
        self.subcategoria = Subcategoria.objects.create(
            categoria=self.categoria, nombre="Franelas"
        )
        self.categoria_material = Categoria.objects.create(
            nombre="Vinilos", tipo=TipoCategoria.MATERIAL
        )
        self.unidad = UnidadMedida.objects.create(
            codigo="pza", nombre="Piezas", permite_decimales=False
        )
        self.talla = Talla.objects.create(
            codigo="M", nombre="Mediana", orden=3
        )

    def _producto(self, codigo="PRO-001"):
        return Producto.objects.create(
            codigo=codigo,
            nombre="Franela Deportiva",
            subcategoria=self.subcategoria,
            tipo=TipoProducto.TERMINADO,
        )


class CatalogoLecturaApiTest(CatalogoApiBaseTest):
    """Lectura disponible para todos los roles (RF-17)."""

    def test_listado_sin_autenticar(self):
        respuesta = self.client.get("/api/v1/catalog/productos/")
        self.assertIn(
            respuesta.status_code,
            (status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN),
        )

    def test_vendedor_lista_productos(self):
        self._producto()
        self.client.force_authenticate(user=self.vendedor)
        respuesta = self.client.get("/api/v1/catalog/productos/")
        self.assertEqual(respuesta.status_code, status.HTTP_200_OK)
        self.assertEqual(respuesta.json()["count"], 1)

    def test_operario_lista_materiales(self):
        Material.objects.create(
            codigo="VIN-001",
            nombre="Vinil Textil",
            categoria=self.categoria_material,
            unidad_medida=self.unidad,
        )
        self.client.force_authenticate(user=self.operario)
        respuesta = self.client.get("/api/v1/catalog/materiales/")
        self.assertEqual(respuesta.status_code, status.HTTP_200_OK)
        self.assertEqual(respuesta.json()["results"][0]["codigo"], "VIN-001")

    def test_busqueda_en_productos(self):
        self._producto()
        self.client.force_authenticate(user=self.vendedor)
        encontrado = self.client.get(
            "/api/v1/catalog/productos/?search=PRO-001"
        )
        vacio = self.client.get("/api/v1/catalog/productos/?search=NO-EXISTE")
        self.assertEqual(encontrado.json()["count"], 1)
        self.assertEqual(vacio.json()["count"], 0)

    def test_catalogos_de_apoyo(self):
        self.client.force_authenticate(user=self.vendedor)
        for ruta in (
            "categorias",
            "subcategorias",
            "unidades-medida",
            "tallas",
            "servicios",
            "variantes",
        ):
            respuesta = self.client.get(f"/api/v1/catalog/{ruta}/")
            self.assertEqual(
                respuesta.status_code,
                status.HTTP_200_OK,
                msg=f"falla {ruta}",
            )


class CatalogoPermisosApiTest(CatalogoApiBaseTest):
    """Escritura restringida a admin y gerente."""

    def test_vendedor_no_puede_crear_producto(self):
        self.client.force_authenticate(user=self.vendedor)
        respuesta = self.client.post(
            "/api/v1/catalog/productos/",
            {"codigo": "PRO-NEW", "nombre": "Nuevo"},
            format="json",
        )
        self.assertEqual(respuesta.status_code, status.HTTP_403_FORBIDDEN)

    def test_operario_no_puede_crear_material(self):
        self.client.force_authenticate(user=self.operario)
        respuesta = self.client.post(
            "/api/v1/catalog/materiales/",
            {
                "codigo": "MAT-NEW",
                "nombre": "Nuevo",
                "categoria": self.categoria_material.id,
                "unidad_medida": self.unidad.id,
            },
            format="json",
        )
        self.assertEqual(respuesta.status_code, status.HTTP_403_FORBIDDEN)

    def test_gerente_puede_crear_categoria(self):
        self.client.force_authenticate(user=self.gerente)
        respuesta = self.client.post(
            "/api/v1/catalog/categorias/",
            {"nombre": "Servicios", "tipo": TipoCategoria.SERVICIO},
            format="json",
        )
        self.assertEqual(respuesta.status_code, status.HTTP_201_CREATED)


class CatalogoProductoCrudApiTest(CatalogoApiBaseTest):
    """CRUD de productos y exposición de la categoría raíz."""

    def test_crear_producto_con_subcategoria(self):
        self.client.force_authenticate(user=self.admin)
        respuesta = self.client.post(
            "/api/v1/catalog/productos/",
            {
                "codigo": "PRO-100",
                "nombre": "Franela Nueva",
                "descripcion": "Algodón",
                "subcategoria": self.subcategoria.id,
                "tipo": TipoProducto.TERMINADO,
            },
            format="json",
        )

        self.assertEqual(respuesta.status_code, status.HTTP_201_CREATED)
        datos = respuesta.json()
        self.assertEqual(datos["subcategoria_nombre"], "Franelas")
        self.assertEqual(datos["categoria_nombre"], "Productos Terminados")
        self.assertEqual(datos["categoria"], self.categoria.id)

    def test_actualizar_producto(self):
        producto = self._producto()
        self.client.force_authenticate(user=self.admin)
        respuesta = self.client.patch(
            f"/api/v1/catalog/productos/{producto.id}/",
            {"nombre": "Franela Actualizada"},
            format="json",
        )
        self.assertEqual(respuesta.status_code, status.HTTP_200_OK)
        producto.refresh_from_db()
        self.assertEqual(producto.nombre, "Franela Actualizada")

    def test_eliminar_producto_es_logico(self):
        producto = self._producto()
        self.client.force_authenticate(user=self.admin)
        respuesta = self.client.delete(
            f"/api/v1/catalog/productos/{producto.id}/"
        )
        self.assertEqual(respuesta.status_code, status.HTTP_204_NO_CONTENT)
        producto.refresh_from_db()
        self.assertFalse(producto.activo)
        listado = self.client.get("/api/v1/catalog/productos/")
        self.assertEqual(listado.json()["count"], 0)

    def test_codigo_duplicado_devuelve_400(self):
        self._producto()
        self.client.force_authenticate(user=self.admin)
        respuesta = self.client.post(
            "/api/v1/catalog/productos/",
            {"codigo": "PRO-001", "nombre": "Duplicado"},
            format="json",
        )
        self.assertEqual(respuesta.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("codigo", respuesta.json())

    def test_reactivar_producto_dado_de_baja(self):
        producto = self._producto()
        self.client.force_authenticate(user=self.admin)
        self.client.delete(f"/api/v1/catalog/productos/{producto.id}/")

        respuesta = self.client.post(
            "/api/v1/catalog/productos/",
            {"codigo": "PRO-001", "nombre": "Franela Reactivada"},
            format="json",
        )

        self.assertEqual(respuesta.status_code, status.HTTP_201_CREATED)
        self.assertEqual(respuesta.json()["id"], producto.id)
        producto.refresh_from_db()
        self.assertTrue(producto.activo)
        self.assertEqual(producto.nombre, "Franela Reactivada")


class CatalogoMaterialCrudApiTest(CatalogoApiBaseTest):
    """CRUD de materiales con relaciones obligatorias."""

    def test_crear_material(self):
        self.client.force_authenticate(user=self.gerente)
        respuesta = self.client.post(
            "/api/v1/catalog/materiales/",
            {
                "codigo": "VIN-010",
                "nombre": "Vinil Textil Azul",
                "categoria": self.categoria_material.id,
                "unidad_medida": self.unidad.id,
                "es_continuo": True,
                "stock_minimo_global": "12.5000",
            },
            format="json",
        )

        self.assertEqual(respuesta.status_code, status.HTTP_201_CREATED)
        datos = respuesta.json()
        self.assertEqual(datos["categoria_nombre"], "Vinilos")
        self.assertEqual(datos["unidad_codigo"], "pza")
        self.assertTrue(datos["es_continuo"])

    def test_rechaza_stock_minimo_negativo(self):
        self.client.force_authenticate(user=self.admin)
        respuesta = self.client.post(
            "/api/v1/catalog/materiales/",
            {
                "codigo": "VIN-011",
                "nombre": "Vinil Negativo",
                "categoria": self.categoria_material.id,
                "unidad_medida": self.unidad.id,
                "stock_minimo_global": "-1",
            },
            format="json",
        )
        self.assertEqual(respuesta.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("stock_minimo_global", respuesta.json())

    def test_actualizar_material(self):
        material = Material.objects.create(
            codigo="VIN-001",
            nombre="Vinil Textil",
            categoria=self.categoria_material,
            unidad_medida=self.unidad,
            stock_minimo_global=Decimal("1.0000"),
        )
        self.client.force_authenticate(user=self.admin)
        respuesta = self.client.patch(
            f"/api/v1/catalog/materiales/{material.id}/",
            {"stock_minimo_global": "5.0000"},
            format="json",
        )
        self.assertEqual(respuesta.status_code, status.HTTP_200_OK)
        material.refresh_from_db()
        self.assertEqual(material.stock_minimo_global, Decimal("5.0000"))


class CatalogoVarianteCrudApiTest(CatalogoApiBaseTest):
    """CRUD de variantes y sus dos restricciones únicas."""

    def test_crear_variante(self):
        producto = self._producto()
        self.client.force_authenticate(user=self.admin)
        respuesta = self.client.post(
            "/api/v1/catalog/variantes/",
            {
                "producto": producto.id,
                "talla": self.talla.id,
                "color": "Azul",
                "sku": "PRO-001-M-AZUL",
            },
            format="json",
        )
        self.assertEqual(respuesta.status_code, status.HTTP_201_CREATED)
        self.assertEqual(respuesta.json()["talla_codigo"], "M")

    def test_sku_duplicado_devuelve_400(self):
        producto = self._producto()
        VarianteProducto.objects.create(
            producto=producto, sku="SKU-DUP"
        )
        self.client.force_authenticate(user=self.admin)
        respuesta = self.client.post(
            "/api/v1/catalog/variantes/",
            {"producto": producto.id, "sku": "SKU-DUP"},
            format="json",
        )
        self.assertEqual(respuesta.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("sku", respuesta.json())

    def test_talla_duplicada_en_producto_devuelve_400(self):
        producto = self._producto()
        VarianteProducto.objects.create(
            producto=producto, talla=self.talla, sku="SKU-1"
        )
        self.client.force_authenticate(user=self.admin)
        respuesta = self.client.post(
            "/api/v1/catalog/variantes/",
            {
                "producto": producto.id,
                "talla": self.talla.id,
                "sku": "SKU-2",
            },
            format="json",
        )
        self.assertEqual(respuesta.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("talla", respuesta.json())

    def test_varias_variantes_sin_talla(self):
        producto = self._producto()
        self.client.force_authenticate(user=self.admin)
        for sku in ("SKU-UNI-1", "SKU-UNI-2"):
            respuesta = self.client.post(
                "/api/v1/catalog/variantes/",
                {"producto": producto.id, "sku": sku},
                format="json",
            )
            self.assertEqual(respuesta.status_code, status.HTTP_201_CREATED)


class CatalogoAtributosCrudApiTest(CatalogoApiBaseTest):
    """CRUD de categorías, subcategorías, UM, tallas y servicios."""

    def test_crud_categoria(self):
        self.client.force_authenticate(user=self.admin)
        creada = self.client.post(
            "/api/v1/catalog/categorias/",
            {"nombre": "Insumos", "tipo": TipoCategoria.MATERIAL},
            format="json",
        )
        self.assertEqual(creada.status_code, status.HTTP_201_CREATED)
        identificador = creada.json()["id"]

        editada = self.client.patch(
            f"/api/v1/catalog/categorias/{identificador}/",
            {"nombre": "Insumos varios"},
            format="json",
        )
        self.assertEqual(editada.status_code, status.HTTP_200_OK)

        eliminada = self.client.delete(
            f"/api/v1/catalog/categorias/{identificador}/"
        )
        self.assertEqual(
            eliminada.status_code, status.HTTP_204_NO_CONTENT
        )

    def test_categoria_duplicada_devuelve_400(self):
        self.client.force_authenticate(user=self.admin)
        respuesta = self.client.post(
            "/api/v1/catalog/categorias/",
            {"nombre": "Productos Terminados", "tipo": TipoCategoria.PRODUCTO},
            format="json",
        )
        self.assertEqual(respuesta.status_code, status.HTTP_400_BAD_REQUEST)

    def test_crud_subcategoria(self):
        self.client.force_authenticate(user=self.admin)
        respuesta = self.client.post(
            "/api/v1/catalog/subcategorias/",
            {"categoria": self.categoria.id, "nombre": "Camisas"},
            format="json",
        )
        self.assertEqual(respuesta.status_code, status.HTTP_201_CREATED)
        self.assertEqual(respuesta.json()["categoria_nombre"], "Productos Terminados")

    def test_crud_unidad_y_talla(self):
        self.client.force_authenticate(user=self.admin)

        unidad = self.client.post(
            "/api/v1/catalog/unidades-medida/",
            {"codigo": "kg", "nombre": "Kilogramos"},
            format="json",
        )
        self.assertEqual(unidad.status_code, status.HTTP_201_CREATED)

        talla = self.client.post(
            "/api/v1/catalog/tallas/",
            {"codigo": "XL", "nombre": "Extra grande", "orden": 5},
            format="json",
        )
        self.assertEqual(talla.status_code, status.HTTP_201_CREATED)

        duplicada = self.client.post(
            "/api/v1/catalog/tallas/",
            {"codigo": "XL", "nombre": "Repetida", "orden": 6},
            format="json",
        )
        self.assertEqual(duplicada.status_code, status.HTTP_400_BAD_REQUEST)

    def test_crud_servicio(self):
        self.client.force_authenticate(user=self.admin)
        creado = self.client.post(
            "/api/v1/catalog/servicios/",
            {
                "nombre": "Sublimación por metro",
                "descripcion": "Servicio por metro lineal",
                "unidad_medida": self.unidad.id,
            },
            format="json",
        )
        self.assertEqual(creado.status_code, status.HTTP_201_CREATED)

        eliminado = self.client.delete(
            f"/api/v1/catalog/servicios/{creado.json()['id']}/"
        )
        self.assertEqual(
            eliminado.status_code, status.HTTP_204_NO_CONTENT
        )
