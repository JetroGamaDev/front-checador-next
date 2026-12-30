"use client";

import { getWelcome } from "@/app/actions/entry-actions";
import { signOut } from "next-auth/react";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { clearMenuCache } from "@/lib/menuCache";
import { getQueueSnapshot } from "@/lib/checador/offlineQueue";
import { SESSION_CHECK_EVENT } from "@/lib/sessionEvents";

// La sesión también se revisa sin cambiar de pantalla (p. ej. un checador que se queda abierto)
const CHECK_MS = 60_000;

function HealthCheck() {
  const pathname = usePathname();
  const router = useRouter();
  const [response, setResponse] = useState<string | null>(null);

  // Checadas sin conexión por enviar: viven en memoria y se perderían al cerrar la sesión
  const [pendingChecks, setPendingChecks] = useState(0);

  const singOutHanddle = useCallback(() => {
    clearMenuCache();
    signOut({ redirectTo: "/auth" });
  }, []);

  // showErrors: solo al cambiar de pantalla; en las revisiones automáticas un error suelto no bloquea
  const checkSession = useCallback(
    async (showErrors: boolean) => {
      if (!navigator.onLine) return;

      let res: Awaited<ReturnType<typeof getWelcome>>;
      try {
        res = await getWelcome();
      } catch {
        return; // no se pudo llegar al servidor
      }

      if (res.success) {
        setResponse(null);
        return;
      }

      // Falta capturar el código de verificación en dos pasos
      if (res.message === "twoFactorPending") {
        router.replace("/auth/verify");
        return;
      }

      if (res.message === "sessionExpired") {
        // Con checadas pendientes no se cierra sola: iniciando sesión en otra pestaña se envían
        const pending = getQueueSnapshot().length;
        if (pending === 0) {
          singOutHanddle();
          return;
        }
        setPendingChecks(pending);
        setResponse(res.message);
        return;
      }

      if (showErrors) setResponse(res.message);
    },
    [router, singOutHanddle]
  );

  useEffect(() => {
    checkSession(true);
  }, [pathname, checkSession]);

  useEffect(() => {
    const check = () => {
      if (document.visibilityState === "visible") checkSession(false);
    };
    const id = setInterval(check, CHECK_MS);
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", check);
    window.addEventListener(SESSION_CHECK_EVENT, check);
    return () => {
      clearInterval(id);
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener(SESSION_CHECK_EVENT, check);
    };
  }, [checkSession]);

  if (!response) return null; 

    return (
      <div
        className="position-fixed top-0 start-0 w-100 vh-100 d-flex justify-content-center align-items-center"
        style={{
          background: "rgba(0,0,0,.75)",
          zIndex: 9999,
        }}
      >
        <div
          className="bg-white rounded-4 shadow p-5 text-center"
          style={{ maxWidth: "550px", width: "90%" }}
        >
          <div className="display-1 mb-3">⚠️</div>

          <h2 className="fw-bold text-danger mb-3">
            Sesión expirada
          </h2>

          <p className="text-secondary fs-5">
            Tu sesión ha finalizado porque el token ya no es válido.
            Para continuar vuelve a iniciar sesión.
          </p>

          {response === "sessionExpired" && pendingChecks > 0 && (
            <p className="alert alert-warning text-start">
              Hay checadas sin enviar ({pendingChecks}). No cierres ni recargues esta pestaña:
              abre el sistema en otra, inicia sesión y se enviarán solas. Si cierras la sesión aquí, se pierden.
            </p>
          )}

          <div className="d-grid gap-3 mt-4">

            <button
              className="btn btn-outline-danger"
              onClick={() => singOutHanddle()}
            >
              Cerrar sesión
            </button>
          </div>
        </div>
      </div>
    );
}

export default HealthCheck;
