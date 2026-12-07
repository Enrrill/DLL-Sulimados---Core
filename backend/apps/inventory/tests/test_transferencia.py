"""Pruebas del ciclo de vida de las guías de transferencia (RF-21).

Dominio de Luis. Cubre solicitud, edición, despacho, recepción, rechazo,
alcance multi-local (RF-16) y los endpoints REST.
"""

from datetime import timedelta
from decimal import Decimal
from unittest import mock

from django.core.exceptions import PermissionDenied
from django.utils import timezone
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
from backend.apps.inventory.choices import (
    EstadoGuiaTransferencia,
    EstadoLineaGuia,
    EstadoLote,
    TipoMovimiento,
)
from backend.apps.inventory.models import (
    GuiaTransferencia,
    Lote,
    MovimientoStock,
    Stock,
)

URL = "/api/v1/inventory/guias-transferencia/"

LOTE_CONSUMIR = "backend.apps.inventory.services.lote.consumir_lote"
LOTE_CREAR = "backend.apps.inventory.services.lote.crear_lote"
LOTE_ENTRADA = "backend.apps.inventory.services.lote.entrada_lote"


class BaseTransferenciaTest(APITestCase):
    """Escenario base: 3 locales, 6 usuarios, stock y un lote."""

    @classmethod
    def setUpTestData(cls):
        """Datos compartidos e inmutables: locales, usuarios y catálogo.

        Se crean una vez por clase para no hashear contraseñas en cada
        test. El estado mutable (stock y lote) vive en ``setUp``.
        """
        cls.local_l1 = Local.objects.create(
            codigo="L01", nombre="Local Principal"
        )
        cls.local_l2 = Local.objects.create(
            codigo="L02", nombre="Local 2"
        )
        cls.local_l3 = Local.objects.create(
            codigo="L03", nombre="Local 3"
        )

        cls.admin = Usuario.objects.create_user(
            nombre_usuario="admin_tra",
            correo="admin.tra@dll.test",
            password="x",
            rol=RolUsuario.ADMINISTRADOR,
            is_superuser=True,
        )
        cls.gerente_global = Usuario.objects.create_user(
            nombre_usuario="gerente_tra",
            correo="gerente.tra@dll.test",
            password="x",
            rol=RolUsuario.GERENTE,
            local=cls.local_l1,
            es_global=True,
        )
        cls.operario_l1 = Usuario.objects.create_user(
            nombre_usuario="operario_l1_tra",
            correo="operario.l1.tra@dll.test",
            password="x",
            rol=RolUsuario.OPERARIO,
            local=cls.local_l1,
        )
        cls.operario_l2 = Usuario.objects.create_user(
            nombre_usuario="operario_l2_tra",
            correo="operario.l2.tra@dll.test",
            password="x",
            rol=RolUsuario.OPERARIO,
            local=cls.local_l2,
        )
        cls.operario_l3 = Usuario.objects.create_user(
            nombre_usuario="operario_l3_tra",
            correo="operario.l3.tra@dll.test",
            password="x",
            rol=RolUsuario.OPERARIO,
            local=cls.local_l3,
        )
        cls.vendedor_l1 = Usuario.objects.create_user(
            nombre_usuario="vendedor_l1_tra",
            correo="vendedor.l1.tra@dll.test",
            password="x",
            rol=RolUsuario.VENDEDOR,
            local=cls.local_l1,
        )

        cls.categoria = Categoria.objects.create(
            nombre="Vinilos", tipo=TipoCategoria.MATERIAL
        )
        cls.unidad = UnidadMedida.objects.create(
            codigo="m", nombre="Metros"
        )
        cls.material = Material.objects.create(
            codigo="VIN-001",
            nombre="Vinil Blanco",
            categoria=cls.categoria,
            unidad_medida=cls.unidad,
        )
        cls.producto = Producto.objects.create(
            codigo="PRO-001", nombre="Taza Blanca 11oz"
        )
        cls.variante = VarianteProducto.objects.create(
            producto=cls.producto, sku="TAZ-11OZ-BLA"
        )

    def setUp(self):
        """Estado mutable por prueba: saldos del origen/destino y lote."""
        self.stock_mat_l1 = Stock.objects.create(
            local=self.local_l1,
            material=self.material,
            cantidad_disponible=Decimal("100.0000"),
        )
        self.stock_var_l1 = Stock.objects.create(
            local=self.local_l1,
            variante=self.variante,
            cantidad_disponible=Decimal("50.0000"),
        )
        self.stock_var_l2 = Stock.objects.create(
            local=self.local_l2,
            variante=self.variante,
            cantidad_disponible=Decimal("3.0000"),
        )

        self.lote = Lote.objects.create(
            material=self.material,
            local=self.local_l1,
            numero_lote="ROLL-A",
            longitud_inicial=Decimal("100.0000"),
            longitud_actual=Decimal("100.0000"),
            costo_unitario=Decimal("12.50"),
        )

    def linea_variante(self, cantidad="20.0000"):
        """Payload de línea sobre una variante de producto."""
        return {
            "variante": self.variante,
            "cantidad": cantidad,
            "unidad_medida": self.unidad,
        }

    def linea_lote(self, cantidad="20.0000"):
        """Payload de línea sobre un lote existente en el origen."""
        return {
            "lote": self.lote,
            "cantidad": cantidad,
            "unidad_medida": self.unidad,
        }

    def crear_guia(self, *, origen=None, destino=None, lineas=None,
                   usuario=None):
        """Crea una guía en BORRADOR con los datos por defecto."""
        return services.crear_guia(
            local_origen=origen or self.local_l1,
            local_destino=destino or self.local_l2,
            lineas=[self.linea_variante()] if lineas is None else lineas,
            usuario=usuario or self.operario_l1,
        )


