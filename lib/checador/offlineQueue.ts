// Cola EN MEMORIA de checadas por código hechas sin conexión en el checador web.
//
// Reglas de seguridad del NIP:
//  1. Nunca se escribe en logs, mensajes de error ni URLs.
//  2. Nunca se guarda en disco (localStorage, sessionStorage, IndexedDB ni cookies) ni en estado de React:
//     vive solo en este módulo, en un Map aparte de los datos que se muestran.
//  3. Se borra en cuanto el back responde la checada (aceptada o rechazada).
//  4. Lo que se muestra en pantalla es solo el número de empleado y la hora.
//  5. Una checada con más de 24 h en la cola se descarta junto con su NIP.
//
// Si se recarga o se cierra la pestaña, la cola se pierde: por eso la pantalla pide no cerrarla.
import { checkIn } from "@/app/actions/entry-actions";
import moment from "moment-timezone";

const MX_TZ = "America/Mexico_City";
const MAX_AGE_MS = 24 * 60 * 60 * 1000;
// Igual que el candado del back (429 si se repite en menos de 60 s)
const DUPLICATE_WINDOW_MS = 60_000;

type QueuedCheck = {
  key: number;
  idCheck: string;
  lat: number;
  lng: number;
  date: string; // YYYY-MM-DD, hora de México
  hour: string; // HH:mm:ss, hora de México
  eventAt: number; // ms (hora corregida con el servidor), para la antigüedad
  // Modo checador del empleado: se reenvía con SU checador aunque después salga del modo
  checkerId: number | null;
};

// Lo único que se puede leer desde la pantalla
export type QueuedCheckView = { key: number; idCheck: string; hour: string };

export type SyncResult = {
  sent: number;
  rejected: string[]; // mensajes del back por checada descartada
  remaining: number;
  // Modo checador: el empleado ya no puede usar ese checador (para apagar el modo)
  checkerRevoked: { checkerId: number; message: string }[];
};

// 403 "No estás autorizado para checar en este checador" o 404 "El checador no existe o no está activo":
// el modo checador se apaga. El 403 "Solo puedes registrar tu propia checada" no lo apaga.
export function isCheckerRevoked(status: number | undefined, message: string) {
  if (status === 404) return true;
  return status === 403 && /no est[aá]s autorizado/i.test(message);
}

let nextKey = 1;
let queue: QueuedCheck[] = [];
const pins = new Map<number, string>();
let snapshot: QueuedCheckView[] = [];
const listeners = new Set<() => void>();
let syncing = false;

// Diferencia entre el reloj del servidor y el de la PC: corrige la hora de las checadas sin conexión
let serverOffsetMs = 0;

function emit() {
  snapshot = queue.map(({ key, idCheck, hour }) => ({ key, idCheck, hour: hour.slice(0, 5) }));
  listeners.forEach((listener) => listener());
}

function removeQueued(key: number) {
  pins.delete(key);
  queue = queue.filter((item) => item.key !== key);
}

export function subscribeQueue(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getQueueSnapshot() {
  return snapshot;
}

const EMPTY: QueuedCheckView[] = [];
export function getQueueServerSnapshot() {
  return EMPTY;
}

export function serverNow() {
  return Date.now() + serverOffsetMs;
}

// Se consulta mientras hay internet; si falla se queda la diferencia anterior
export async function refreshServerOffset() {
  try {
    const start = Date.now();
    const res = await fetch("/api/server-time", { cache: "no-store" });
    const end = Date.now();
    if (!res.ok) return;
    const body = (await res.json()) as { now?: number };
    if (typeof body.now !== "number") return;
    serverOffsetMs = body.now - (start + end) / 2;
  } catch {
    // sin conexión: se usa la última diferencia conocida
  }
}

// La acción del servidor no se pudo ni llamar (sin internet o Wi-Fi sin salida)
export function isNetworkFailure(error: unknown) {
  return (typeof navigator !== "undefined" && !navigator.onLine) || error instanceof TypeError;
}

// Descarta las checadas con más de 24 h en la cola (y su NIP). Regresa cuántas se descartaron.
export function purgeExpired() {
  const limit = serverNow() - MAX_AGE_MS;
  const expired = queue.filter((item) => item.eventAt < limit);
  if (expired.length === 0) return 0;
  expired.forEach((item) => removeQueued(item.key));
  emit();
  return expired.length;
}

export function enqueueOfflineCheck({
  idCheck,
  passwordCheck,
  lat,
  lng,
  checkerId = null,
}: {
  idCheck: string;
  passwordCheck: string;
  lat: number;
  lng: number;
  checkerId?: number | null;
}): { ok: true; hour: string } | { ok: false; message: string } {
  const cleanId = idCheck.trim();
  if (!/^\d+$/.test(cleanId) || !/^\d+$/.test(passwordCheck.trim())) {
    return { ok: false, message: "Captura tu código y contraseña" };
  }

  purgeExpired();
  const now = serverNow();

  if (queue.some((item) => item.idCheck === cleanId && now - item.eventAt < DUPLICATE_WINDOW_MS)) {
    return { ok: false, message: "Ya se guardó una checada con este código hace menos de un minuto" };
  }

  const m = moment(now).tz(MX_TZ);
  const key = nextKey++;
  queue.push({
    key,
    idCheck: cleanId,
    lat,
    lng,
    date: m.format("YYYY-MM-DD"),
    hour: m.format("HH:mm:ss"),
    eventAt: now,
    checkerId,
  });
  pins.set(key, passwordCheck.trim());
  emit();

  return { ok: true, hour: m.format("HH:mm") };
}

// Errores que no son culpa de la checada: se deja en la cola y se reintenta después
function shouldRetry(res: { status?: number; message?: string }) {
  const { status } = res;
  if (status === undefined) return true; // sin respuesta del back
  if (status === 403 && res.message === "jwt expired") return true;
  return status === 401 || status === 408 || status === 429 || status >= 500;
}

// Envía la cola de la más vieja a la más nueva (el orden importa en el back)
export async function syncOfflineChecks(): Promise<SyncResult | null> {
  if (syncing) return null;
  syncing = true;

  let sent = 0;
  const rejected: string[] = [];
  const checkerRevoked: SyncResult["checkerRevoked"] = [];

  try {
    purgeExpired();

    for (const item of [...queue]) {
      const pin = pins.get(item.key);
      if (!pin) {
        removeQueued(item.key);
        continue;
      }

      let res: Awaited<ReturnType<typeof checkIn>>;
      try {
        res = await checkIn({
          idCheck: item.idCheck,
          passwordCheck: pin,
          lat: item.lat,
          lng: item.lng,
          checkerId: item.checkerId,
          offline: { date: item.date, hour: item.hour },
        });
      } catch {
        // Sigue sin conexión: se detiene para respetar el orden
        break;
      }

      if (res.success) {
        removeQueued(item.key);
        sent++;
        continue;
      }

      if (shouldRetry(res)) break;

      // El back la rechazó (p. ej. contraseña incorrecta): se descarta con su NIP
      removeQueued(item.key);
      rejected.push(`#${item.idCheck}: ${res.message || "Checada rechazada"}`);
      if (item.checkerId && isCheckerRevoked(res.status, res.message)) {
        checkerRevoked.push({ checkerId: item.checkerId, message: res.message });
      }
    }
  } finally {
    syncing = false;
    emit();
  }

  return { sent, rejected, remaining: queue.length, checkerRevoked };
}
