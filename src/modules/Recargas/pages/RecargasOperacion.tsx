import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { SaldosCards } from '../components/SaldosCards';
import { FormRecargaCliente } from '../components/FormRecargaCliente';
import { FormInyeccionMayorista } from '../components/FormInyeccionMayorista';
import { ModalRegistrarComision } from '../components/ModalRegistrarComision';
import { RecargasService } from '../api/RecargasService';
import {
  ComisionRecarga,
  OperadoraNombre,
  OperadoraSaldo,
  TipoComision,
} from '../types';
import { useCaja } from '../../../context/CajaContext';
import { useSocket } from '../../../context/SocketContext';

export default function RecargasOperacion() {
  const [saldos, setSaldos] = useState<OperadoraSaldo[]>([]);
  const [comisiones, setComisiones] = useState<ComisionRecarga[]>([]);
  const [modalComisionOpen, setModalComisionOpen] = useState(false);
  const [operadoraComision, setOperadoraComision] =
    useState<OperadoraNombre | null>(null);

  const { sesionActiva } = useCaja();
  const socket = useSocket();

  // Find open session
  const idCajaSesion = sesionActiva?.id || null;

  const loadSaldos = useCallback(async () => {
    try {
      const data = await RecargasService.getSaldos();
      setSaldos(data);
    } catch (err) {
      console.error('Error al cargar saldos:', err);
    }
  }, []);

  const loadComisiones = useCallback(async () => {
    try {
      const data = await RecargasService.getComisiones({ limit: 100 });
      setComisiones(data);
    } catch (err) {
      console.error('Error al cargar comisiones:', err);
    }
  }, []);

  useEffect(() => {
    loadSaldos();
    loadComisiones();
  }, [loadSaldos, loadComisiones]);

  useEffect(() => {
    const handleDataChanged = (payload: { entity?: string }) => {
      if (payload?.entity === 'recarga' || payload?.entity === 'caja') {
        loadSaldos();
        loadComisiones();
      }
    };

    socket.on('dataChanged', handleDataChanged);
    return () => {
      socket.off('dataChanged', handleDataChanged);
    };
  }, [socket, loadSaldos, loadComisiones]);

  const handleOperacionSuccess = () => {
    loadSaldos();
    loadComisiones();
  };

  const abrirModalComision = (operadora: OperadoraNombre) => {
    setOperadoraComision(operadora);
    setModalComisionOpen(true);
  };

  const ultimaComisionTigo = comisiones.find(
    (c) =>
      c.operadora === OperadoraNombre.TIGO &&
      c.tipo_comision === TipoComision.AUTOMATICA_10,
  );

  const desgloseTigo = ultimaComisionTigo
    ? {
        saldoAnterior: Number(ultimaComisionTigo.saldo_anterior_cuenta),
        consumo: Number(ultimaComisionTigo.monto_base),
        saldoActual:
          Number(ultimaComisionTigo.saldo_anterior_cuenta) -
          Number(ultimaComisionTigo.monto_base),
        comision: Number(ultimaComisionTigo.monto_comision),
        saldoFinal: Number(ultimaComisionTigo.saldo_nuevo_cuenta),
      }
    : null;

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">Panel de Operaciones de Recargas</h1>
        <p className="text-gray-500 mt-1">Gestiona las recargas de clientes y el fondeo de operadoras.</p>
      </div>

      {!idCajaSesion && (
        <div className="mb-6 bg-yellow-50 border-l-4 border-yellow-400 p-4 rounded-r-lg">
          <div className="flex">
            <div className="flex-shrink-0">
              <svg className="h-5 w-5 text-yellow-400" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
              </svg>
            </div>
            <div className="ml-3">
              <p className="text-sm text-yellow-700 font-medium">
                Atención: No tienes una sesión de caja abierta. Abre tu caja en el menú de Cajas para poder realizar transacciones.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Tarjetas de Saldo */}
      <SaldosCards
        saldos={saldos}
        onRegistrarComision={abrirModalComision}
        puedeRegistrarComision={Boolean(idCajaSesion)}
      />

      {/* Desglose de la última comisión automática de Tigo */}
      <div className="mb-8 rounded-xl border border-blue-100 bg-white p-6 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-lg font-semibold text-gray-800">
              Desglose de comisión Tigo
            </h3>
            <p className="text-sm text-gray-500">
              Última venta de saldo Tigo con comisión automática del 10%.
            </p>
          </div>
          <Link
            to="/recargas/comisiones"
            className="text-sm font-semibold text-blue-600 hover:text-blue-700 hover:underline"
          >
            Ver historial de comisiones
          </Link>
        </div>

        {desgloseTigo ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="rounded-lg bg-gray-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                Saldo Anterior
              </p>
              <p className="mt-1 text-lg font-bold text-gray-800">
                Bs. {desgloseTigo.saldoAnterior.toFixed(2)}
              </p>
            </div>
            <div className="rounded-lg bg-gray-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                Saldo Actual
              </p>
              <p className="mt-1 text-lg font-bold text-gray-800">
                Bs. {desgloseTigo.saldoActual.toFixed(2)}
              </p>
            </div>
            <div className="rounded-lg bg-amber-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-amber-600">
                Consumo
              </p>
              <p className="mt-1 text-lg font-bold text-amber-700">
                Bs. {desgloseTigo.consumo.toFixed(2)}
              </p>
            </div>
            <div className="rounded-lg bg-emerald-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-emerald-600">
                Comisión 10%
              </p>
              <p className="mt-1 text-lg font-bold text-emerald-700">
                Bs. {desgloseTigo.comision.toFixed(2)}
              </p>
            </div>
            <div className="rounded-lg bg-blue-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-blue-600">
                Saldo Final Tigo
              </p>
              <p className="mt-1 text-lg font-bold text-blue-700">
                Bs. {desgloseTigo.saldoFinal.toFixed(2)}
              </p>
            </div>
          </div>
        ) : (
          <p className="rounded-lg border border-dashed border-gray-300 p-6 text-center text-sm text-gray-500">
            Aún no hay ventas Tigo con comisión registrada.
          </p>
        )}
      </div>

      {/* Formularios */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <FormRecargaCliente
          onSuccess={handleOperacionSuccess}
          idCajaSesion={idCajaSesion}
        />

        <FormInyeccionMayorista
          onSuccess={handleOperacionSuccess}
          idCajaSesion={idCajaSesion}
        />
      </div>

      <ModalRegistrarComision
        isOpen={modalComisionOpen}
        onClose={() => setModalComisionOpen(false)}
        operadoraInicial={operadoraComision}
        saldos={saldos}
        idCajaSesion={idCajaSesion}
        onSuccess={handleOperacionSuccess}
      />
    </div>
  );
}