class CrearGuiaServiceTest(BaseTransferenciaTest):
    """Alta de guías en BORRADOR con correlativo (RF-21/RF-54)."""

    def test_crear_guia_borrador_con_codigo(self):
        """La guía nace en BORRADOR con código TRA y líneas PENDIENTE."""
        guia = self.crear_guia()
        self.assertEqual(guia.estado, EstadoGuiaTransferencia.BORRADOR)
        self.assertTrue(guia.codigo_guia.startswith("TRA-"))
        self.assertEqual(guia.lineas.count(), 1)
        linea = guia.lineas.get()
        self.assertEqual(linea.estado, EstadoLineaGuia.PENDIENTE)
        self.assertEqual(linea.variante, self.variante)
        self.assertIsNone(linea.lote_id)

    def test_codigo_guia_correlativo(self):
        """Dos guías contra el mismo origen reciben correlativos distintos."""
        primera = self.crear_guia()
        segunda = self.crear_guia()
        self.assertNotEqual(primera.codigo_guia, segunda.codigo_guia)

    def test_crear_guia_con_lote(self):
        """Una línea de lote deja la variante en NULL (XOR)."""
        guia = self.crear_guia(lineas=[self.linea_lote()])
        linea = guia.lineas.get()
        self.assertEqual(linea.lote, self.lote)
        self.assertIsNone(linea.variante_id)

    def test_crear_guia_locales_iguales(self):
        """Origen y destino no pueden ser el mismo local."""
        with self.assertRaises(ValueError):
            self.crear_guia(destino=self.local_l1)

    def test_crear_guia_sin_lineas(self):
        """Una guía sin líneas no se puede emitir."""
        with self.assertRaises(ValueError):
            self.crear_guia(lineas=[])

    def test_crear_guia_linea_sin_item(self):
        """Una línea sin lote ni variante viola el XOR."""
        with self.assertRaises(ValueError):
            self.crear_guia(lineas=[{"cantidad": "1", "unidad_medida":
                                     self.unidad}])

    def test_crear_guia_linea_con_dos_items(self):
        """Una línea con lote y variante a la vez viola el XOR."""
        datos = self.linea_variante()
        datos["lote"] = self.lote
        with self.assertRaises(ValueError):
            self.crear_guia(lineas=[datos])

    def test_crear_guia_lote_de_otro_local(self):
        """El lote debe pertenecer al local de origen."""
        with self.assertRaises(ValueError):
            self.crear_guia(
                origen=self.local_l2,
                usuario=self.operario_l2,
                lineas=[self.linea_lote()],
            )

    def test_crear_guia_sin_alcance(self):
        """Quien no opera ninguno de los dos locales es denegado."""
        with self.assertRaises(PermissionDenied):
            self.crear_guia(usuario=self.operario_l3)


