import React, { useCallback, useEffect, useState } from 'react';
import { RecargasService } from '../api/RecargasService';
import {
  ComisionRecarga,
  FiltroComisiones,
  OperadoraNombre,
  TipoComision,
} from '../types';

export default function RecargasComisiones() {
  const [historial, setHistorial] = useState<ComisionRecarga[]>([]);
  const [loading, setLoading] = useState(true);
  const [operadora, setOperadora] = useState<OperadoraNombre | ''>('');
  const [tipoComision, setTipoComision] = useState<TipoComision | ''>('');

  const fetchHistorial = useCallback(async () => {
    setLoading(true);
    try {
      const filtros: FiltroComisiones = { limit: 200 };
      if (operadora) filtros.operadora = operadora;
      if (tipoComision) filtros.tipo_comision = tipoComision;

      const data = await RecargasService.getComisiones(filtros);
      setHistorial(data);
    } catch (err) {
      console.error('Error al cargar comisiones:', err);
    } finally {
      setLoading(false);
    }
  }, [operadora, tipoComision]);

  useEffect(() => {
    fetchHistorial();
  }, [fetchHistorial]);

  const getBadgeColor = (operadoraItem: OperadoraNombre) => {
    switch (operadoraItem) {
      case OperadoraNombre.TIGO:
        return 'bg-blue-100 text-blue-800';
      case OperadoraNombre.ENTEL:
        return 'bg-orange-100 text-orange-800';
      case OperadoraNombre.VIVA:
        return 'bg-green-100 text-green-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getTipoLabel = (tipo: TipoComision) => {
    return tipo === TipoComision.AUTOMATICA_10
      ? 'Automática 10%'
      : 'Manual por recarga';
  };

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Historial de Comisiones de Recargas
          </h1>
          <p className="text-gray-500 mt-1">
            Auditoría de comisiones acreditadas al saldo virtual de cada
            operadora, con fecha, responsable y sesión de caja.
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-gray-500">
              Operadora
            </label>
            <select
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-500"
              value={operadora}
              onChange={(e) =>
                setOperadora(e.target.value as OperadoraNombre | '')
              }
            >
              <option value="">Todas</option>
              <option value={OperadoraNombre.TIGO}>Tigo</option>
              <option value={OperadoraNombre.ENTEL}>Entel</option>
              <option value={OperadoraNombre.VIVA}>Viva</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-gray-500">
              Tipo
            </label>
            <select
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-500"
              value={tipoComision}
              onChange={(e) =>
                setTipoComision(e.target.value as TipoComision | '')
              }
            >
              <option value="">Todos</option>
              <option value={TipoComision.AUTOMATICA_10}>
                Automática 10%
              </option>
              <option value={TipoComision.MANUAL_RECARGA}>
                Manual por recarga
              </option>
            </select>
          </div>

          <button
            type="button"
            onClick={fetchHistorial}
            disabled={loading}
            className="rounded-lg bg-gray-800 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-gray-900 disabled:opacity-50"
          >
            {loading ? 'Cargando...' : 'Actualizar'}
          </button>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left text-gray-500">
            <thead className="text-xs text-gray-700 uppercase bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-4 py-4">Fecha y Hora</th>
                <th className="px-4 py-4">Operadora</th>
                <th className="px-4 py-4">Tipo</th>
                <th className="px-4 py-4 text-right">Monto Base</th>
                <th className="px-4 py-4 text-right">Comisión</th>
                <th className="px-4 py-4 text-right">Saldo Anterior</th>
                <th className="px-4 py-4 text-right">Saldo Nuevo</th>
                <th className="px-4 py-4">Responsable</th>
                <th className="px-4 py-4">Caja / Sesión</th>
                <th className="px-4 py-4">Observaciones</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={10} className="px-4 py-6 text-center">
                    Cargando comisiones...
                  </td>
                </tr>
              ) : historial.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-6 text-center">
                    No hay comisiones registradas con los filtros actuales.
                  </td>
                </tr>
              ) : (
                historial.map((item) => (
                  <tr
                    key={item.id}
                    className="bg-white border-b hover:bg-gray-50"
                  >
                    <td className="px-4 py-4 whitespace-nowrap">
                      {new Date(item.fecha_hora).toLocaleString()}
                    </td>
                    <td className="px-4 py-4">
                      <span
                        className={`px-2.5 py-0.5 rounded-full font-medium text-xs ${getBadgeColor(
                          item.operadora,
                        )}`}
                      >
                        {item.operadora}
                      </span>
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      {getTipoLabel(item.tipo_comision)}
                    </td>
                    <td className="px-4 py-4 text-right font-medium text-gray-700">
                      Bs. {Number(item.monto_base).toFixed(2)}
                    </td>
                    <td className="px-4 py-4 text-right font-bold text-emerald-600">
                      + Bs. {Number(item.monto_comision).toFixed(2)}
                    </td>
                    <td className="px-4 py-4 text-right text-gray-600">
                      Bs. {Number(item.saldo_anterior_cuenta).toFixed(2)}
                    </td>
                    <td className="px-4 py-4 text-right font-semibold text-gray-900">
                      Bs. {Number(item.saldo_nuevo_cuenta).toFixed(2)}
                    </td>
                    <td className="px-4 py-4">
                      {item.usuario?.name || `Usuario #${item.usuario_id}`}
                    </td>
                    <td className="px-4 py-4 text-gray-600">
                      {item.caja_sesion?.caja?.nombre
                        ? `${item.caja_sesion.caja.nombre} (Sesión #${item.caja_sesion_id})`
                        : `Sesión #${item.caja_sesion_id}`}
                    </td>
                    <td className="px-4 py-4 text-gray-500">
                      {item.observaciones || '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
