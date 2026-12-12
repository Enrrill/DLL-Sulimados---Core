import { EstadoVacio, Panel } from "../../../components/Panel";
import { cantidad, dinero } from "../../../utils/formato";
import { useMetricas } from "../hooks/useMetricas";
import { TarjetaIndicador } from "./TarjetaIndicador";

/** Barras horizontales de unidades por producto. */
function GraficaProductos({ serie }) {
  if (serie.length === 0) return <EstadoVacio>No hay órdenes de producción.</EstadoVacio>;
  const maximo = serie[0].valor || 1;

  return (
    <ul className="space-y-3 px-6 py-4">
      {serie.map((item) => (
        <li key={item.etiqueta}>
          <div className="flex justify-between gap-3 text-[13px]">
            <span>{item.etiqueta}</span>
            <span className="font-medium tabular-nums">{cantidad(item.valor)}</span>
          </div>
          <div className="mt-1 h-2 rounded-full bg-chip">
            <div className="h-2 rounded-full bg-marca" style={{ width: `${(item.valor / maximo) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Sección de métricas del mes; no se muestra si no hay datos o permiso. */
export function MetricasGenerales() {
  const { data } = useMetricas();
  if (!data) return null;

  const compras = data.compras_por_moneda;
  const top = data.producto_mas_producido;

  return (
    <div className="mt-5">
      <div className="mb-5 grid grid-cols-3 gap-5 max-[1100px]:grid-cols-2 max-[640px]:grid-cols-1">
        <TarjetaIndicador
          titulo="Compras del mes"
          valor={compras.length ? compras.map((c) => dinero(c.valor, c.etiqueta)).join(" · ") : dinero(0)}
          nota="Facturas de compra"
        />
        <TarjetaIndicador titulo="Usuarios nuevos" valor={data.usuarios_nuevos} nota="En el mes actual" />
        <TarjetaIndicador
          titulo="Producto más producido"
          valor={top ? top.etiqueta : "—"}
          nota={top ? `${cantidad(top.valor)} unidades en total` : "Sin órdenes"}
        />
      </div>
      <Panel titulo="Producción por producto">
        <GraficaProductos serie={data.produccion_por_producto} />
      </Panel>
    </div>
  );
}