class EditarGuiaServiceTest(BaseTransferenciaTest):
    """Edición de líneas sólo en BORRADOR (RF-21)."""

    def test_editar_guia_reemplaza_lineas(self):
        """Actualizar la cantidad conserva la línea; omitirla la desactiva."""
        guia = self.crear_guia()
        original = guia.lineas.get()
        services.editar_guia(
            guia,
            lineas=[{
                "id": original.id,
                "variante": self.variante,
                "cantidad": "35.0000",
                "unidad_medida": self.unidad,
            }],
            usuario=self.operario_l1,
        )
        original.refresh_from_db()
        self.assertEqual(original.cantidad, Decimal("35.0000"))
        self.assertTrue(original.activo)

        services.editar_guia(
            guia,
            lineas=[self.linea_lote()],
            usuario=self.operario_l1,
        )
        self.assertEqual(
            guia.lineas.filter(activo=True).count(), 1
        )
        original.refresh_from_db()
        self.assertFalse(original.activo)

    def test_editar_guia_no_borrador(self):
        """Una guía despachada ya no admite edición de líneas."""
        guia = self.crear_guia()
        services.despachar(guia, usuario=self.operario_l1)
        with self.assertRaises(ValueError):
            services.editar_guia(
                guia,
                lineas=[self.linea_variante()],
                usuario=self.operario_l1,
            )

    def test_editar_guia_sin_lineas(self):
        """Dejar la guía vacía no está permitido."""
        guia = self.crear_guia()
        with self.assertRaises(ValueError):
            services.editar_guia(
                guia, lineas=[], usuario=self.operario_l1
            )

    def test_editar_guia_sin_alcance(self):
        """Quien no opera origen ni destino no puede editar."""
        guia = self.crear_guia()
        with self.assertRaises(PermissionDenied):
            services.editar_guia(
                guia,
                lineas=[self.linea_variante()],
                usuario=self.operario_l3,
            )


class DespacharServiceTest(BaseTransferenciaTest):
    """Salidas en el origen y paso a EN_TRANSITO (Flujo 4 pasos 2-3)."""

    def test_despachar_variante_descuenta_stock(self):
        """La variante sale del stock del origen y queda EN_TRANSITO."""
        guia = self.crear_guia()
        services.despachar(guia, usuario=self.operario_l1)

        guia.refresh_from_db()
        self.assertEqual(guia.estado, EstadoGuiaTransferencia.EN_TRANSITO)
        self.assertEqual(guia.lineas.get().estado, EstadoLineaGuia.DESPACHADA)

        self.stock_var_l1.refresh_from_db()
        self.assertEqual(
            self.stock_var_l1.cantidad_disponible, Decimal("30.0000")
        )
        mov = MovimientoStock.objects.get(referencia=guia.codigo_guia)
        self.assertEqual(mov.tipo, TipoMovimiento.SALIDA)
        self.assertEqual(mov.cantidad, Decimal("20.0000"))

    def test_despachar_lote_no_duplica_salida(self):
        """Opción A: sólo consumir_lote mueve el lote, sin salida extra."""
        guia = self.crear_guia(lineas=[self.linea_lote()])
        with mock.patch(LOTE_CONSUMIR) as consumir:
            services.despachar(guia, usuario=self.operario_l1)

        consumir.assert_called_once()
        self.assertEqual(
            consumir.call_args.args[0], self.lote
        )
        self.assertEqual(
            consumir.call_args.kwargs["cantidad"], Decimal("20.0000")
        )
        self.assertEqual(
            consumir.call_args.kwargs["referencia"], guia.codigo_guia
        )
        self.assertEqual(MovimientoStock.objects.count(), 0)

        self.stock_mat_l1.refresh_from_db()
        self.assertEqual(
            self.stock_mat_l1.cantidad_disponible, Decimal("100.0000")
        )

    def test_despachar_lote_contable_descuenta_stock(self):
        """Un lote no continuo despacha contra el stock del material."""
        guia = self.crear_guia(lineas=[self.linea_lote()])
        services.despachar(guia, usuario=self.operario_l1)
        self.stock_mat_l1.refresh_from_db()
        self.assertEqual(
            self.stock_mat_l1.cantidad_disponible, Decimal("80.0000")
        )
        mov = MovimientoStock.objects.get(
            referencia=guia.codigo_guia, tipo=TipoMovimiento.SALIDA
        )
        self.assertEqual(mov.material, self.material)

    def test_despachar_lote_vencido_marca_y_aborta(self):
        """El lote vencido queda descartable aunque el despacho aborte."""
        ayer = timezone.localdate() - timedelta(days=1)
        lote_vencido = Lote.objects.create(
            material=self.material,
            local=self.local_l1,
            numero_lote="ROLL-VENCIDO",
            longitud_inicial=Decimal("100.0000"),
            longitud_actual=Decimal("100.0000"),
            costo_unitario=Decimal("12.50"),
            fecha_vencimiento=ayer,
        )
        guia = self.crear_guia(
            lineas=[{
                "lote": lote_vencido,
                "cantidad": "20.0000",
                "unidad_medida": self.unidad,
            }]
        )
        with self.assertRaises(ValueError):
            services.despachar(guia, usuario=self.operario_l1)

        lote_vencido.refresh_from_db()
        self.assertEqual(lote_vencido.estado, EstadoLote.VENCIDO)
        guia.refresh_from_db()
        self.assertEqual(guia.estado, EstadoGuiaTransferencia.BORRADOR)
        self.assertEqual(MovimientoStock.objects.count(), 0)

    def test_despachar_lineas_duplicadas_suman_demanda(self):
        """Dos líneas del mismo ítem no pueden exceder el saldo juntas."""
        guia = self.crear_guia(
            lineas=[self.linea_variante("30"), self.linea_variante("30")]
        )
        with self.assertRaises(ValueError):
            services.despachar(guia, usuario=self.operario_l1)
        self.stock_var_l1.refresh_from_db()
        self.assertEqual(
            self.stock_var_l1.cantidad_disponible, Decimal("50.0000")
        )

    def test_despachar_variante_registra_item(self):
        """La salida de una variante guarda su FK en el movimiento."""
        guia = self.crear_guia()
        services.despachar(guia, usuario=self.operario_l1)
        mov = MovimientoStock.objects.get(
            referencia=guia.codigo_guia, tipo=TipoMovimiento.SALIDA
        )
        self.assertEqual(mov.variante, self.variante)

    def test_despachar_saldo_insuficiente(self):
        """No se despacha nada si alguna línea excede el saldo."""
        guia = self.crear_guia(lineas=[self.linea_variante("999")])
        with self.assertRaises(ValueError):
            services.despachar(guia, usuario=self.operario_l1)

        guia.refresh_from_db()
        self.assertEqual(guia.estado, EstadoGuiaTransferencia.BORRADOR)
        self.stock_var_l1.refresh_from_db()
        self.assertEqual(
            self.stock_var_l1.cantidad_disponible, Decimal("50.0000")
        )
        self.assertEqual(MovimientoStock.objects.count(), 0)

    def test_despachar_dos_veces(self):
        """Una guía en tránsito no puede despacharse otra vez."""
        guia = self.crear_guia()
        services.despachar(guia, usuario=self.operario_l1)
        with self.assertRaises(ValueError):
            services.despachar(guia, usuario=self.operario_l1)

    def test_despachar_sin_alcance(self):
        """Sólo el local de origen puede despachar la guía."""
        guia = self.crear_guia()
        with self.assertRaises(PermissionDenied):
            services.despachar(guia, usuario=self.operario_l2)

    def test_despachar_guia_sin_lineas(self):
        """Una guía sin líneas activas no tiene nada que despachar."""
        guia = self.crear_guia()
        guia.lineas.update(activo=False)
        with self.assertRaises(ValueError):
            services.despachar(guia, usuario=self.operario_l1)


