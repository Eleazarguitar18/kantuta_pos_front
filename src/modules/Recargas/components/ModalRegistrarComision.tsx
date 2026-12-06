import React, { useEffect, useState } from 'react';
import { Modal } from '../../../components/ui/modal';
import NumberInput from '../../../components/form/input/NumberInput';
import { RecargasService } from '../api/RecargasService';
import { useRecargasAlerts } from '../hooks/useRecargasAlerts';
import {
  ComisionRecarga,
  CreateComisionManualDto,
  OperadoraNombre,
  OperadoraSaldo,
} from '../types';

interface ModalRegistrarComisionProps {
  isOpen: boolean;
  onClose: () => void;
  operadoraInicial?: OperadoraNombre | null;
  saldos: OperadoraSaldo[];
  idCajaSesion: number | null;
  onSuccess: (comision: ComisionRecarga) => void;
}

const OPERADORAS_MANUALES = [OperadoraNombre.ENTEL, OperadoraNombre.VIVA];

export const ModalRegistrarComision: React.FC<ModalRegistrarComisionProps> = ({
  isOpen,
  onClose,
  operadoraInicial,
  saldos,
  idCajaSesion,
  onSuccess,
}) => {
  const [formData, setFormData] = useState<CreateComisionManualDto>({
    operadora: OperadoraNombre.ENTEL,
    monto_comision: 0,
    id_caja_sesion: idCajaSesion || 0,
    observaciones: '',
  });
  const [loading, setLoading] = useState(false);
  const { showSuccess, showError } = useRecargasAlerts();

  useEffect(() => {
    if (!isOpen) return;

    const inicial =
      operadoraInicial && OPERADORAS_MANUALES.includes(operadoraInicial)
        ? operadoraInicial
        : OperadoraNombre.ENTEL;

    setFormData({
      operadora: inicial,
      monto_comision: 0,
      id_caja_sesion: idCajaSesion || 0,
      observaciones: '',
    });
  }, [isOpen, operadoraInicial, idCajaSesion]);

  const saldoActual =
    Number(
      saldos.find((s) => s.nombre_operadora === formData.operadora)?.saldo_actual ??
        0,
    ) || 0;
  const saldoProyectado = saldoActual + Number(formData.monto_comision || 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!idCajaSesion) {
      showError('No tienes una sesión de caja abierta.');
      return;
    }

    if (!formData.monto_comision || formData.monto_comision <= 0) {
      showError('Ingresa un monto de comisión mayor a cero.');
      return;
    }

    setLoading(true);
    try {
      const comision = await RecargasService.createComisionManual({
        operadora: formData.operadora,
        monto_comision: formData.monto_comision,
        id_caja_sesion: idCajaSesion,
        observaciones: formData.observaciones?.trim() || undefined,
      });

      showSuccess(
        `Comisión acreditada. Nuevo saldo ${formData.operadora}: Bs. ${Number(
          comision.saldo_nuevo_cuenta,
        ).toFixed(2)}`,
      );
      onSuccess(comision);
      onClose();
    } catch (err: any) {
      showError(
        err.response?.data?.message || 'Error al registrar la comisión manual.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} className="max-w-lg p-6 sm:p-8">
      <div className="pr-10">
        <h3 className="text-xl font-semibold text-gray-800 dark:text-white">
          Registrar Comisión
        </h3>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          La comisión se suma al saldo virtual de la cuenta y no afecta el
          efectivo físico de la caja.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="mt-6 space-y-5">
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">
            Operadora
          </label>
          <select
            className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-500 dark:border-gray-700 dark:bg-gray-900 dark:text-white"
            value={formData.operadora}
            onChange={(e) =>
              setFormData({
                ...formData,
                operadora: e.target.value as OperadoraNombre,
              })
            }
            disabled={loading || !idCajaSesion}
          >
            {OPERADORAS_MANUALES.map((op) => (
              <option key={op} value={op}>
                {op}
              </option>
            ))}
          </select>
        </div>

        <div className="rounded-lg border border-gray-200 bg-gray-50 p-4 dark:border-gray-700 dark:bg-gray-800/50">
          <div className="flex items-center justify-between text-sm">
            <span className="text-gray-500 dark:text-gray-400">
              Saldo actual
            </span>
            <span className="font-semibold text-gray-800 dark:text-white">
              Bs. {saldoActual.toFixed(2)}
            </span>
          </div>
          <div className="mt-2 flex items-center justify-between text-sm">
            <span className="text-gray-500 dark:text-gray-400">
              Saldo proyectado
            </span>
            <span className="font-bold text-emerald-600 dark:text-emerald-400">
              Bs. {saldoProyectado.toFixed(2)}
            </span>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">
            Monto de comisión recibido (Bs.)
          </label>
          <NumberInput
            decimals={2}
            className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-500 dark:border-gray-700 dark:bg-gray-900 dark:text-white"
            placeholder="0,00"
            value={formData.monto_comision}
            onValueChange={(v) =>
              setFormData({ ...formData, monto_comision: v ?? 0 })
            }
            required
            disabled={loading || !idCajaSesion}
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">
            Observaciones <span className="text-gray-400">(opcional)</span>
          </label>
          <textarea
            className="min-h-24 w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-500 dark:border-gray-700 dark:bg-gray-900 dark:text-white"
            placeholder="Ej: Comisión recibida por recarga de Bs. 50"
            value={formData.observaciones}
            onChange={(e) =>
              setFormData({ ...formData, observaciones: e.target.value })
            }
            maxLength={500}
            disabled={loading || !idCajaSesion}
          />
        </div>

        <div className="flex gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="flex-1 rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={loading || !idCajaSesion}
            className="flex-1 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
          >
            {loading ? 'Registrando...' : 'Acreditar comisión'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
