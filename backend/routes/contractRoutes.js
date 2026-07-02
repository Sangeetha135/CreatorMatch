const express = require("express");
const router = express.Router();
const Contract = require("../models/Contract");
const { protect } = require("../middleware/authMiddleware");

/**
 * @route   GET /api/contracts/:contractId/pdf
 * @desc    Serve a contract PDF stored as binary in MongoDB
 * @access  Private (must be brand, influencer on the contract, or admin)
 */
router.get("/:contractId/pdf", protect, async (req, res) => {
  try {
    const contract = await Contract.findById(req.params.contractId);
    if (!contract) {
      return res.status(404).json({ message: "Contract not found" });
    }

    // Allow access only to parties involved or admins
    const userId = req.user._id.toString();
    const isParty =
      contract.brand.toString() === userId ||
      contract.influencer.toString() === userId;
    const isAdmin = req.user.role === "admin";

    if (!isParty && !isAdmin) {
      return res.status(403).json({ message: "Not authorized" });
    }

    // Find the most recent PDF document stored in MongoDB
    const docs = contract.documents || [];
    const pdfDoc = [...docs].reverse().find((d) => d.pdfBuffer);

    if (!pdfDoc || !pdfDoc.pdfBuffer) {
      return res.status(404).json({ message: "PDF not found for this contract" });
    }

    const filename = pdfDoc.name || "contract.pdf";
    res.setHeader("Content-Type", pdfDoc.pdfMimeType || "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `inline; filename="${filename.replace(/"/g, "")}"`
    );
    res.send(pdfDoc.pdfBuffer);
  } catch (err) {
    console.error("Contract PDF serve error:", err);
    res.status(500).json({ message: "Error serving PDF" });
  }
});

module.exports = router;