class RecibirServiceTest(BaseTransferenciaTest):
    """Entradas en el destino y recepción parcial (Flujo 4 paso 4)."""

    def despachar(self, lineas=None, usuario=None):
        """Crea y despacha una guía de prueba."""
        guia = self.crear_guia(lineas=lineas, usuario=usuario)
        services.despachar(guia, usuario=usuario or self.operario_l1)
        return guia

    def test_recibir_completo_variante(self):
        """Recibir todo suma en destino y deja la línea RECIBIDA."""
        guia = self.despachar()
        services.recibir(guia, usuario=self.operario_l2)

        guia.refresh_from_db()
        self.assertEqual(guia.estado, EstadoGuiaTransferencia.RECIBIDA)
        self.assertEqual(guia.lineas.get().estado, EstadoLineaGuia.RECIBIDA)

        self.stock_var_l2.refresh_from_db()
        self.assertEqual(
            self.stock_var_l2.cantidad_disponible, Decimal("23.0000")
        )
        self.stock_var_l1.refresh_from_db()
        self.assertEqual(
            self.stock_var_l1.cantidad_disponible, Decimal("30.0000")
        )

    def test_recibir_parcial_devuelve_diferencia_al_origen(self):
        """Recibir de menos marca DESVIADA y devuelve el resto al origen."""
        guia = self.despachar()
        services.recibir(
            guia,
            cantidades={guia.lineas.get().id: Decimal("5")},
            usuario=self.operario_l2,
        )

        guia.refresh_from_db()
        self.assertEqual(guia.estado, EstadoGuiaTransferencia.RECIBIDA)
        self.assertEqual(guia.lineas.get().estado, EstadoLineaGuia.DESVIADA)

        self.stock_var_l2.refresh_from_db()
        self.assertEqual(
            self.stock_var_l2.cantidad_disponible, Decimal("8.0000")
        )
        self.stock_var_l1.refresh_from_db()
        self.assertEqual(
            self.stock_var_l1.cantidad_disponible, Decimal("45.0000")
        )

    def test_recibir_persiste_cantidad_recibida(self):
        """La recepción parcial deja la cantidad recibida en la línea."""
        guia = self.despachar()
        linea = guia.lineas.get()
        services.recibir(
            guia,
            cantidades={linea.id: Decimal("5")},
            usuario=self.operario_l2,
        )
        linea.refresh_from_db()
        self.assertEqual(linea.cantidad_recibida, Decimal("5.0000"))
        self.assertEqual(linea.estado, EstadoLineaGuia.DESVIADA)

    def test_recibir_lote_crea_lote_en_destino(self):
        """La recepción materializa un lote nuevo en el destino."""
        guia = self.despachar(lineas=[self.linea_lote()])
        with mock.patch(LOTE_CREAR, return_value=self.lote) as crear:
            services.recibir(guia, usuario=self.operario_l2)

        crear.assert_called_once()
        self.assertEqual(
            crear.call_args.kwargs["local"], self.local_l2
        )
        self.assertEqual(
            crear.call_args.kwargs["numero_lote"],
            f"{guia.codigo_guia}-1",
        )
        self.assertEqual(
            crear.call_args.kwargs["origen"], "TRANSFERENCIA"
        )

    def test_recibir_lote_parcial_devuelve_diferencia(self):
        """La diferencia no recibida vuelve al lote del origen."""
        guia = self.despachar(lineas=[self.linea_lote()])
        with mock.patch(LOTE_CREAR, return_value=self.lote) as crear, \
                mock.patch(LOTE_ENTRADA) as entrada:
            services.recibir(
                guia,
                cantidades={guia.lineas.get().id: Decimal("12")},
                usuario=self.operario_l2,
            )

        crear.assert_called_once()
        entrada.assert_called_once()
        self.assertEqual(
            entrada.call_args.kwargs["cantidad"], Decimal("8.0000")
        )
        self.assertEqual(
            entrada.call_args.kwargs["referencia"], guia.codigo_guia
        )

    def test_recibir_mas_de_lo_enviado(self):
        """No se puede recibir más de lo despachado."""
        guia = self.despachar()
        with self.assertRaises(ValueError):
            services.recibir(
                guia,
                cantidades={guia.lineas.get().id: Decimal("999")},
                usuario=self.operario_l2,
            )

    def test_recibir_cantidad_negativa(self):
        """Una cantidad recibida negativa no está admitida."""
        guia = self.despachar()
        with self.assertRaises(ValueError):
            services.recibir(
                guia,
                cantidades={guia.lineas.get().id: Decimal("-1")},
                usuario=self.operario_l2,
            )

    def test_recibir_estado_invalido(self):
        """Sólo una guía EN_TRANSITO puede recibirse."""
        guia = self.crear_guia()
        with self.assertRaises(ValueError):
            services.recibir(guia, usuario=self.operario_l2)

    def test_recibir_sin_alcance(self):
        """Sólo el local de destino puede confirmar la recepción."""
        guia = self.despachar()
        with self.assertRaises(PermissionDenied):
            services.recibir(guia, usuario=self.operario_l1)


