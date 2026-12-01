"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  getQueueServerSnapshot,
  getQueueSnapshot,
  purgeExpired,
  refreshServerOffset,
  subscribeQueue,
  syncOfflineChecks,
} from "@/lib/checador/offlineQueue";

// Mientras haya pendientes y conexión, se reintenta cada minuto (cubre el Wi-Fi sin internet)
const RETRY_MS = 60_000;
// Se vuelve a medir la diferencia con el reloj del servidor cada 10 min
const OFFSET_MS = 10 * 60_000;

export type OfflineNotice = { variant: "success" | "danger" | "warning"; text: string } | null;

type Options = {
  // false = la pantalla no checa (p. ej. un perfil sin checadores): no se mide el reloj ni se reintenta.
  // Si ya hay checadas en la cola se sigue enviando aunque esté en false.
  enabled?: boolean;
  onSynced?: () => void; // se envió al menos una checada (p. ej. recargar la tabla)
  // Modo checador: una checada de la cola se rechazó porque ya no puede usar ese checador
  onCheckerRevoked?: (checkerId: number, message: string) => void;
};

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const saved = (n: number) => `${plural(n, "checada")} ${n === 1 ? "guardada" : "guardadas"} sin conexión`;

// Estado de la conexión y de la cola sin conexión de las checadas por código
export function useOfflineChecks({ enabled = true, onSynced, onCheckerRevoked }: Options = {}) {
  const pending = useSyncExternalStore(subscribeQueue, getQueueSnapshot, getQueueServerSnapshot);
  const [isOnline, setIsOnline] = useState(true);
  const [notice, setNotice] = useState<OfflineNotice>(null);

  // En refs: así los intervalos no se reinician cada vez que el padre crea funciones nuevas
  const onSyncedRef = useRef(onSynced);
  const onRevokedRef = useRef(onCheckerRevoked);
  useEffect(() => {
    onSyncedRef.current = onSynced;
    onRevokedRef.current = onCheckerRevoked;
  });

  const hasPending = pending.length > 0;
  const active = enabled || hasPending;

  const sync = useCallback(async () => {
    const expired = purgeExpired();
    if (expired > 0) {
      setNotice({
        variant: "warning",
        text: `Se ${expired === 1 ? "descartó" : "descartaron"} ${saved(expired)} por tener más de 24 h sin enviarse.`,
      });
    }

    // Sin conexión solo se descartan las vencidas
    if (getQueueSnapshot().length === 0 || !navigator.onLine) return;

    const result = await syncOfflineChecks();
    if (!result) return;

    if (result.rejected.length > 0) {
      setNotice({
        variant: "danger",
        text: `No se ${result.rejected.length === 1 ? "registró" : "registraron"} ${saved(result.rejected.length)}. ${result.rejected.join(" · ")}`,
      });
    } else if (result.sent > 0) {
      setNotice({
        variant: "success",
        text: `Se ${result.sent === 1 ? "envió" : "enviaron"} ${saved(result.sent)}.`,
      });
    }

    if (result.sent > 0) onSyncedRef.current?.();
    result.checkerRevoked.forEach(({ checkerId, message }) => onRevokedRef.current?.(checkerId, message));
  }, []);

  // Conexión del navegador
  useEffect(() => {
    setIsOnline(navigator.onLine);
    const goOnline = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, []);

  // Reloj del servidor: al abrir, al volver la conexión y cada 10 min
  useEffect(() => {
    if (!isOnline || !active) return;
    refreshServerOffset();
    const id = setInterval(refreshServerOffset, OFFSET_MS);
    return () => clearInterval(id);
  }, [isOnline, active]);

  // Al volver la conexión se envía la cola. Cada minuto se reintenta y, aun sin conexión,
  // se descartan las de más de 24 h para no guardar su NIP de más
  useEffect(() => {
    if (!active) return;
    if (isOnline) sync();
    const id = setInterval(sync, RETRY_MS);
    return () => clearInterval(id);
  }, [isOnline, active, sync]);

  // Aviso del navegador si intentan cerrar o recargar con checadas sin enviar
  useEffect(() => {
    if (!hasPending) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [hasPending]);

  const clearNotice = useCallback(() => setNotice(null), []);

  return { pending, isOnline, notice, clearNotice };
}
