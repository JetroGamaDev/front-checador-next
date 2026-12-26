"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "react-bootstrap";
import ConditionalRender from "../ConditionalRender";
import Loading from "../LoadingSpinner";

// El acta no existe o no se puede consultar: se muestra el mensaje del back
// backHref: el buzón al que regresa (el acta de penalización usa /app/penaltyActs)
export default function AbsenceActError({ message, backHref = "/app/absenceActs" }: { message?: string; backHref?: string }) {
    const router = useRouter();
    const [loading, setLoading] = useState(false);

    const handleBack = () => {
        setLoading(true);
        router.push(backHref);
    };

    return (
        <>
            <ConditionalRender cond={loading}>
                <Loading message="Cargando..." />
            </ConditionalRender>

            <div className="container py-5">
                <div className="row justify-content-center">
                    <div className="col-12 col-md-8 col-lg-6">
                        <div className="card border rounded-4 shadow-sm">
                            <div className="card-body text-center p-5">
                                <i className="bi bi-file-earmark-x text-danger d-block mb-4" style={{ fontSize: "4rem" }} />
                                <h2 className="fw-bold mb-3">Acta no encontrada</h2>
                                <p className="text-muted mb-4">
                                    {message || "El acta que intentas consultar no existe o no tienes acceso a ella."}
                                </p>
                                <Button variant="primary" onClick={handleBack} disabled={loading}>
                                    <i className="bi bi-arrow-left me-2" />
                                    Volver al buzón
                                </Button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
}
