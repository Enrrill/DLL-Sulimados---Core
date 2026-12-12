"""Servicios de reportes: dashboard (RF-56) y métricas generales.

El módulo no tiene tablas propias: todo se calcula a partir de los datos de
ventas, inventario, compras, producción y núcleo.
"""

from datetime import datetime, timezone

from django.db import connection
from django.db.models import Count, Q, Sum
from django.utils import timezone as django_timezone

from backend.apps.inventory.models import NivelMinimo, Stock
from backend.apps.inventory.permissions import locales_operables
from backend.apps.sales.choices import EstadoPedido
from backend.apps.sales.models import PedidoVenta


class DashboardService:
    """Calcula el dashboard limitado a los locales que opera el usuario."""

    def __init__(self, usuario):
        """Recibe el usuario autenticado que consulta el dashboard."""
        self.locales = locales_operables(usuario)

    def _pedidos(self):
        """Retorna los pedidos activos de los locales del usuario."""
        return PedidoVenta.objects.filter(
            activo=True, local__in=self.locales
        )

    def ventas_hoy(self):
        """Retorna cantidad y totales por moneda confirmados hoy."""
        pedidos = self._pedidos().filter(
            confirmado_en__date=django_timezone.localdate()
        ).exclude(estado=EstadoPedido.ANULADO)
        totales = (
            pedidos.values("moneda")
            .annotate(suma=Sum("total"), cantidad=Count("id"))
            .order_by("moneda")
        )
        return {
            "pedidos": sum(fila["cantidad"] for fila in totales),
            "totales": [
                {"moneda": f["moneda"], "total": f"{f['suma']:.2f}"}
                for f in totales
            ],
        }

    def pedidos_en_produccion(self):
        """Retorna los pedidos en producción ordenados por compromiso."""
        pedidos = list(
            self._pedidos()
            .filter(estado=EstadoPedido.EN_PRODUCCION)
            .select_related("cliente")
            .order_by("fecha_compromiso", "id")
        )
        hoy = django_timezone.localdate()
        return {
            "cantidad": len(pedidos),
            "atrasados": sum(
                1
                for p in pedidos
                if p.fecha_compromiso and p.fecha_compromiso < hoy
            ),
            "pedidos": [
                {
                    "id": p.id,
                    "codigo": p.codigo,
                    "cliente": p.cliente.nombre,
                    "fecha_compromiso": p.fecha_compromiso,
                    "total": f"{p.total:.2f}",
                    "moneda": p.moneda,
                }
                for p in pedidos
            ],
        }

    def _disponible(self, nivel):
        """Retorna el saldo disponible del ítem vigilado por un nivel."""
        filtro = (
            Q(material=nivel.material)
            if nivel.material_id
            else Q(variante__producto=nivel.producto, variante__activo=True)
        )
        saldo = Stock.objects.filter(
            filtro, local=nivel.local, activo=True
        ).aggregate(total=Sum("cantidad_disponible"))["total"]
        return saldo or 0

    def stock_critico(self):
        """Retorna los ítems con saldo menor o igual a su nivel mínimo."""
        niveles = (
            NivelMinimo.objects.filter(activo=True, local__in=self.locales)
            .filter(Q(material__activo=True) | Q(producto__activo=True))
            .select_related("local", "material", "producto")
            .order_by("local__codigo", "id")
        )
        items = []
        for nivel in niveles:
            disponible = self._disponible(nivel)
            if disponible > nivel.cantidad_minima_alerta:
                continue
            item = nivel.material if nivel.material_id else nivel.producto
            items.append(
                {
                    "id": nivel.id,
                    "tipo": "MATERIAL" if nivel.material_id else "PRODUCTO",
                    "nombre": item.nombre,
                    "local": nivel.local.nombre,
                    "cantidad_disponible": str(disponible),
                    "cantidad_minima_alerta": str(
                        nivel.cantidad_minima_alerta
                    ),
                }
            )
        return {
            "cantidad": len(items),
            "sin_existencia": sum(
                1 for i in items if float(i["cantidad_disponible"]) == 0
            ),
            "items": items,
        }

    def resumen(self):
        """Retorna la respuesta completa que consume el frontend."""
        return {
            "ventas_hoy": self.ventas_hoy(),
            "pedidos_en_produccion": self.pedidos_en_produccion(),
            "stock_critico": self.stock_critico(),
        }