class RechazarServiceTest(BaseTransferenciaTest):
    """Rechazo con reversa de salidas y motivo obligatorio."""

    def despachar(self, lineas=None):
        """Crea y despacha una guía de prueba."""
        guia = self.crear_guia(lineas=lineas)
        services.despachar(guia, usuario=self.operario_l1)
        return guia

    def test_rechazar_borrador_sin_reversa(self):
        """Rechazar un borrador no mueve stock y queda RECHAZADA."""
        guia = self.crear_guia()
        services.rechazar(
            guia, motivo="Cambio de plan", usuario=self.operario_l1
        )

        guia.refresh_from_db()
        self.assertEqual(guia.estado, EstadoGuiaTransferencia.RECHAZADA)
        self.stock_var_l1.refresh_from_db()
        self.assertEqual(
            self.stock_var_l1.cantidad_disponible, Decimal("50.0000")
        )
        self.assertEqual(MovimientoStock.objects.count(), 0)

    def test_rechazar_en_transito_revierte(self):
        """Rechazar en tránsito devuelve la mercancía al origen."""
        guia = self.despachar()
        services.rechazar(
            guia, motivo="Mercancía dañada", usuario=self.operario_l1
        )

        guia.refresh_from_db()
        self.assertEqual(guia.estado, EstadoGuiaTransferencia.RECHAZADA)
        self.assertEqual(
            guia.lineas.get().estado, EstadoLineaGuia.DESVIADA
        )
        self.stock_var_l1.refresh_from_db()
        self.assertEqual(
            self.stock_var_l1.cantidad_disponible, Decimal("50.0000")
        )
        mov = MovimientoStock.objects.filter(
            referencia=guia.codigo_guia,
            tipo=TipoMovimiento.ENTRADA,
        )
        self.assertEqual(mov.count(), 1)

    def test_rechazar_persiste_motivo_y_no_infla_longitud(self):
        """El motivo queda guardado y la reversa conserva la longitud inicial."""
        guia = self.despachar(lineas=[self.linea_lote()])
        services.rechazar(
            guia, motivo="Sin cupo", usuario=self.operario_l1
        )
        guia.refresh_from_db()
        self.assertEqual(guia.motivo_rechazo, "Sin cupo")
        self.lote.refresh_from_db()
        self.assertEqual(self.lote.longitud_inicial, Decimal("100.0000"))
        self.assertEqual(self.lote.longitud_actual, Decimal("100.0000"))

    def test_rechazar_lote_en_transito_revierte_lote(self):
        """El revertir de un lote usa entrada_lote (no salida_de_stock)."""
        guia = self.despachar(lineas=[self.linea_lote()])
        # El despacho real ya registró su salida vía consumir_lote.
        movs_despacho = MovimientoStock.objects.count()
        with mock.patch(LOTE_ENTRADA) as entrada:
            services.rechazar(
                guia, motivo="Sin cupo", usuario=self.operario_l1
            )

        entrada.assert_called_once()
        self.assertEqual(
            entrada.call_args.kwargs["cantidad"], Decimal("20.0000")
        )
        # El revertir no agrega movimientos: entrada_lote está mockeado.
        self.assertEqual(
            MovimientoStock.objects.count(), movs_despacho
        )

    def test_rechazar_sin_motivo(self):
        """El motivo del rechazo es obligatorio."""
        guia = self.crear_guia()
        with self.assertRaises(ValueError):
            services.rechazar(guia, motivo="   ", usuario=self.operario_l1)

    def test_rechazar_recibida(self):
        """Una guía ya recibida no admite rechazo."""
        guia = self.despachar()
        services.recibir(guia, usuario=self.operario_l2)
        with self.assertRaises(ValueError):
            services.rechazar(
                guia, motivo="Posterior", usuario=self.operario_l1
            )

    def test_rechazar_sin_alcance(self):
        """Quien no opera origen ni destino no puede rechazar."""
        guia = self.crear_guia()
        with self.assertRaises(PermissionDenied):
            services.rechazar(
                guia, motivo="Ninguno", usuario=self.operario_l3
            )


