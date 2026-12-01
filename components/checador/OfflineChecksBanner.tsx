"use client";

import { Alert } from "react-bootstrap";
import ConditionalRender from "@/components/ConditionalRender";
import { QueuedCheckView } from "@/lib/checador/offlineQueue";
import { OfflineNotice } from "@/hooks/useOfflineChecks";

// Estado de la conexión y de las checadas guardadas sin conexión.
// Solo muestra número de empleado y hora, nunca el NIP.
export default function OfflineChecksBanner({
  pending,
  isOnline,
  notice,
  onCloseNotice,
}: {
  pending: QueuedCheckView[];
  isOnline: boolean;
  notice: OfflineNotice;
  onCloseNotice: () => void;
}) {
  const count = pending.length;

  return (
    <>
      <ConditionalRender cond={!isOnline || count > 0}>
        <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
          <ConditionalRender cond={!isOnline}>
            <span className="badge rounded-pill px-3 py-2 fw-semibold bg-danger-subtle text-danger-emphasis border border-danger-subtle">
              <i className="bi bi-wifi-off me-1" />
              Sin conexión
            </span>
          </ConditionalRender>
          <ConditionalRender cond={count > 0}>
            <span className="badge rounded-pill px-3 py-2 fw-semibold bg-warning-subtle text-warning-emphasis border border-warning-subtle text-wrap text-start">
              <i className="bi bi-hourglass-split me-1" />
              {count} checada{count === 1 ? "" : "s"} pendiente{count === 1 ? "" : "s"} de enviar
              {isOnline ? "" : ": se enviarán al regresar internet"}. No cierres ni recargues esta ventana.
            </span>
            {pending.map((item) => (
              <span
                key={item.key}
                className="badge rounded-pill px-2 py-2 fw-semibold bg-secondary-subtle text-secondary-emphasis border border-secondary-subtle"
              >
                #{item.idCheck} · {item.hour}
              </span>
            ))}
          </ConditionalRender>
        </div>
      </ConditionalRender>

      <ConditionalRender cond={!!notice}>
        <Alert
          variant="none"
          dismissible
          onClose={onCloseNotice}
          className={`rounded-3 py-2 mb-2 fw-semibold bg-${notice?.variant}-subtle text-${notice?.variant}-emphasis border border-${notice?.variant}-subtle`}
        >
          {notice?.text}
        </Alert>
      </ConditionalRender>
    </>
  );
}