class CalculadorDeMetricas:
    """Métricas generales del negocio mediante consultas SQL."""

    def __init__(self, conn=connection):
        """Recibe una conexión que provea cursores (por defecto, Django)."""
        self.conn = conn

    def _rango_mes(self, anio, mes):
        """Retorna el inicio del mes y el inicio del mes siguiente."""
        inicio = datetime(anio, mes, 1, tzinfo=timezone.utc)
        siguiente = (anio + 1, 1) if mes == 12 else (anio, mes + 1)
        return inicio, datetime(*siguiente, 1, tzinfo=timezone.utc)

    def _limpiar_serie(self, filas, etiqueta_vacia="Sin especificar"):
        """Agrupa filas (etiqueta, valor) y las ordena de mayor a menor."""
        acumulado = {}
        for etiqueta_raw, valor_raw in filas:
            etiqueta = str(etiqueta_raw or "").strip() or etiqueta_vacia
            valor = 0.0 if valor_raw is None else float(valor_raw)
            acumulado[etiqueta] = acumulado.get(etiqueta, 0.0) + valor
        return sorted(
            [
                {"etiqueta": k, "valor": round(v, 2)}
                for k, v in acumulado.items()
            ],
            key=lambda item: item["valor"],
            reverse=True,
        )

    def usuarios_nuevos_mes(self, anio, mes):
        """Retorna cuántos usuarios activos se crearon en el mes."""
        with self.conn.cursor() as cur:
            cur.execute(
                """
                SELECT COUNT(DISTINCT LOWER(TRIM(u.correo)))
                FROM nucleo.usuario u
                WHERE u.activo = true
                  AND u.correo IS NOT NULL
                  AND TRIM(u.correo) <> ''
                  AND u.creado_en >= %s
                  AND u.creado_en < %s
                """,
                self._rango_mes(anio, mes),
            )
            fila = cur.fetchone()
        return int(fila[0] or 0)

    def cantidad_por_producto_grafica(self):
        """Retorna las unidades en órdenes no anuladas por producto."""
        with self.conn.cursor() as cur:
            cur.execute(
                """
                SELECT p.nombre, COALESCE(SUM(op.cantidad), 0)
                FROM produccion.orden_produccion op
                JOIN catalogo.variante_producto vp ON vp.id = op.variante_id
                JOIN catalogo.producto p ON p.id = vp.producto_id
                WHERE op.activo = true
                  AND op.estado <> 'ANULADA'
                GROUP BY p.nombre
                """
            )
            filas = cur.fetchall()
        return self._limpiar_serie(filas, "Producto sin nombre")

    def facturas_por_moneda_grafica(self, anio, mes):
        """Retorna el monto de facturas de compra del mes por moneda."""
        inicio, fin = self._rango_mes(anio, mes)
        with self.conn.cursor() as cur:
            cur.execute(
                """
                SELECT fc.moneda, COALESCE(SUM(fc.total), 0)
                FROM compras.factura_compra fc
                WHERE fc.activo = true
                  AND fc.fecha_emision >= %s
                  AND fc.fecha_emision < %s
                GROUP BY fc.moneda
                """,
                (inicio.date(), fin.date()),
            )
            filas = cur.fetchall()
        return self._limpiar_serie(filas, "Sin moneda")

    def resumen(self, anio, mes):
        """Retorna todas las métricas del mes indicado."""
        productos = self.cantidad_por_producto_grafica()
        return {
            "anio": anio,
            "mes": mes,
            "usuarios_nuevos": self.usuarios_nuevos_mes(anio, mes),
            "producto_mas_producido": productos[0] if productos else None,
            "produccion_por_producto": productos,
            "compras_por_moneda": self.facturas_por_moneda_grafica(anio, mes),
        }
