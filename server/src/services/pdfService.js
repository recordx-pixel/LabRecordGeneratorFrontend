const path = require("path");
const fs = require("fs");
const PDFDocument = require("pdfkit");
const QRCode = require("qrcode");

const PAGE_WIDTH = 595.28;   // A4 width in points
const PAGE_HEIGHT = 841.89;  // A4 height in points

const TABLE_X = 40;
const HEADER_HEIGHT = 34;
const DEFAULT_ROW_HEIGHT = 60;

const COLUMNS = {
    exp: 30.63,
    date: 57.98,
    experiment: 270.56,
    qr: 65.64,
    mark: 39.38,
    sign: 50.33
};

const TOTAL_TABLE_WIDTH = Object.values(COLUMNS).reduce((sum, w) => sum + w, 0); // 514.52 pt

const COLORS = {
    black: "#000000",
    linkBlue: "#0563C1",
    border: "#000000"
};

const HEADER_IMAGE_PATH = path.join(__dirname, "../assets/sec_header.png");

/**
 * Generate the final Record PDF.
 *
 * This function receives ONLY the user-approved editable record.
 * Nothing is stored in MongoDB.
 *
 * @param {Object} record - The editable record JSON
 * @returns {Promise<Buffer>}
 */
const generateRecordPdf = async (record) => {
    return new Promise(async (resolve, reject) => {
        try {
            const doc = new PDFDocument({
                size: "A4",
                margins: {
                    top: 36,
                    bottom: 40,
                    left: 40,
                    right: 40
                },
                bufferPages: true,
                autoFirstPage: true
            });

            const chunks = [];
            doc.on("data", (chunk) => chunks.push(chunk));
            doc.on("end", () => resolve(Buffer.concat(chunks)));
            doc.on("error", reject);

            let currentPage = 1;

            /*
             * ==================================================
             * PAGE 1 HEADER
             * ==================================================
             */

            // 1. College Header Logo Banner (centered at top)
            if (fs.existsSync(HEADER_IMAGE_PATH)) {
                doc.image(HEADER_IMAGE_PATH, 127.64, 36, {
                    width: 340,
                    height: 84
                });
            }

            // 2. Subject Code & Subject Name Title
            const subjectCode = record.subject?.subjectCode || "";
            const subjectName = record.subject?.subjectName || "";
            const subjectTitle = subjectCode && subjectName ? `${subjectCode}-${subjectName}` : (subjectCode || subjectName);

            doc.font("Times-Bold")
                .fontSize(18)
                .fillColor(COLORS.black)
                .text(subjectTitle, TABLE_X, 130, {
                    width: TOTAL_TABLE_WIDTH,
                    align: "center"
                });

            // 3. Subtitle "Table of content"
            doc.font("Times-Bold")
                .fontSize(15)
                .fillColor(COLORS.black)
                .text("Table of content", TABLE_X, 155, {
                    width: TOTAL_TABLE_WIDTH,
                    align: "center"
                });

            /*
             * ==================================================
             * EXPERIMENT TABLE
             * ==================================================
             */
            let tableY = 186;

            // Draw header on page 1
            drawTableHeader(doc, TABLE_X, tableY, COLUMNS, HEADER_HEIGHT);
            tableY += HEADER_HEIGHT;

            const experiments = Array.isArray(record.experiments) ? record.experiments : [];

            for (let i = 0; i < experiments.length; i++) {
                const experiment = experiments[i];

                // Calculate required row height
                const usableExpWidth = COLUMNS.experiment - 12;

                const titleHeight = calculateTextHeight(
                    doc,
                    experiment.experimentTitle || "",
                    usableExpWidth,
                    "Times-Roman",
                    11
                );

                const urlHeight = experiment.githubUrl
                    ? calculateTextHeight(
                        doc,
                        experiment.githubUrl,
                        usableExpWidth,
                        "Times-Roman",
                        9.5
                    )
                    : 0;

                const contentHeight = titleHeight + (urlHeight ? urlHeight + 4 : 0);
                const rowHeight = Math.max(DEFAULT_ROW_HEIGHT, contentHeight + 16);

                // Page break check:
                // Page 1 has header elements so table must break around 765pt.
                // Page 2+ can go up to 790pt if no declaration, or 680pt if declaration follows.
                const maxPageY = currentPage === 1 ? 765 : 790;

                if (tableY + rowHeight > maxPageY) {
                    doc.addPage();
                    currentPage++;
                    tableY = 36;
                    drawTableHeader(doc, TABLE_X, tableY, COLUMNS, HEADER_HEIGHT);
                    tableY += HEADER_HEIGHT;
                }

                // Draw row
                await drawExperimentRow(
                    doc,
                    TABLE_X,
                    tableY,
                    COLUMNS,
                    rowHeight,
                    experiment,
                    titleHeight,
                    urlHeight
                );

                tableY += rowHeight;
            }

            /*
             * ==================================================
             * DECLARATION SECTION
             * ==================================================
             */
            const DECLARATION_TOTAL_HEIGHT = 100;
            if (tableY + 16 + DECLARATION_TOTAL_HEIGHT > PAGE_HEIGHT - 40) {
                doc.addPage();
                currentPage++;
                tableY = 36;
            } else {
                tableY += 16;
            }

            drawDeclaration(doc, TABLE_X, tableY, TOTAL_TABLE_WIDTH, record);

            doc.end();
        } catch (error) {
            reject(error);
        }
    });
};

