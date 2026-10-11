import React from "react";
import {
    X,
    ExternalLink,
    Download,
    FileText,
    CheckCircle2,
    RefreshCw,
    Maximize2,
    BookOpen,
    User,
    Check
} from "lucide-react";

export default function PdfPreviewModal({
    isOpen,
    onClose,
    pdfBlobUrl,
    record,
    filename = "RecordX-Record.pdf",
    onDownload,
    isLoading = false
}) {
    if (!isOpen) return null;

    const handleOpenInNewWindow = (e) => {
        if (e) e.preventDefault();
        if (pdfBlobUrl) {
            window.open(pdfBlobUrl, "_blank", "noopener,noreferrer");
        }
    };

    return (
        <div className="pdf-modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
            <div className="pdf-modal-container" onClick={(e) => e.stopPropagation()}>
                {/* Modal Top Bar */}
                <div className="pdf-modal-header">
                    <div className="pdf-modal-header-left">
                        <div className="pdf-icon-badge">
                            <FileText size={20} />
                        </div>
                        <div>
                            <div className="pdf-modal-title-row">
                                <h3>Official Laboratory Record — Browser Preview</h3>
                                <span className="pdf-preview-live-tag">
                                    <span className="live-dot"></span> Live PDF Preview
                                </span>
                            </div>
                            <div className="pdf-modal-meta-chips">
                                {record?.subject?.subjectCode && (
                                    <span className="pdf-meta-chip code">
                                        <BookOpen size={11} />
                                        {record.subject.subjectCode}
                                    </span>
                                )}
                                {record?.student?.registerNumber && (
                                    <span className="pdf-meta-chip">
                                        Reg: {record.student.registerNumber}
                                    </span>
                                )}
                                {record?.student?.studentName && (
                                    <span className="pdf-meta-chip">
                                        <User size={11} />
                                        {record.student.studentName}
                                    </span>
                                )}
                                <span className="pdf-meta-chip count">
                                    {record?.experiments?.length || 0} Experiments
                                </span>
                            </div>
                        </div>
                    </div>

                    <div className="pdf-modal-header-actions">
                        <button
                            type="button"
                            onClick={handleOpenInNewWindow}
                            className="btn btn-outline btn-sm btn-open-tab"
                            title="Open this PDF in a separate full browser window or tab"
                        >
                            <ExternalLink size={14} />
                            <span>Open in New Window</span>
                        </button>

                        {onDownload && (
                            <button
                                type="button"
                                className="btn btn-primary btn-sm btn-modal-download"
                                onClick={onDownload}
                                title="Download the finalized PDF to your computer"
                            >
                                <Download size={14} />
                                <span>Download PDF</span>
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
                    {isLoading ? (
                        <div className="pdf-modal-loading">
                            <RefreshCw className="animate-spin text-primary" size={36} />
                            <p>Generating high-fidelity PDF preview in browser...</p>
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

                {/* Modal Footer */}
                <div className="pdf-modal-footer">
                    <div className="pdf-footer-note">
                        <CheckCircle2 size={15} className="text-success" />
                        <span>
                            Official academic format with college banner, indexed experiments, QR codes, and student declaration.
                        </span>
                    </div>
                    <div className="pdf-footer-actions">
                        <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={handleOpenInNewWindow}
                            title="Open in a separate browser tab"
                        >
                            <ExternalLink size={13} />
                            <span>Full Window</span>
                        </button>
                        <button type="button" className="btn btn-primary btn-sm" onClick={onClose}>
                            Close Preview
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
