// lib/clientDevice.ts
// La web llama al back desde su servidor, así que el back no ve el navegador ni la IP del usuario.
// Este interceptor los reenvía para el campo `device` (bitácora y checadas). Se importa en app/layout.tsx
import axios from "axios";
import { headers } from "next/headers";

const INSTALLED = Symbol.for("gama.clientDevice");
const target = axios.interceptors.request as typeof axios.interceptors.request & { [INSTALLED]?: boolean };

if (!target[INSTALLED]) {
    target[INSTALLED] = true;

    target.use(async (config) => {
        const apiUrl = process.env.API_URL;
        if (!apiUrl || !config.url?.startsWith(apiUrl)) return config;

        try {
            const incoming = await headers();
            const userAgent = incoming.get("user-agent");
            const ip = incoming.get("cf-connecting-ip")
                || incoming.get("x-real-ip")
                || incoming.get("x-forwarded-for")?.split(",")[0].trim();

            if (userAgent) config.headers.set("x-client-user-agent", userAgent);
            if (ip) config.headers.set("x-client-ip", ip);
        } catch {
            // Fuera de una petición del navegador no hay nada que reenviar
        }
        return config;
    });
}
