"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Button, Card, Col } from "react-bootstrap";
import { getAbsenceActSignature } from "@/app/actions/absenceActs-actions";
import { getPenaltyActSignature } from "@/app/actions/penaltyActs-actions";
import { formatDateHours } from "@/lib/helpers";
import { IAbsenceActSignature, TActKind } from "@/lib/absenceActs/interface";
import ConditionalRender from "../ConditionalRender";

const BADGE = "badge rounded-pill px-3 py-2 fw-semibold border";

// Recuadro de una casilla del acta. Se puede firmar si la casilla es de la sesión (mySlots)
// o si quien creó el acta firma por esa persona (hostSlots); si no, es solo lectura.
export default function ActSignatureBox({
    actId,
    slot,
    refused = false,
    canSign = false,
    host = false,
    onSign,
    kind = "absence",
}: {
    actId: number;
    slot: IAbsenceActSignature;
    // Casilla EMPLOYEE cuando el trabajador se negó a firmar
    refused?: boolean;
    canSign?: boolean;
    host?: boolean;
    onSign?: () => void;
    // "penalty": la casilla es de un acta de penalización
    kind?: TActKind;
}) {
    const [imgUrl, setImgUrl] = useState<string | null>(null);

    useEffect(() => {
        if (!slot.signed || refused) {
            setImgUrl(null);
            return;
        }
        let active = true;
        (kind === "penalty" ? getPenaltyActSignature : getAbsenceActSignature)({ id: actId, slotKey: slot.key })
            .then((res) => {
                if (active) setImgUrl(res.success && res.data ? res.data : null);
            })
            .catch(() => {
                if (active) setImgUrl(null);
            });
        return () => {
            active = false;
        };
    }, [actId, slot.key, slot.signed, slot.dateSigner, refused, kind]);

    const badge = refused
        ? { text: "Se negó a firmar", className: `${BADGE} bg-secondary-subtle text-secondary-emphasis border-secondary-subtle` }
        : slot.signed
            ? { text: "Firmado", className: `${BADGE} bg-success-subtle text-success-emphasis border-success-subtle` }
            : { text: "Pendiente", className: `${BADGE} bg-warning-subtle text-warning-emphasis border-warning-subtle` };

    return (
        <Col xs={12} md={6} xl={4}>
            <Card className="border rounded-4 h-100 overflow-hidden">
                <Card.Header className="d-flex flex-wrap align-items-center justify-content-between gap-2 py-2">
                    <span className="h6 fw-bold mb-0 text-uppercase text-break">{slot.label}</span>
                    <span className={badge.className} style={{ fontSize: "0.7rem" }}>
                        {badge.text}
                    </span>
                </Card.Header>

                <Card.Body className="d-flex flex-column justify-content-center align-items-center text-center gap-2" style={{ minHeight: 170 }}>
                    <ConditionalRender cond={refused}>
                        <i className="bi bi-x-octagon text-secondary" style={{ fontSize: "2rem" }} />
                        <span className="text-muted fw-semibold">Se negó a firmar</span>
                    </ConditionalRender>

                    <ConditionalRender cond={!refused && slot.signed}>
                        {/* Fondo blanco fijo: la firma es tinta negra sobre blanco, también en modo oscuro */}
                        <div className="bg-white rounded-3 border w-100 d-flex justify-content-center align-items-center p-2" style={{ minHeight: 130 }}>
                            <ConditionalRender cond={!!imgUrl}>
                                <Image
                                    unoptimized
                                    src={imgUrl ?? "/image/avatar_default.svg"}
                                    alt={`Firma de ${slot.name ?? slot.label}`}
                                    width={300}
                                    height={130}
                                    style={{ width: "100%", maxWidth: 300, height: "auto", maxHeight: 130, objectFit: "contain" }}
                                />
                            </ConditionalRender>
                            <ConditionalRender cond={!imgUrl}>
                                <i className="bi bi-pen text-secondary" style={{ fontSize: "1.8rem" }} />
                            </ConditionalRender>
                        </div>
                        <ConditionalRender cond={!!slot.dateSigner}>
                            <span className="small text-muted">{formatDateHours(slot.dateSigner ?? undefined)}</span>
                        </ConditionalRender>
                        <ConditionalRender cond={slot.withCredentials === true}>
                            <span className="small text-muted">
                                <i className="bi bi-shield-check me-1" />
                                Validada con número de checador y contraseña
                            </span>
                        </ConditionalRender>
                    </ConditionalRender>

                    <ConditionalRender cond={!refused && !slot.signed}>
                        <i className="bi bi-hourglass-split text-warning" style={{ fontSize: "2rem" }} />
                        <span className="text-muted small">Esperando firma</span>
                        <ConditionalRender cond={canSign}>
                            <Button variant="success" className="fw-semibold mt-1 btn-needs-signature" onClick={onSign}>
                                <i className="bi bi-pen me-2" />
                                {host ? "Firmar en presencia" : "Firmar"}
                            </Button>
                        </ConditionalRender>
                    </ConditionalRender>
                </Card.Body>

                <Card.Footer className="text-center">
                    <div className="fw-semibold text-uppercase small text-break">{slot.name || "Sin asignar"}</div>
                    <ConditionalRender cond={!!slot.position}>
                        <div className="text-muted text-uppercase small text-break">{slot.position}</div>
                    </ConditionalRender>
                </Card.Footer>
            </Card>
        </Col>
    );
}
