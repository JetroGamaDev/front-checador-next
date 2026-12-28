"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Card, Col, Container, Form, InputGroup, Nav, Pagination, Row } from "react-bootstrap";
import { formatCreatedAt, formatDateMx } from "@/lib/helpers";
import { IAbsenceActRow, TActKind, TAbsenceActScope } from "@/lib/absenceActs/interface";
import ConditionalRender from "../ConditionalRender";
import Loading from "../LoadingSpinner";
import OverLay from "../templates/OverLay";
import ListView from "../templates/ListView";
import GenericSearchInput from "../employee/GenericSearchInput";
import { ACT_STATUS_OPTIONS, ActResultBadge, ActStatusBadge } from "./ActShared";

type FeedbackState = "loading" | null;

const SCOPES: { value: TAbsenceActScope; label: string; icon: string }[] = [
    { value: "pending", label: "Por firmar", icon: "bi-pen" },
    { value: "involved", label: "Donde participo", icon: "bi-people" },
    { value: "created", label: "Creadas por mí", icon: "bi-person-check" },
    { value: "all", label: "Todas", icon: "bi-collection" },
];

const MAX_VISIBLE = 5;

export default function AbsenceActsTableClient({
    rows,
    total,
    page,
    limit,
    scope,
    search = "",
    status = "",
    canSeeAll,
    canSeeCreated,
    myId,
    errorMessage = "",
    kind = "absence",
}: {
    rows: IAbsenceActRow[];
    total: number;
    page: number;
    limit: number;
    scope: TAbsenceActScope;
    search?: string;
    status?: string;
    // "Todas": con el permiso de ver actas de ese tipo (ver_actas_inasistencia / ver_actas_penalizacion), y si el back no responde 400/403
    canSeeAll: boolean;
    // "Creadas por mí": con el permiso de generar actas de ese tipo (generar_acta_inasistencia / generar_acta_penalizacion)
    canSeeCreated: boolean;
    // Empleado de la sesión (para el filtro de testigos de "Donde participo")
    myId: number;
    errorMessage?: string;
    // "penalty": buzón de actas de penalización (/app/penaltyActs), sin determinación
    kind?: TActKind;
}) {
    const isPenalty = kind === "penalty";
    const basePath = isPenalty ? "/app/penaltyActs" : "/app/absenceActs";
    // El acta de penalización no pasa por audiencia
    const statusOptions = isPenalty ? ACT_STATUS_OPTIONS.filter((o) => o.value !== "EN_AUDIENCIA") : ACT_STATUS_OPTIONS;
    const router = useRouter();
    const sp = useSearchParams();
    const searchParamsString = sp.toString();
    const currentSearch = sp.get("search") ?? "";
    const [feedback, setFeedback] = useState<FeedbackState>(null);
    const [feedbackMsg, setFeedbackMsg] = useState("");

    // "Donde participo": sin las actas donde la sesión solo es testigo (el testigo la ve en "Por firmar"
    // mientras le falta firmar y, ya firmada, le desaparece). Lo filtra el back con excludeWitness; este
    // filtro es por si el back todavía no trae ese cambio (no hace nada si el back ya filtró).
    const notOnlyWitness = (row: IAbsenceActRow) =>
        (row.signatures ?? []).some((s) => Number(s.idSignatory) === myId && !s.key.startsWith("WITNESS_"));
    const visibleRows = scope === "involved" ? rows.filter(notOnlyWitness) : rows;
    // El contador no cuenta las que se ocultaron
    const shownTotal = Math.max(total - (rows.length - visibleRows.length), 0);

    const totalPages = Math.max(Math.ceil(total / limit), 1);
    const scopes = SCOPES.filter((s) => {
        if (s.value === "created") return canSeeCreated;
        if (s.value === "all") return canSeeAll;
        return true;
    });
    const filtered = !!search || !!status;

    useEffect(() => {
        setFeedback(null);
        setFeedbackMsg("");
    }, [searchParamsString]);

    const visiblePages = useMemo(() => {
        if (totalPages <= MAX_VISIBLE) return Array.from({ length: totalPages }, (_, i) => i + 1);
        let start = Math.max(1, page - Math.floor(MAX_VISIBLE / 2));
        let end = start + MAX_VISIBLE - 1;
        if (end > totalPages) {
            end = totalPages;
            start = end - MAX_VISIBLE + 1;
        }
        return Array.from({ length: end - start + 1 }, (_, i) => start + i);
    }, [page, totalPages]);

    const pushParams = useCallback(
        (changes: Record<string, string>, message = "Cargando...") => {
            const params = new URLSearchParams(searchParamsString);
            params.set("view_type", "list");
            params.set("id", "null");
            params.set("limit", String(limit));
            Object.entries(changes).forEach(([key, value]) => {
                if (value) params.set(key, value);
                else params.delete(key);
            });
            setFeedback("loading");
            setFeedbackMsg(message);
            router.push(`${basePath}?${params.toString()}`);
        },
        [searchParamsString, limit, router, basePath]
    );

    const handleSearch = useCallback(
        (value: string) => {
            if (value === currentSearch) return;
            pushParams({ search: value, page: "1" }, "Buscando...");
        },
        [currentSearch, pushParams]
    );

    const openAct = (id: number) => {
        setFeedback("loading");
        setFeedbackMsg("Abriendo acta...");
        router.push(`${basePath}?view_type=form&id=${id}`);
    };

    const signedCount = (row: IAbsenceActRow) => (row.signatures ?? []).filter((s) => s.signed).length;

    return (
        <>
            <ConditionalRender cond={feedback === "loading"}>
                <Loading message={feedbackMsg} />
            </ConditionalRender>

            <Container className="py-3" style={{ maxWidth: "1600px" }}>
                <div className="d-flex justify-content-between align-items-center mb-4 mt-4">
                    <div>
                        <h1 className="mb-0">{isPenalty ? "Actas de penalización" : "Actas de inasistencia"}</h1>
                        <span className="text-muted">
                            {shownTotal} registro{shownTotal !== 1 ? "s" : ""}
                        </span>
                    </div>
                </div>

                <Card className="rounded-4 shadow-sm">
                    <Card.Body className="p-3 p-md-5">
                        {/* FILTROS (arriba de las pestañas, igual que en la app) */}
                        <Row className="mb-4 g-3">
                            <Col xs={12} md={7}>
                                <Card className="border rounded-4 h-100">
                                    <Card.Body className="p-3">
                                        <div className="d-flex align-items-center gap-2 mb-3">
                                            <i className="bi bi-person text-primary" />
                                            <span className="fw-semibold small">Filtrar por empleado</span>
                                        </div>
                                        <InputGroup>
                                            <InputGroup.Text className="bg-body-tertiary text-body-secondary">
                                                <i className="bi bi-search" />
                                            </InputGroup.Text>
                                            <GenericSearchInput
                                                initialValue={search}
                                                onSearch={handleSearch}
                                                placeholder="Buscar por nombre o apellido..."
                                            />
                                        </InputGroup>
                                    </Card.Body>
                                </Card>
                            </Col>
                            <Col xs={12} md={5}>
                                <Card className="border rounded-4 h-100">
                                    <Card.Body className="p-3">
                                        <div className="d-flex align-items-center gap-2 mb-3">
                                            <i className="bi bi-funnel text-primary" />
                                            <span className="fw-semibold small">Filtrar por estatus</span>
                                        </div>
                                        <Form.Select
                                            className="shadow-sm border-1 border-secondary"
                                            value={status}
                                            onChange={(e) => pushParams({ status: e.target.value, page: "1" })}
                                        >
                                            <option value="">Todos los estatus</option>
                                            {statusOptions.map((o) => (
                                                <option key={o.value} value={o.value}>
                                                    {o.label}
                                                </option>
                                            ))}
                                        </Form.Select>
                                    </Card.Body>
                                </Card>
                            </Col>
                        </Row>

                        {/* PESTAÑAS, justo arriba de la tabla, en un solo renglón.
                            En pantallas chicas solo queda el ícono y el nombre sale en el tooltip */}
                        <Nav variant="pills" className="mb-4 gap-2 flex-nowrap" activeKey={scope}>
                            {scopes.map((s) => (
                                <Nav.Item key={s.value}>
                                    <OverLay placement="top" string={s.label}>
                                        <Nav.Link
                                            eventKey={s.value}
                                            role="tab"
                                            aria-label={s.label}
                                            className="fw-semibold border text-nowrap"
                                            onClick={() => {
                                                if (s.value !== scope) pushParams({ scope: s.value, page: "1" });
                                            }}
                                        >
                                            <i className={`bi ${s.icon}`} />
                                            <span className="d-none d-md-inline ms-2">{s.label}</span>
                                        </Nav.Link>
                                    </OverLay>
                                </Nav.Item>
                            ))}
                        </Nav>

                        <ListView>
                            <ListView.Body>
                                <div className="table-responsive rounded-3 border overflow-auto">
                                    <table className="table table-hover align-middle mb-0">
                                        <thead className="table-dark border-secondary">
                                            <tr>
                                                <th className="fw-bold">Empleado</th>
                                                <th className="fw-bold text-center">Día de la falta</th>
                                                <th className="fw-bold text-center">Estatus</th>
                                                <th className="fw-bold text-center">Firmas</th>
                                                <th className="fw-bold text-center">{isPenalty ? "Día de suspensión" : "Determinación"}</th>
                                                <th className="fw-bold">Creada por</th>
                                                <th className="fw-bold text-center">Acciones</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            <ConditionalRender cond={visibleRows.length === 0}>
                                                <tr>
                                                    <td colSpan={7} className="text-center py-5 text-muted">
                                                        <i
                                                            className={`bi ${errorMessage ? "bi-exclamation-circle" : filtered ? "bi-clipboard-x" : "bi-inbox"} d-block mb-2`}
                                                            style={{ fontSize: "2.5rem" }}
                                                        />
                                                        <span className="fw-semibold">
                                                            {errorMessage ||
                                                                (filtered
                                                                    ? "No se encontraron actas con los filtros aplicados"
                                                                    : scope === "pending"
                                                                        ? "No tienes actas pendientes de firma"
                                                                        : "No hay actas en esta pestaña")}
                                                        </span>
                                                    </td>
                                                </tr>
                                            </ConditionalRender>

                                            {visibleRows.map((row) => (
                                                <tr
                                                    key={row.id}
                                                    role="button"
                                                    className={row.waitingForMe ? "table-warning" : ""}
                                                    onClick={() => openAct(row.id)}
                                                >
                                                    <td>
                                                        <div className="fw-semibold text-uppercase">{row.employeeName || "—"}</div>
                                                        <div className="small text-muted text-uppercase">{row.employeePosition || ""}</div>
                                                        <ConditionalRender cond={row.waitingForMe === true}>
                                                            <span className="badge rounded-pill px-2 py-1 mt-1 fw-semibold bg-warning-subtle text-warning-emphasis border border-warning-subtle">
                                                                <i className="bi bi-pen me-1" />
                                                                Espera tu firma
                                                            </span>
                                                        </ConditionalRender>
                                                    </td>
                                                    <td className="text-center">{formatCreatedAt(row.absenceDate ?? undefined)}</td>
                                                    <td className="text-center">
                                                        <ActStatusBadge status={row.status} />
                                                    </td>
                                                    <td className="text-center">
                                                        <OverLay
                                                            placement="top"
                                                            string={
                                                                (row.signatures ?? [])
                                                                    .map((s) => `${s.label}: ${s.signed ? "firmado" : "pendiente"}`)
                                                                    .join(" · ") || "Sin firmas"
                                                            }
                                                        >
                                                            <span className="badge rounded-pill px-3 py-2 fw-semibold bg-info-subtle text-info-emphasis border border-info-subtle">
                                                                {signedCount(row)} de {(row.signatures ?? []).length}
                                                            </span>
                                                        </OverLay>
                                                    </td>
                                                    <td className="text-center">
                                                        {isPenalty
                                                            ? (row.suspensionDates ?? []).map((d) => formatCreatedAt(d ?? undefined)).join(", ") || "—"
                                                            : <ActResultBadge result={row.determination?.result} />}
                                                    </td>
                                                    <td>
                                                        <div className="text-uppercase small fw-semibold">{row.createdBy?.name || "—"}</div>
                                                        <div className="small text-muted">{formatDateMx(row.createdAt ?? undefined)}</div>
                                                    </td>
                                                    <td className="text-center">
                                                        <a
                                                            href={`${basePath}?view_type=form&id=${row.id}`}
                                                            className="btn btn-sm btn-info"
                                                            onClick={(e) => {
                                                                e.preventDefault();
                                                                e.stopPropagation();
                                                                openAct(row.id);
                                                            }}
                                                        >
                                                            Ver
                                                        </a>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>

                                <div className="d-flex justify-content-between align-items-center mt-4 flex-wrap gap-2">
                                    <small className="text-muted">
                                        Página {page} de {totalPages}
                                    </small>

                                    <ConditionalRender cond={totalPages > 1}>
                                        <Pagination size="sm" className="m-0">
                                            <Pagination.Prev disabled={page <= 1} onClick={() => pushParams({ page: String(page - 1) })}>
                                                Anterior
                                            </Pagination.Prev>
                                            <ConditionalRender cond={visiblePages[0] > 1}>
                                                <Pagination.Item onClick={() => pushParams({ page: "1" })}>1</Pagination.Item>
                                                <ConditionalRender cond={visiblePages[0] > 2}>
                                                    <Pagination.Ellipsis disabled />
                                                </ConditionalRender>
                                            </ConditionalRender>
                                            {visiblePages.map((num) => (
                                                <Pagination.Item key={num} active={num === page} onClick={() => pushParams({ page: String(num) })}>
                                                    {num}
                                                </Pagination.Item>
                                            ))}
                                            <ConditionalRender cond={visiblePages[visiblePages.length - 1] < totalPages}>
                                                <ConditionalRender cond={visiblePages[visiblePages.length - 1] < totalPages - 1}>
                                                    <Pagination.Ellipsis disabled />
                                                </ConditionalRender>
                                                <Pagination.Item onClick={() => pushParams({ page: String(totalPages) })}>{totalPages}</Pagination.Item>
                                            </ConditionalRender>
                                            <Pagination.Next disabled={page >= totalPages} onClick={() => pushParams({ page: String(page + 1) })}>
                                                Siguiente
                                            </Pagination.Next>
                                        </Pagination>
                                    </ConditionalRender>
                                </div>
                            </ListView.Body>
                        </ListView>
                    </Card.Body>
                </Card>
            </Container>
        </>
    );
}
