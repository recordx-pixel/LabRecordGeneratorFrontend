import React, { useEffect, useState } from "react";
import {
    X,
    ExternalLink,
    Download,
    FileText,
    CheckCircle2,
    RefreshCw,
    Printer,
    Monitor
} from "lucide-react";
import { generateQrCodes } from "../services/api";
import useDialogFocus from "../utils/useDialogFocus";

export default function PdfPreviewModal({
    isOpen,
    onClose,
    pdfBlobUrl,
    record,
    onDownload,
    isLoading = false
}) {
    const [activeView, setActiveView] = useState("browser"); // "browser" | "pdf"
    const [qrCodes, setQrCodes] = useState({});
    const [qrLoading, setQrLoading] = useState(false);
    const dialogRef = useDialogFocus(isOpen, onClose);

    const experimentsKey = (Array.isArray(record?.experiments) ? record.experiments : [])
        .map((exp) => String(exp?.githubUrl || "").trim())
        .filter((u) => /^https?:\/\//i.test(u))
        .join("\n");

    useEffect(() => {
        if (!isOpen || !experimentsKey) {
            return;
        }

        let cancelled = false;
        const urls = [...new Set(experimentsKey.split("\n").filter(Boolean))];
        setQrLoading(true);

        generateQrCodes(urls)
            .then((map) => {
                if (!cancelled) {
                    setQrCodes(map || {});
                }
            })
            .catch(() => {
                if (!cancelled) {
                    setQrCodes({});
                }
            })
            .finally(() => {
                if (!cancelled) {
                    setQrLoading(false);
                }
            });

        return () => {
            cancelled = true;
        };
    }, [isOpen, experimentsKey]);

    if (!isOpen) return null;

    const experiments = Array.isArray(record?.experiments) ? record.experiments : [];
    const subjectCode = record?.subject?.subjectCode || "";
    const subjectName = record?.subject?.subjectName || "";
    const subjectTitle =
        subjectCode && subjectName
            ? `${subjectCode}-${subjectName}`
            : subjectCode || subjectName || "Subject";
    const declarationDate = record?.declaration?.date || "";

    const handleOpenInNewWindow = () => {
        if (pdfBlobUrl) {
            window.open(pdfBlobUrl, "_blank", "noopener,noreferrer");
        }
    };

    const handlePrintBrowserView = () => {
        setActiveView("browser");
        setTimeout(() => {
            window.print();
        }, 60);
    };

    return (
        <div
            className="pdf-modal-backdrop"
            onClick={onClose}
            role="dialog"
            aria-modal="true"
            aria-labelledby="pdf-modal-title"
        >
            <div
                ref={dialogRef}
                tabIndex={-1}
                className="pdf-modal-container"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="pdf-modal-header">
                    <div className="pdf-modal-header-left">
                        <div className="pdf-icon-badge" aria-hidden="true">
                            <FileText size={18} />
                        </div>
                        <div>
                            <h3 id="pdf-modal-title">Laboratory Record Preview</h3>
                            <div className="pdf-modal-meta-chips">
                                {subjectCode && (
                                    <span className="pdf-meta-chip">{subjectCode}</span>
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
                                    {experiments.length} experiments
                                </span>
                            </div>
                        </div>
                    </div>

                    <div className="pdf-modal-header-actions">
                        <div className="pdf-view-switch" role="tablist" aria-label="Preview render mode">
                            <button
                                type="button"
                                role="tab"
                                aria-selected={activeView === "browser"}
                                className={`pdf-view-tab ${activeView === "browser" ? "active" : ""}`}
                                onClick={() => setActiveView("browser")}
                            >
                                <Monitor size={13} />
                                <span>Browser</span>
                            </button>
                            <button
                                type="button"
                                role="tab"
                                aria-selected={activeView === "pdf"}
                                className={`pdf-view-tab ${activeView === "pdf" ? "active" : ""}`}
                                onClick={() => setActiveView("pdf")}
                            >
                                <FileText size={13} />
                                <span>PDF</span>
                            </button>
                        </div>

                        <button
                            type="button"
                            onClick={handlePrintBrowserView}
                            className="btn btn-secondary btn-sm"
                            title="Print or save as PDF directly from browser"
                        >
                            <Printer size={14} />
                            <span>Print</span>
                        </button>

                        <button
                            type="button"
                            onClick={handleOpenInNewWindow}
                            className="btn btn-secondary btn-sm"
                            disabled={!pdfBlobUrl}
                            title={isLoading ? "Compiling PDF..." : "Open compiled PDF in a new tab"}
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
                            aria-label="Close record preview"
                        >
                            <X size={18} />
                        </button>
                    </div>
                </div>

                <div className="pdf-modal-body">
                    {activeView === "browser" ? (
                        <div className="pdf-browser-sheet-wrap">
                            {/* Layout mirrors server/src/services/pdfService.js (A4 Saveetha format) */}
                            <article className="pdf-browser-sheet sec-pdf-sheet">
                                <header className="sec-pdf-header">
                                    <img
                                        src="/sec_header.png"
                                        alt="Saveetha Engineering College"
                                        className="sec-pdf-banner"
                                    />
                                    <h2 className="sec-pdf-subject">{subjectTitle}</h2>
                                    <p className="sec-pdf-subtitle">Table of content</p>
                                </header>

                                <div className="sec-pdf-table-wrap">
                                    <table className="sec-pdf-table">
                                        <thead>
                                            <tr>
                                                <th style={{ width: "6%" }}>Exp</th>
                                                <th style={{ width: "11.3%" }}>Date</th>
                                                <th style={{ width: "52.6%" }}>Name of The Experiment</th>
                                                <th style={{ width: "12.8%" }}>QR Code</th>
                                                <th style={{ width: "7.6%" }}>Mark</th>
                                                <th style={{ width: "9.7%" }}>Sign</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {experiments.length === 0 ? (
                                                <tr>
                                                    <td colSpan={6} className="sec-pdf-empty">
                                                        No experiments added yet.
                                                    </td>
                                                </tr>
                                            ) : (
                                                experiments.map((exp, idx) => {
                                                    const expNo =
                                                        exp.experimentNumber !== undefined &&
                                                        exp.experimentNumber !== null &&
                                                        exp.experimentNumber !== ""
                                                            ? String(exp.experimentNumber).padStart(2, "0")
                                                            : String(idx + 1).padStart(2, "0");

                                                    return (
                                                        <tr key={idx}>
                                                            <td className="sec-pdf-center">{expNo}</td>
                                                            <td className="sec-pdf-center">{exp.date || ""}</td>
                                                            <td className="sec-pdf-exp-cell">
                                                                <div className="sec-pdf-exp-title">
                                                                    {exp.experimentTitle || ""}
                                                                </div>
                                                                {exp.githubUrl && (
                                                                    <a
                                                                        href={exp.githubUrl}
                                                                        target="_blank"
                                                                        rel="noopener noreferrer"
                                                                        className="sec-pdf-exp-link"
                                                                    >
                                                                        {exp.githubUrl}
                                                                    </a>
                                                                )}
                                                            </td>
                                                            <td className="sec-pdf-center">
                                                                {exp.githubUrl ? (
                                                                    qrCodes[exp.githubUrl.trim()] ? (
                                                                        <img
                                                                            src={qrCodes[exp.githubUrl.trim()]}
                                                                            alt={`QR code for experiment ${expNo}`}
                                                                            className="sec-pdf-qr-img"
                                                                        />
                                                                    ) : (
                                                                        <span className="sec-pdf-qr-placeholder">
                                                                            <RefreshCw
                                                                                size={16}
                                                                                className={qrLoading ? "animate-spin" : ""}
                                                                                aria-hidden="true"
                                                                            />
                                                                        </span>
                                                                    )
                                                                ) : null}
                                                            </td>
                                                            <td className="sec-pdf-center">
                                                                {exp.mark !== undefined && exp.mark !== null
                                                                    ? String(exp.mark)
                                                                    : ""}
                                                            </td>
                                                            <td className="sec-pdf-center" />
                                                        </tr>
                                                    );
                                                })
                                            )}
                                        </tbody>
                                    </table>
                                </div>

                                <footer className="sec-pdf-declaration">
                                    <p className="sec-pdf-decl-statement">
                                        I confirm that the experiments and GitHub links provided are entirely my own work.
                                    </p>
                                    <div className="sec-pdf-decl-grid">
                                        <span>Name : {record?.student?.studentName || ""}</span>
                                        <span>Register Number : {record?.student?.registerNumber || ""}</span>
                                        <span>{declarationDate ? `Date : ${declarationDate}` : "Date :"}</span>
                                        <span>Learner&apos;s Signature :</span>
                                    </div>
                                </footer>
                            </article>
                        </div>
                    ) : isLoading ? (
                        <div className="pdf-modal-loading">
                            <RefreshCw className="animate-spin" size={28} />
                            <p>Compiling official PDF file...</p>
                        </div>
                    ) : pdfBlobUrl ? (
                        <iframe
                            src={`${pdfBlobUrl}#toolbar=1&navpanes=0&scrollbar=1`}
                            className="pdf-preview-iframe"
                            title="Laboratory Record PDF Preview"
                        />
                    ) : (
                        <div className="pdf-modal-loading">
                            <p>Unable to load compiled PDF. Use the Browser tab to view or print immediately.</p>
                        </div>
                    )}
                </div>

                <div className="pdf-modal-footer">
                    <div className="pdf-footer-note">
                        <CheckCircle2 size={14} className="text-success" />
                        <span>
                            {activeView === "browser"
                                ? "Matches Saveetha Engineering College PDF layout from pdfService.js with live scannable QR codes."
                                : "Showing compiled official PDF with Saveetha header, QR codes, and declaration."}
                        </span>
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