/**
 * Draw table header row.
 */
const drawTableHeader = (doc, x, y, columns, height) => {
    const headerTitles = [
        ["Exp", columns.exp],
        ["Date", columns.date],
        ["Name of The Experiment", columns.experiment],
        ["QR Code", columns.qr],
        ["Mark", columns.mark],
        ["Sign", columns.sign]
    ];

    doc.lineWidth(0.75).strokeColor(COLORS.border);

    let currentX = x;
    headerTitles.forEach(([title, width]) => {
        doc.rect(currentX, y, width, height).stroke();

        doc.font("Times-Bold")
            .fontSize(12)
            .fillColor(COLORS.black)
            .text(title, currentX, y + (height - 12) / 2, {
                width: width,
                align: "center"
            });

        currentX += width;
    });
};

/**
 * Draw a single experiment row.
 */
const drawExperimentRow = async (
    doc,
    x,
    y,
    columns,
    height,
    experiment,
    titleHeight,
    urlHeight
) => {
    // 1. Draw Cell Borders
    doc.lineWidth(0.75).strokeColor(COLORS.border);

    const widths = [
        columns.exp,
        columns.date,
        columns.experiment,
        columns.qr,
        columns.mark,
        columns.sign
    ];

    let currentX = x;
    widths.forEach((width) => {
        doc.rect(currentX, y, width, height).stroke();
        currentX += width;
    });

    // 2. Exp Column
    const expText = experiment.experimentNumber !== undefined && experiment.experimentNumber !== null
        ? String(experiment.experimentNumber).padStart(2, "0")
        : "";

    doc.font("Times-Roman")
        .fontSize(11)
        .fillColor(COLORS.black)
        .text(expText, x, y + (height - 11) / 2, {
            width: columns.exp,
            align: "center"
        });

    // 3. Date Column
    const dateText = experiment.date || "";
    const dateX = x + columns.exp;

    doc.font("Times-Roman")
        .fontSize(11)
        .fillColor(COLORS.black)
        .text(dateText, dateX, y + (height - 11) / 2, {
            width: columns.date,
            align: "center"
        });

    // 4. Name of The Experiment Column
    const expX = x + columns.exp + columns.date;
    const paddingX = 6;
    const usableExpWidth = columns.experiment - paddingX * 2;
    const contentHeight = titleHeight + (urlHeight ? urlHeight + 4 : 0);
    const textStartY = y + Math.max(8, (height - contentHeight) / 2);

    // Title
    doc.font("Times-Roman")
        .fontSize(11)
        .fillColor(COLORS.black)
        .text(
            experiment.experimentTitle || "",
            expX + paddingX,
            textStartY,
            {
                width: usableExpWidth,
                align: "center"
            }
        );

    // GitHub URL (blue, underlined, clickable)
    if (experiment.githubUrl) {
        const urlY = textStartY + titleHeight + 4;
        doc.font("Times-Roman")
            .fontSize(9.5)
            .fillColor(COLORS.linkBlue)
            .text(
                experiment.githubUrl,
                expX + paddingX,
                urlY,
                {
                    width: usableExpWidth,
                    align: "center",
                    underline: true,
                    link: experiment.githubUrl
                }
            );
    }

    // 5. QR Code Column
    const qrColX = x + columns.exp + columns.date + columns.experiment;
    if (experiment.githubUrl) {
        try {
            const qrBuffer = await QRCode.toBuffer(experiment.githubUrl, {
                width: 150,
                margin: 0,
                errorCorrectionLevel: "M"
            });

            const qrSize = 48;
            const qrX = qrColX + (columns.qr - qrSize) / 2;
            const qrY = y + (height - qrSize) / 2;

            doc.image(qrBuffer, qrX, qrY, {
                width: qrSize,
                height: qrSize
            });
        } catch (qrErr) {
            console.error("QR generation error:", qrErr.message);
        }
    }

    // 6. Mark Column
    const markColX = qrColX + columns.qr;
    const markText = experiment.mark !== undefined && experiment.mark !== null
        ? String(experiment.mark)
        : "";

    if (markText) {
        doc.font("Times-Roman")
            .fontSize(11)
            .fillColor(COLORS.black)
            .text(markText, markColX, y + (height - 11) / 2, {
                width: columns.mark,
                align: "center"
            });
    }

    // 7. Sign Column (Intentionally blank)
};

