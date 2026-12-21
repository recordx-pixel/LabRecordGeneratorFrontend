import React, { useEffect } from "react";
import {
    X,
    ExternalLink,
    Download,
    FileText,
    CheckCircle2,
    RefreshCw
} from "lucide-react";

export default function PdfPreviewModal({
    isOpen,
    onClose,
    pdfBlobUrl,
    record,
    onDownload,
    isLoading = false
}) {
    useEffect(() => {
        if (!isOpen) return;
        const onKeyDown = (e) => {
            if (e.key === "Escape") onClose();
        };
        document.addEventListener("keydown", onKeyDown);
        return () => document.removeEventListener("keydown", onKeyDown);
    }, [isOpen, onClose]);

    if (!isOpen) return null;

    const handleOpenInNewWindow = () => {
        if (pdfBlobUrl) {
            window.open(pdfBlobUrl, "_blank", "noopener,noreferrer");
        }
    };

    return (
        <div
            className="pdf-modal-backdrop"
            onClick={onClose}
            role="dialog"
            aria-modal="true"
            aria-labelledby="pdf-modal-title"
        >
            <div className="pdf-modal-container" onClick={(e) => e.stopPropagation()}>
                <div className="pdf-modal-header">
                    <div className="pdf-modal-header-left">
                        <div className="pdf-icon-badge" aria-hidden="true">
                            <FileText size={18} />
                        </div>
                        <div>
                            <h3 id="pdf-modal-title">Laboratory Record PDF Preview</h3>
                            <div className="pdf-modal-meta-chips">
                                {record?.subject?.subjectCode && (
                                    <span className="pdf-meta-chip">{record.subject.subjectCode}</span>
                                )}
                                {record?.student?.registerNumber && (
                                    <span className="pdf-meta-chip tabular-nums">
                                        {record.student.registerNumber}
                                    </span>
                                )}
                                {record?.student?.studentName && (
                                    <span className="pdf-meta-chip">{record.student.studentName}</span>
                                )}
                                <span className="pdf-meta-chip tabular-nums">
                                    {record?.experiments?.length || 0} experiments
                                </span>
                            </div>
                        </div>
                    </div>

                    <div className="pdf-modal-header-actions">
                        <button
                            type="button"
                            onClick={handleOpenInNewWindow}
                            className="btn btn-secondary btn-sm"
                            disabled={!pdfBlobUrl}
                        >
                            <ExternalLink size={14} />
                            <span>Open tab</span>
                        </button>

                        {onDownload && (
                            <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                onClick={onDownload}
                            >
                                <Download size={14} />
                                <span>Download PDF</span>
                            </button>
                        )}

                        <button
                            type="button"
                            className="modal-close"
                            onClick={onClose}
                            aria-label="Close PDF preview"
                        >
                            <X size={18} />
                        </button>
                    </div>
                </div>

                <div className="pdf-modal-body">
                    {isLoading ? (
                        <div className="pdf-modal-loading">
                            <RefreshCw className="animate-spin" size={28} />
                            <p>Preparing PDF preview...</p>
                        </div>
                    ) : pdfBlobUrl ? (
                        <iframe
                            src={`${pdfBlobUrl}#toolbar=1&navpanes=0&scrollbar=1`}
                            className="pdf-preview-iframe"
                            title="Laboratory Record PDF Preview"
                        />
                    ) : (
                        <div className="pdf-modal-loading">
                            <p>Unable to load PDF preview.</p>
                        </div>
                    )}
                </div>

                <div className="pdf-modal-footer">
                    <div className="pdf-footer-note">
                        <CheckCircle2 size={14} className="text-success" />
                        <span>Formatted with institutional header, experiment index, and declaration.</span>
                    </div>
                    <div className="pdf-footer-actions">
                        <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
                            Close
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
