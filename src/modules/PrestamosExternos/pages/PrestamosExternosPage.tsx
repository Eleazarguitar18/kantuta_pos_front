import { useCallback, useEffect, useMemo, useState } from "react";
import Swal from "sweetalert2";
import ComponentCard from "../../../components/common/ComponentCard";
import PageBreadcrumb from "../../../components/common/PageBreadCrumb";
import Button from "../../../components/ui/button/Button";
import { CheckCircle2, HandCoins, Plus, WalletCards } from "lucide-react";
import { useCaja } from "../../../context/CajaContext";
import { useSocket } from "../../../context/SocketContext";
import ModalNuevoPrestamoExterno from "../components/ModalNuevoPrestamoExterno";
import TablaPrestamosExternos from "../components/TablaPrestamosExternos";
import { PrestamoExterno, PrestamosExternosService } from "../services/prestamosExternosService";

const obtenerEstado = (prestamo: PrestamoExterno) =>
  (prestamo.estado_prestamo || prestamo.estado || "PENDIENTE").toUpperCase();

const obtenerMontoPagado = (prestamo: PrestamoExterno) => {
  const pagado = Number(prestamo.monto_pagado ?? 0);
  if (pagado > 0) return pagado;
  return obtenerEstado(prestamo) === "PAGADO"
    ? Number(prestamo.monto || 0)
    : 0;
};

const obtenerSaldoPendiente = (prestamo: PrestamoExterno) => {
  if (obtenerEstado(prestamo) === "PAGADO") return 0;
  if (prestamo.saldo_pendiente !== undefined && prestamo.saldo_pendiente !== null) {
    return Math.max(Number(prestamo.saldo_pendiente), 0);
  }
  return Math.max(
    Number(prestamo.monto || 0) - obtenerMontoPagado(prestamo),
    0,
  );
};