class ListarGuiasServiceTest(BaseTransferenciaTest):
    """Alcance y filtros de la consulta de guías (RF-16/21)."""

    def setUp(self):
        super().setUp()
        self.guia_l1_l2 = self.crear_guia()
        self.guia_l2_l3 = self.crear_guia(
            origen=self.local_l2,
            destino=self.local_l3,
            usuario=self.operario_l2,
        )

    def test_scope_operario_origen(self):
        """El operario de L01 ve sólo las guías que tocan L01."""
        guias = services.listar_guias(self.operario_l1)
        self.assertEqual(guias.count(), 1)
        self.assertEqual(guias.get().id, self.guia_l1_l2.id)

    def test_scope_operario_destino(self):
        """El operario de L02 ve la guía que lo tiene de destino."""
        guias = services.listar_guias(self.operario_l2)
        self.assertEqual(guias.count(), 2)

    def test_scope_global_ve_todo(self):
        """Un usuario es_global ve todas las guías."""
        self.assertEqual(
            services.listar_guias(self.gerente_global).count(), 2
        )

    def test_filtro_estado(self):
        """El filtro estado acota la consulta al estado pedido."""
        guias = services.listar_guias(
            self.gerente_global,
            estado=EstadoGuiaTransferencia.BORRADOR,
        )
        self.assertEqual(guias.count(), 2)

    def test_estado_invalido(self):
        """Un estado no admitido lanza ValueError."""
        with self.assertRaises(ValueError):
            services.listar_guias(self.gerente_global, estado="OTRO")

    def test_local_ajeno_denegado(self):
        """Pedir un local fuera del alcance lanza PermissionDenied."""
        with self.assertRaises(PermissionDenied):
            services.listar_guias(
                self.operario_l1, local=self.local_l3
            )

    def test_filtro_por_local_alcance(self):
        """Filtrar por el propio local devuelve sólo ese cruce."""
        guias = services.listar_guias(
            self.operario_l2, local=self.local_l2
        )
        self.assertEqual(guias.count(), 2)


