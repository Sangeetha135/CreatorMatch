const fs = require("fs");
const path = require("path");
const PDFDocument = require("pdfkit");

function formatInr(amount) {
  const n = Number(amount);
  if (!Number.isFinite(n)) return "₹0";
  return `₹${n.toLocaleString("en-IN", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

function ensureContractsDir() {
  const dir = path.join(__dirname, "..", "uploads", "contracts");
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

const ethicalTerms = [
  "Transparency: Sponsored or paid content must be clearly disclosed to the audience in line with applicable laws, advertising standards, and each platform’s rules (e.g. clear labels such as #ad, “Paid partnership”, or equivalent).",
  "Honesty: Both parties agree not to mislead viewers about the product, service, results, or the nature of the collaboration. The creator must represent the brand fairly and must not use fake engagement, bots, or deceptive practices.",
  "Audience & content: Content must be lawful, respectful, and suitable for the intended audience. Neither party shall request or produce content that violates law, harms minors, incites hatred, or promotes illegal goods or services.",
  "Brand guidelines: The creator agrees to follow reasonable brand guidelines, briefs, and approval processes provided by the brand for this campaign, including any required disclaimers or legal copy.",
  "Creator independence: The brand will not require the creator to make false claims or conceal material facts. The creator may decline requests that would violate law, platform rules, or these ethical terms.",
  "Confidentiality: Non-public business information shared for this collaboration (e.g. unreleased products, pricing, strategies) should be kept confidential unless disclosure is required by law or already public.",
  "Intellectual property: Each party warrants they have the rights needed for materials they provide. Use of logos, music, footage, and third-party assets must comply with licences and permissions.",
  "Compliance: Both parties will comply with applicable laws (including consumer protection, data protection where relevant, and tax obligations) and with the terms of service of platforms used for the campaign.",
];

/**
 * @param {PDFDocument} doc
 * @param {object} opts
 * @param {boolean} [opts.isPreview]
 * @param {string} opts.title
 * @param {string} opts.description
 * @param {number} opts.compensationAmount
 * @param {string} [opts.compensationLabel]
 * @param {string} opts.brandName
 * @param {string} opts.influencerName
 * @param {string} [opts.brandSignedBy]
 * @param {Date|string} [opts.brandSignedAt]
 * @param {string} [opts.influencerSignedBy]
 * @param {Date|string} [opts.influencerSignedAt]
 */
function writeContractContent(doc, opts) {
  const {
    isPreview,
    title,
    description,
    compensationAmount,
    compensationLabel,
    brandName,
    influencerName,
    brandSignedBy,
    brandSignedAt,
    influencerSignedBy,
    influencerSignedAt,
  } = opts;

  doc
    .fontSize(18)
    .text("Campaign Collaboration Agreement", { align: "center" });
  doc.moveDown(0.5);

  if (isPreview) {
    doc
      .fontSize(10)
      .fillColor("#B45309")
      .text(
        "PREVIEW — Review this document before signing. It is not binding until submitted and countersigned as required.",
        { align: "center", width: 500 },
      );
    doc.fillColor("#000");
    doc.moveDown(0.5);
  }

  doc
    .fontSize(10)
    .fillColor("#666")
    .text(`Generated: ${new Date().toLocaleString("en-IN")}`, {
      align: "center",
    });
  doc.fillColor("#000");
  doc.moveDown(1.5);

  doc.fontSize(12).text("Campaign details", { underline: true });
  doc.moveDown(0.5);
  doc.fontSize(11).text(`Title: ${title || "—"}`);
  doc.moveDown(0.5);
  const desc = String(description || "—")
    .replace(/\s+/g, " ")
    .trim();
  doc.text(`Description: ${desc}`, { width: 500 });
  doc.moveDown(0.5);
  doc.text(`Brand: ${brandName || "—"}`);
  doc.moveDown(0.5);
  doc.text(`Creator / Influencer: ${influencerName || "—"}`);
  doc.moveDown(0.5);
  doc.text(
    `Compensation (${compensationLabel || "agreed amount"}): ${formatInr(compensationAmount)}`,
  );
  doc.moveDown(1.2);

  doc.fontSize(12).text("Ethical terms", { underline: true });
  doc.moveDown(0.5);
  doc.fontSize(9.5);
  ethicalTerms.forEach((line, i) => {
    doc.text(`${i + 1}. ${line}`, { width: 500, align: "left" });
    doc.moveDown(0.45);
  });
  doc.fontSize(11);
  doc.fillColor("#000");
  doc.moveDown(1);

  doc.fontSize(12).text("Platform disclaimer", { underline: true });
  doc.moveDown(0.5);
  doc
    .fontSize(10)
    .text(
      "Creator Match is a technology platform that helps brands and creators connect. " +
        "Creator Match is not a party to this collaboration agreement. " +
        "Any disputes, liabilities, or obligations arising from this collaboration are solely between the brand and the creator. " +
        "The platform does not mediate disputes, guarantee payments, or enforce performance between parties.",
      { align: "left", width: 500 },
    );
  doc.moveDown(1.5);

  doc.fontSize(12).text("Electronic signatures", { underline: true });
  doc.moveDown(1);
  doc
    .fontSize(11)
    .text(`Brand representative (typed full name): ${brandSignedBy || "—"}`);
  doc.text(
    `Date: ${brandSignedAt ? new Date(brandSignedAt).toLocaleString("en-IN") : "—"}`,
  );
  doc.moveDown(1);
  doc
    .fontSize(11)
    .text(
      `Creator / Influencer (typed full name): ${influencerSignedBy || "—"}`,
    );
  doc.text(
    `Date: ${influencerSignedAt ? new Date(influencerSignedAt).toLocaleString("en-IN") : "—"}`,
  );
}

/**
 * Renders agreement as PDF Buffer (preview or same layout as saved file without writing to disk).
 */
function renderContractPdfBuffer(opts) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 50 });
    const chunks = [];
    doc.on("data", (c) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
    writeContractContent(doc, opts);
    doc.end();
  });
}

/**
 * Two-party collaboration PDF with platform non-involvement disclaimer and typed signatures.
 * Returns { absolutePath, publicUrl } path served under /uploads/contracts/...
 */
function generateCampaignContractPdf({
  campaignId,
  influencerId,
  title,
  description,
  compensationAmount,
  compensationLabel,
  brandName,
  influencerName,
  brandSignedBy,
  brandSignedAt,
  influencerSignedBy,
  influencerSignedAt,
}) {
  ensureContractsDir();
  const filename = `contract-${campaignId}-${influencerId}-${Date.now()}.pdf`;
  const absolutePath = path.join(
    __dirname,
    "..",
    "uploads",
    "contracts",
    filename,
  );
  const publicUrl = `/uploads/contracts/${filename}`;

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 50 });
    const stream = fs.createWriteStream(absolutePath);
    doc.pipe(stream);

    writeContractContent(doc, {
      isPreview: false,
      title,
      description,
      compensationAmount,
      compensationLabel,
      brandName,
      influencerName,
      brandSignedBy,
      brandSignedAt,
      influencerSignedBy,
      influencerSignedAt,
    });

    doc.end();
    stream.on("finish", () => resolve({ absolutePath, publicUrl }));
    stream.on("error", reject);
  });
}

module.exports = {
  generateCampaignContractPdf,
  renderContractPdfBuffer,
  writeContractContent,
  formatInrForContract: formatInr,
};
