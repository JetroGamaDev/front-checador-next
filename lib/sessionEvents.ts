// Lo dispara una pantalla cuando el back le responde 401, para que HealthCheck revise la sesión en ese momento
export const SESSION_CHECK_EVENT = "session-check";

export function requestSessionCheck() {
  window.dispatchEvent(new Event(SESSION_CHECK_EVENT));
}
