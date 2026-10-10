import React from "react";
import { X, ExternalLink, Download, FileText, CheckCircle2 } from "lucide-react";

export default function PdfPreviewModal({
    isOpen,
    onClose,
    pdfBlobUrl,
    filename = "RecordX-Record.pdf",
    onDownload
}) {
    if (!isOpen || !pdfBlobUrl) return null;

    return (
        <div className="pdf-modal-backdrop" onClick={onClose}>
            <div className="pdf-modal-container" onClick={(e) => e.stopPropagation()}>
                {/* Modal Top Bar */}
                <div className="pdf-modal-header">
                    <div className="pdf-modal-header-left">
                        <div className="pdf-icon-badge">
                            <FileText size={18} />
                        </div>
                        <div>
                            <h3>Official Laboratory Record — Live PDF Preview</h3>
                            <p>Interactive on-screen preview generated without downloading</p>
                        </div>
                    </div>

                    <div className="pdf-modal-header-actions">
                        <a
                            href={pdfBlobUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn btn-outline btn-sm"
                            title="Open in separate tab"
                        >
                            <ExternalLink size={14} />
                            <span>Open Tab</span>
                        </a>

                        {onDownload && (
                            <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                onClick={onDownload}
                                title="Download PDF to computer"
                            >
                                <Download size={14} />
                                <span>Download</span>
                            </button>
                        )}

                        <button
                            type="button"
                            className="btn-modal-close"
                            onClick={onClose}
                            title="Close preview"
                            aria-label="Close PDF preview"
                        >
                            <X size={18} />
                        </button>
                    </div>
                </div>

                {/* PDF Viewer Frame */}
                <div className="pdf-modal-body">
                    <iframe
                        src={`${pdfBlobUrl}#toolbar=1&navpanes=0&scrollbar=1`}
                        className="pdf-preview-iframe"
                        title="Laboratory Record PDF Preview"
                    />
                </div>

                {/* Modal Footer */}
                <div className="pdf-modal-footer">
                    <div className="pdf-footer-note">
                        <CheckCircle2 size={14} className="text-success" />
                        <span>This preview shows the exact official layout including college banner, QR codes, and student declaration.</span>
                    </div>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
                        Close Preview
                    </button>
                </div>
            </div>
        </div>
    );
}