/**
 * Draw Declaration Section.
 */
const drawDeclaration = (doc, x, y, totalWidth, record) => {
    // 1. Confirmation statement (left-aligned)
    doc.font("Times-Bold")
        .fontSize(11.5)
        .fillColor(COLORS.black)
        .text(
            "I confirm that the experiments and GitHub links provided are entirely my own work.",
            x,
            y,
            {
                width: totalWidth,
                align: "left"
            }
        );

    const nameRowY = y + 42.88;
    const rightColX = x + 358.6;

    // 2. Name (left)
    doc.font("Times-Roman")
        .fontSize(11.5)
        .fillColor(COLORS.black)
        .text(
            `Name : ${record.student?.studentName || ""}`,
            x,
            nameRowY
        );

    // 3. Register Number (right)
    doc.font("Times-Roman")
        .fontSize(11.5)
        .fillColor(COLORS.black)
        .text(
            `Register Number : ${record.student?.registerNumber || ""}`,
            rightColX,
            nameRowY
        );

    const dateRowY = nameRowY + 20.88;

    // 4. Date (left)
    const dateValue = record.declaration?.date || "";
    doc.font("Times-Roman")
        .fontSize(11.5)
        .fillColor(COLORS.black)
        .text(
            dateValue ? `Date : ${dateValue}` : "Date :",
            x,
            dateRowY
        );

    // 5. Learner's Signature (right)
    doc.font("Times-Roman")
        .fontSize(11.5)
        .fillColor(COLORS.black)
        .text(
            "Learner's Signature :                                ",
            rightColX,  
            dateRowY
        );
};

/**
 * Measure height of string.
 */
const calculateTextHeight = (doc, text, width, font, fontSize) => {
    if (!text) return 0;
    doc.font(font).fontSize(fontSize);
    return doc.heightOfString(text, { width });
};

module.exports = {
    generateRecordPdf
};