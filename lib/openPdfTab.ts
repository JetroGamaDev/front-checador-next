// Abrir un PDF (base64 que regresa una server action) en otra pestaña.
// La pestaña se abre ANTES de esperar al back, todavía dentro del clic, para que el navegador no la bloquee.

export function openBlankTab(): Window | null {
    return window.open("", "_blank");
}

// mimeType permite abrir también imágenes (por ejemplo, un comprobante JPG o PNG)
export function showPdfInTab(tab: Window | null, base64: string, fileName: string, mimeType = "application/pdf") {
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes], { type: mimeType }));

    if (tab) {
        tab.location.href = url;
    } else {
        // Si el navegador bloqueó la pestaña, se descarga
        const link = document.createElement("a");
        link.href = url;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        link.remove();
    }

    // Se libera después de que la pestaña lo cargue
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
