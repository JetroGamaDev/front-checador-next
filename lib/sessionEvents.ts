// Lo dispara una pantalla cuando el back le responde 401, para que HealthCheck muestre "Sesión expirada" en el momento
export const SESSION_EXPIRED_EVENT = "session-expired";

export function notifySessionExpired() {
  window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
}