const PrestamosExternosPage: React.FC = () => {
  const [prestamos, setPrestamos] = useState<PrestamoExterno[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalAbierto, setModalAbierto] = useState(false);
  const [procesandoPago, setProcesandoPago] = useState(false);
  const { sesionActiva, loading: cargandoCaja } = useCaja();
  const socket = useSocket();

  const cargarPrestamos = useCallback(async () => {
    try {
      setLoading(true);
      const response = await PrestamosExternosService.listarPrestamosExternos();
      setPrestamos(response.data || []);
    } catch (error) {
      console.error("Error al cargar préstamos externos:", error);
      Swal.fire({
        icon: "error",
        title: "Error al cargar préstamos",
        text: "No se pudo obtener la lista de préstamos externos.",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    cargarPrestamos();
  }, [cargarPrestamos]);

  // El listado también se sincroniza en tiempo real cuando otro cliente
  // registra o paga un préstamo externo.
  useEffect(() => {
    const handleDataChanged = (data: { entity: string; action: string }) => {
      if (data.entity === "prestamo_externo") {
        cargarPrestamos();
      }
    };

    socket.on("dataChanged", handleDataChanged);
    return () => {
      socket.off("dataChanged", handleDataChanged);
    };
  }, [socket, cargarPrestamos]);

  const handleAbrirModal = () => {
    if (!sesionActiva) {
      Swal.fire({
        icon: "warning",
        title: "Caja cerrada",
        text: "Debe abrir una caja con sesión activa para registrar un préstamo externo.",
      });
      return;
    }
    setModalAbierto(true);
  };

  const resumen = useMemo(() => {
    const pendientes = prestamos.filter((prestamo) => obtenerEstado(prestamo) === "PENDIENTE");

    return {
      totalPrestadoActivo: pendientes.reduce(
        (total, prestamo) => total + obtenerSaldoPendiente(prestamo),
        0,
      ),
      prestamosPendientes: pendientes.length,
      totalDevuelto: prestamos.reduce(
        (total, prestamo) => total + obtenerMontoPagado(prestamo),
        0,
      ),
    };
  }, [prestamos]);

  const handleRegistrarDevolucion = async (prestamo: PrestamoExterno) => {
    if (procesandoPago) return;

    const saldoPendiente = obtenerSaldoPendiente(prestamo);
    if (saldoPendiente <= 0) {
      Swal.fire({
        icon: "info",
        title: "Préstamo pagado",
        text: "Este préstamo ya no tiene saldo pendiente.",
      });
      return;
    }

    const confirmacion = await Swal.fire({
      title: "Registrar abono",
      text: `Saldo pendiente: Bs. ${saldoPendiente.toFixed(2)}. Puede abonar una parte o pagar el total.`,
      input: "number",
      inputValue: saldoPendiente,
      inputAttributes: {
        min: "0.01",
        max: String(saldoPendiente),
        step: "0.01",
      },
      icon: "question",
      showCancelButton: true,
      confirmButtonColor: "#10b981",
      cancelButtonColor: "#6b7280",
      confirmButtonText: "Registrar abono",
      cancelButtonText: "Cancelar",
      inputValidator: (value) => {
        const monto = Number(value);
        if (!value || Number.isNaN(monto) || monto <= 0) {
          return "Ingrese un monto mayor a cero.";
        }
        if (monto - saldoPendiente > 0.001) {
          return `El monto no puede superar el saldo pendiente de Bs. ${saldoPendiente.toFixed(2)}.`;
        }
        return null;
      },
    });

    if (!confirmacion.isConfirmed) return;
    const monto = Number(confirmacion.value);

    setProcesandoPago(true);
    try {
      await PrestamosExternosService.registrarDevolucion(prestamo.id, monto);
      const saldoRestante = Math.max(saldoPendiente - monto, 0);

      await Swal.fire({
        icon: "success",
        title: saldoRestante <= 0.001 ? "Préstamo pagado" : "Abono registrado",
        text:
          saldoRestante <= 0.001
            ? "El préstamo externo fue pagado en su totalidad."
            : `Abono registrado. Saldo pendiente: Bs. ${saldoRestante.toFixed(2)}.`,
        timer: 2200,
        showConfirmButton: false,
      });
      await cargarPrestamos();
    } catch (error: any) {
      const mensaje = error.response?.data?.message || "Error al registrar la devolución.";
      Swal.fire({
        icon: "error",
        title: "No se pudo registrar el pago",
        text: typeof mensaje === "string" ? mensaje : JSON.stringify(mensaje),
      });
    } finally {
      setProcesandoPago(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageBreadcrumb pageTitle="Gestión de Préstamos Externos" />

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-800 dark:text-white/90">
            Préstamos a Terceros Externos
          </h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Registre, consulte y liquide préstamos de caja realizados a personas externas.
            {!cargandoCaja && !sesionActiva && (
              <span className="mt-1 block font-semibold text-amber-600 dark:text-amber-400">
                Abra una caja para poder registrar préstamos.
              </span>
            )}
          </p>
        </div>
        <Button
          onClick={handleAbrirModal}
          disabled={cargandoCaja || !sesionActiva}
          className="bg-orange-600 font-bold text-white hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Plus className="h-5 w-5" />
          Registrar Préstamo Externo
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-orange-200 bg-orange-50 p-5 dark:border-orange-800 dark:bg-orange-900/20">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase text-orange-700 dark:text-orange-400">
                Total Prestado Activo
              </p>
              <h3 className="mt-1 text-2xl font-extrabold text-orange-900 dark:text-orange-300">
                Bs. {resumen.totalPrestadoActivo.toFixed(2)}
              </h3>
            </div>
            <WalletCards className="h-8 w-8 text-orange-600" />
          </div>
        </div>

        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 dark:border-amber-800 dark:bg-amber-900/20">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase text-amber-700 dark:text-amber-400">
                Préstamos Pendientes
              </p>
              <h3 className="mt-1 text-2xl font-extrabold text-amber-900 dark:text-amber-300">
                {resumen.prestamosPendientes}
              </h3>
            </div>
            <HandCoins className="h-8 w-8 text-amber-600" />
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 dark:border-emerald-800 dark:bg-emerald-900/20">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase text-emerald-700 dark:text-emerald-400">
                Total Devuelto
              </p>
              <h3 className="mt-1 text-2xl font-extrabold text-emerald-900 dark:text-emerald-300">
                Bs. {resumen.totalDevuelto.toFixed(2)}
              </h3>
            </div>
            <CheckCircle2 className="h-8 w-8 text-emerald-600" />
          </div>
        </div>
      </div>

      <ComponentCard title="Listado de Préstamos Externos">
        <TablaPrestamosExternos
          prestamos={prestamos}
          loading={loading}
          procesandoPago={procesandoPago}
          onRegistrarDevolucion={handleRegistrarDevolucion}
        />
      </ComponentCard>

      <ModalNuevoPrestamoExterno
        isOpen={modalAbierto}
        onClose={() => setModalAbierto(false)}
        onPrestamoCreado={cargarPrestamos}
      />
    </div>
  );
};

export default PrestamosExternosPage;