class TransferenciaApiTest(BaseTransferenciaTest):
    """Endpoints /api/v1/inventory/guias-transferencia/ (RF-21)."""

    def test_sin_autenticar(self):
        """Sin token la API responde 401/403."""
        respuesta = self.client.get(URL)
        self.assertIn(
            respuesta.status_code,
            (status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN),
        )

    def test_lista_scope_api(self):
        """El operario de L01 sólo recibe sus guías."""
        self.crear_guia()
        self.crear_guia(
            origen=self.local_l2,
            destino=self.local_l3,
            usuario=self.operario_l2,
        )
        self.client.force_authenticate(user=self.operario_l1)
        respuesta = self.client.get(URL)
        self.assertEqual(respuesta.status_code, status.HTTP_200_OK)
        datos = respuesta.json()
        self.assertEqual(datos["count"], 1)

    def test_filtro_estado_invalido_api(self):
        """Un estado no admitido responde 400."""
        self.client.force_authenticate(user=self.gerente_global)
        respuesta = self.client.get(f"{URL}?estado=XYZ")
        self.assertEqual(respuesta.status_code, status.HTTP_400_BAD_REQUEST)

    def test_detalle_con_lineas_anidadas(self):
        """El detalle devuelve las líneas con su ítem resuelto."""
        guia = self.crear_guia()
        self.client.force_authenticate(user=self.operario_l1)
        respuesta = self.client.get(f"{URL}{guia.id}/")
        self.assertEqual(respuesta.status_code, status.HTTP_200_OK)
        datos = respuesta.json()
        self.assertEqual(datos["codigo_guia"], guia.codigo_guia)
        self.assertEqual(len(datos["lineas"]), 1)
        self.assertEqual(datos["lineas"][0]["tipo_item"], "producto")
        self.assertEqual(datos["lineas"][0]["item_codigo"], "TAZ-11OZ-BLA")

    def test_crear_ok_api(self):
        """POST crea la guía en BORRADOR con código de seguimiento."""
        self.client.force_authenticate(user=self.operario_l1)
        respuesta = self.client.post(
            URL,
            {
                "local_origen": self.local_l1.id,
                "local_destino": self.local_l2.id,
                "lineas": [
                    {
                        "variante": self.variante.id,
                        "cantidad": "20.0000",
                        "unidad_medida": self.unidad.id,
                    }
                ],
            },
            format="json",
        )
        self.assertEqual(respuesta.status_code, status.HTTP_201_CREATED)
        datos = respuesta.json()
        self.assertEqual(datos["estado"], EstadoGuiaTransferencia.BORRADOR)
        self.assertTrue(datos["codigo_guia"].startswith("TRA-"))
        self.assertEqual(len(datos["lineas"]), 1)

    def test_crear_locales_iguales_api(self):
        """POST con el mismo origen y destino responde 400."""
        self.client.force_authenticate(user=self.operario_l1)
        respuesta = self.client.post(
            URL,
            {
                "local_origen": self.local_l1.id,
                "local_destino": self.local_l1.id,
                "lineas": [
                    {
                        "variante": self.variante.id,
                        "cantidad": "1.0000",
                        "unidad_medida": self.unidad.id,
                    }
                ],
            },
            format="json",
        )
        self.assertEqual(respuesta.status_code, status.HTTP_400_BAD_REQUEST)

    def test_crear_sin_alcance_api(self):
        """POST desde un local ajeno responde 403."""
        self.client.force_authenticate(user=self.operario_l3)
        respuesta = self.client.post(
            URL,
            {
                "local_origen": self.local_l1.id,
                "local_destino": self.local_l2.id,
                "lineas": [
                    {
                        "variante": self.variante.id,
                        "cantidad": "1.0000",
                        "unidad_medida": self.unidad.id,
                    }
                ],
            },
            format="json",
        )
        self.assertEqual(
            respuesta.status_code, status.HTTP_403_FORBIDDEN
        )

    def test_crear_vendedor_api(self):
        """El rol vendedor tiene VER pero no CREAR."""
        self.client.force_authenticate(user=self.vendedor_l1)
        respuesta = self.client.post(
            URL,
            {
                "local_origen": self.local_l1.id,
                "local_destino": self.local_l2.id,
                "lineas": [
                    {
                        "variante": self.variante.id,
                        "cantidad": "1.0000",
                        "unidad_medida": self.unidad.id,
                    }
                ],
            },
            format="json",
        )
        self.assertEqual(
            respuesta.status_code, status.HTTP_403_FORBIDDEN
        )

    def test_editar_ok_api(self):
        """PATCH reemplaza las líneas de una guía en BORRADOR."""
        guia = self.crear_guia()
        self.client.force_authenticate(user=self.operario_l1)
        respuesta = self.client.patch(
            f"{URL}{guia.id}/",
            {
                "lineas": [
                    {
                        "variante": self.variante.id,
                        "cantidad": "35.0000",
                        "unidad_medida": self.unidad.id,
                    }
                ]
            },
            format="json",
        )
        self.assertEqual(respuesta.status_code, status.HTTP_200_OK)
        guia.refresh_from_db()
        # La línea vieja queda inactiva (soft delete) y la nueva activa.
        self.assertEqual(
            guia.lineas.filter(activo=True).get().cantidad,
            Decimal("35.0000"),
        )

    def test_editar_no_borrador_api(self):
        """PATCH sobre una guía despachada responde 400."""
        guia = self.crear_guia()
        services.despachar(guia, usuario=self.operario_l1)
        self.client.force_authenticate(user=self.operario_l1)
        respuesta = self.client.patch(
            f"{URL}{guia.id}/",
            {
                "lineas": [
                    {
                        "variante": self.variante.id,
                        "cantidad": "5.0000",
                        "unidad_medida": self.unidad.id,
                    }
                ]
            },
            format="json",
        )
        self.assertEqual(respuesta.status_code, status.HTTP_400_BAD_REQUEST)

    def test_delete_no_admitido_api(self):
        """No existe borrado de guías: DELETE no encuentra la ruta."""
        guia = self.crear_guia()
        self.client.force_authenticate(user=self.admin)
        respuesta = self.client.delete(f"{URL}{guia.id}/")
        self.assertIn(
            respuesta.status_code,
            (
                status.HTTP_404_NOT_FOUND,
                status.HTTP_405_METHOD_NOT_ALLOWED,
            ),
        )
        self.assertTrue(GuiaTransferencia.objects.filter(pk=guia.id).exists())

    def test_despachar_api(self):
        """POST despachar mueve la guía a EN_TRANSITO."""
        guia = self.crear_guia()
        self.client.force_authenticate(user=self.operario_l1)
        respuesta = self.client.post(f"{URL}{guia.id}/despachar/")
        self.assertEqual(respuesta.status_code, status.HTTP_200_OK)
        self.assertEqual(
            respuesta.json()["estado"], EstadoGuiaTransferencia.EN_TRANSITO
        )

        repetida = self.client.post(f"{URL}{guia.id}/despachar/")
        self.assertEqual(repetida.status_code, status.HTTP_400_BAD_REQUEST)

    def test_despachar_sin_alcance_api(self):
        """Despachar desde el destino responde 403."""
        guia = self.crear_guia()
        self.client.force_authenticate(user=self.operario_l2)
        respuesta = self.client.post(f"{URL}{guia.id}/despachar/")
        self.assertEqual(
            respuesta.status_code, status.HTTP_403_FORBIDDEN
        )

    def test_recibir_api(self):
        """POST recibir completa la guía en el destino."""
        guia = self.crear_guia()
        self.client.force_authenticate(user=self.operario_l1)
        self.client.post(f"{URL}{guia.id}/despachar/")

        self.client.force_authenticate(user=self.operario_l2)
        respuesta = self.client.post(
            f"{URL}{guia.id}/recibir/", {}, format="json"
        )
        self.assertEqual(respuesta.status_code, status.HTTP_200_OK)
        self.assertEqual(
            respuesta.json()["estado"], EstadoGuiaTransferencia.RECIBIDA
        )
        self.stock_var_l2.refresh_from_db()
        self.assertEqual(
            self.stock_var_l2.cantidad_disponible, Decimal("23.0000")
        )

    def test_recibir_sin_alcance_api(self):
        """Recibir desde el origen responde 403."""
        guia = self.crear_guia()
        self.client.force_authenticate(user=self.operario_l1)
        self.client.post(f"{URL}{guia.id}/despachar/")
        respuesta = self.client.post(
            f"{URL}{guia.id}/recibir/", {}, format="json"
        )
        self.assertEqual(
            respuesta.status_code, status.HTTP_403_FORBIDDEN
        )

    def test_rechazar_sin_motivo_api(self):
        """POST rechazar sin motivo responde 400."""
        guia = self.crear_guia()
        self.client.force_authenticate(user=self.operario_l1)
        respuesta = self.client.post(
            f"{URL}{guia.id}/rechazar/", {}, format="json"
        )
        self.assertEqual(respuesta.status_code, status.HTTP_400_BAD_REQUEST)

    def test_rechazar_ok_api(self):
        """POST rechazar con motivo deja la guía RECHAZADA."""
        guia = self.crear_guia()
        self.client.force_authenticate(user=self.operario_l1)
        respuesta = self.client.post(
            f"{URL}{guia.id}/rechazar/",
            {"motivo": "Sin cupo en destino"},
            format="json",
        )
        self.assertEqual(respuesta.status_code, status.HTTP_200_OK)
        self.assertEqual(
            respuesta.json()["estado"], EstadoGuiaTransferencia.RECHAZADA
        )

    def test_rechazar_vendedor_api(self):
        """El rol vendedor no tiene el permiso de rechazar."""
        guia = self.crear_guia()
        self.client.force_authenticate(user=self.vendedor_l1)
        respuesta = self.client.post(
            f"{URL}{guia.id}/rechazar/",
            {"motivo": "Cualquiera"},
            format="json",
        )
        self.assertEqual(
            respuesta.status_code, status.HTTP_403_FORBIDDEN
        )
