"use client";
import { fetchOvertimePDF } from "@/app/actions/overtime-actions";
import { useModals } from "@/context/ModalContext";
import { useState } from "react";
import { Modal } from "react-bootstrap";

interface OvertimePDFDownloadProps {
  show: boolean;
  onHide: () => void;
  id: string | null;
}

// Mismo visor que los formatos de permisos y vacaciones: pide el PDF al abrir el modal
function OvertimePDFDownload({ show, onHide, id }: OvertimePDFDownloadProps) {
  const { modalError } = useModals();

  const [pdfBase64Url, setPdfBase64Url] = useState<string | undefined>(undefined);

  const fetchPDF = async () => {
    const res = await fetchOvertimePDF({ id });

    if (!res.success) {
      onHide();
      return modalError(res.message);
    }

    setPdfBase64Url(res.data);
  };

  return (
    <Modal show={show} onHide={onHide} size="xl" centered onEntered={fetchPDF}>
      <Modal.Body style={{ padding: 0, height: "90vh" }}>
        <iframe src={pdfBase64Url} width="100%" height="100%" title="Solicitud de horas extras" />
      </Modal.Body>
    </Modal>
  );
}

export default OvertimePDFDownload;
