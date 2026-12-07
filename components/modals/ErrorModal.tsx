"use client";

import { ModalBasicProps } from "@/lib/definitions";
import { Button, Modal } from "react-bootstrap";

function ErrorModal({ show, onHide, string }: ModalBasicProps) {
  return (
    <Modal
      show={show}
      onHide={onHide}
      keyboard={false}
      backdrop="static"
      centered
      style={{ zIndex: 3090 }}
      backdropClassName="error-modal-backdrop"
    >
      <Modal.Body>
        <Modal.Title>
          <i className="bi bi-exclamation-triangle text-warning me-2"></i>
          Error
        </Modal.Title>
        {/* pre-line: respeta los saltos de línea (lista de campos con error) */}
        <p className="px-3 py-2" style={{ whiteSpace: "pre-line" }}>{string}</p>
        <Button onClick={onHide}>Cerrar</Button>
      </Modal.Body>
    </Modal>
  );
}

export default ErrorModal;