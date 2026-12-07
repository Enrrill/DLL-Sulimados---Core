"""Pruebas de los endpoints de solo lectura del catálogo (RF-17)."""

from rest_framework import status
from rest_framework.test import APITestCase

from backend.apps.catalog.choices import TipoCategoria, TipoProducto
from backend.apps.catalog.models import (
    Categoria,
    Material,
    Producto,
    UnidadMedida,
)
from backend.apps.core.choices import RolUsuario
from backend.apps.core.models import Local, Usuario


class CatalogoLecturaApiTest(APITestCase):
    """Endpoints /api/v1/catalog/* de solo lectura para el módulo."""

    def setUp(self):
        self.local = Local.objects.create(
            codigo="L01", nombre="Local Principal"
        )
        self.vendedor = Usuario.objects.create_user(
            nombre_usuario="vendedor_cat",
            correo="vendedor.cat@dll.test",
            password="x",
            rol=RolUsuario.VENDEDOR,
            local=self.local,
        )
        self.categoria = Categoria.objects.create(
            nombre="Productos Terminados", tipo=TipoCategoria.PRODUCTO
        )
        self.unidad = UnidadMedida.objects.create(
            codigo="pza", nombre="Piezas", permite_decimales=False
        )
        self.material = Material.objects.create(
            codigo="VIN-001",
            nombre="Vinil Textil",
            categoria=self.categoria,
            unidad_medida=self.unidad,
        )
        self.producto = Producto.objects.create(
            codigo="PRO-001",
            nombre="Franela Deportiva",
            tipo=TipoProducto.TERMINADO,
        )

    def test_productos_sin_autenticar(self):
        """Sin token la API responde 401/403."""
        respuesta = self.client.get("/api/v1/catalog/productos/")
        self.assertIn(
            respuesta.status_code,
            (status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN),
        )

    def test_productos_solo_lectura(self):
        """El vendedor lista productos y no puede crear."""
        self.client.force_authenticate(user=self.vendedor)
        respuesta = self.client.get("/api/v1/catalog/productos/")
        self.assertEqual(respuesta.status_code, status.HTTP_200_OK)
        datos = respuesta.json()
        self.assertEqual(datos["count"], 1)
        self.assertEqual(datos["results"][0]["codigo"], "PRO-001")

    def test_producto_post_prohibido(self):
        """POST responde 405: el catálogo es de solo lectura."""
        self.client.force_authenticate(user=self.vendedor)
        respuesta = self.client.post(
            "/api/v1/catalog/productos/",
            {"codigo": "PRO-NEW", "nombre": "Nuevo"},
            format="json",
        )
        self.assertEqual(
            respuesta.status_code, status.HTTP_405_METHOD_NOT_ALLOWED
        )

    def test_materiales_lectura(self):
        """El endpoint de materiales alimenta la vista de materia prima."""
        self.client.force_authenticate(user=self.vendedor)
        respuesta = self.client.get("/api/v1/catalog/materiales/")
        self.assertEqual(respuesta.status_code, status.HTTP_200_OK)
        datos = respuesta.json()
        self.assertEqual(datos["count"], 1)
        self.assertEqual(datos["results"][0]["es_continuo"], False)

    def test_busqueda_en_productos(self):
        """El parámetro search filtra por código o nombre."""
        self.client.force_authenticate(user=self.vendedor)
        ok = self.client.get("/api/v1/catalog/productos/?search=PRO-001")
        vacio = self.client.get(
            "/api/v1/catalog/productos/?search=NO-EXISTE"
        )
        self.assertEqual(ok.json()["count"], 1)
        self.assertEqual(vacio.json()["count"], 0)

    def test_categorias_y_unidades(self):
        """Los catálogos de apoyo también responden en solo lectura."""
        self.client.force_authenticate(user=self.vendedor)
        for ruta in ("categorias", "unidades-medida", "tallas"):
            respuesta = self.client.get(f"/api/v1/catalog/{ruta}/")
            self.assertEqual(
                respuesta.status_code,
                status.HTTP_200_OK,
                msg=f"falla {ruta}",
            )
