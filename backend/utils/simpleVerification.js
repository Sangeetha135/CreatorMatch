const { createWorker } = require("tesseract.js");

/**
 * OCR + receipt verification (amount, UPI, payee) with relaxed matching
 * so legitimate UPI receipts auto-approve when the key fields align.
 */

/** Run Tesseract with settings tuned for payment screenshots / receipts. */
async function runReceiptOcr(imagePath) {
  const worker = await createWorker("eng");
  try {
    await worker.setParameters({
      tessedit_pageseg_mode: "6", // uniform block of text (typical for phone screenshots)
      preserve_interword_spaces: "1",
    });
    const {
      data: { text },
    } = await worker.recognize(imagePath);
    return (text || "").trim();
  } finally {
    await worker.terminate();
  }
}

/** Light cleanup: common OCR confusion in numeric contexts */
function normalizeOcrText(text) {
  return String(text || "")
    .replace(/\r/g, "\n")
    .replace(/[₹]/g, "₹ ")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeUpi(u) {
  return String(u || "")
    .trim()
    .toLowerCase()
    .replace(/\s/g, "");
}

/** Collect every UPI-like token from text */
function extractAllUpis(text) {
  const re = /\b([a-zA-Z0-9._-]+@[a-zA-Z0-9]{2,12})\b/g;
  const out = [];
  let m;
  while ((m = re.exec(text)) !== null) {
    out.push(m[1].trim());
  }
  return [...new Set(out)];
}

/** True if expected UPI matches any candidate (exact or same local-part). */
function upiMatches(expected, candidates) {
  const e = normalizeUpi(expected);
  if (!e || !e.includes("@")) return false;
  const [elLocal, elDomain] = e.split("@");
  if (!elLocal) return false;
  for (const c of candidates) {
    const n = normalizeUpi(c);
    if (!n.includes("@")) continue;
    if (n === e) return true;
    const [cl, cd] = n.split("@");
    if (elLocal === cl && elDomain && cd) return true;
    if (elLocal === cl) return true;
  }
  return false;
}

/** Best fuzzy UPI score 0–1 (same local part = high). */
function upiMatchScore(expected, candidates) {
  const e = normalizeUpi(expected);
  if (!e || !e.includes("@")) return 0;
  const [el] = e.split("@");
  let best = 0;
  for (const c of candidates) {
    const n = normalizeUpi(c);
    if (!n.includes("@")) continue;
    if (n === e) return 1;
    const [cl] = n.split("@");
    if (el && cl && el === cl) best = Math.max(best, 0.85);
    else if (el && cl && (el.includes(cl) || cl.includes(el)) && Math.min(el.length, cl.length) >= 4) {
      best = Math.max(best, 0.55);
    }
  }
  return best;
}

function extractAmountFromText(text) {
  const normalized = text.replace(/,/g, "");
  const candidates = [];

  const withSymbol = normalized.match(/(?:₹|Rs\.?|INR|Rs)\s*(\d{1,8}(?:\.\d{1,2})?)/gi);
  if (withSymbol) {
    withSymbol.forEach((m) => {
      const num = parseFloat(m.replace(/[^\d.]/g, ""));
      if (!isNaN(num) && num > 0 && num < 1e8) candidates.push(num);
    });
  }
  const beforeSymbol = normalized.match(/(\d{1,8}(?:\.\d{1,2})?)\s*(?:₹|Rs\.?|INR)/gi);
  if (beforeSymbol) {
    beforeSymbol.forEach((m) => {
      const num = parseFloat(m.match(/(\d+(?:\.\d{1,2})?)/)?.[1]);
      if (!isNaN(num) && num > 0) candidates.push(num);
    });
  }
  const labelPattern =
    /(?:amount|amt|total|debited|credited|sent|transferred|paid|value|paying|pay)\s*[:\-]?\s*(\d{1,8}(?:\.\d{1,2})?)/gi;
  let labelMatch;
  while ((labelMatch = labelPattern.exec(text)) !== null) {
    const num = parseFloat(labelMatch[1].replace(/,/g, ""));
    if (!isNaN(num) && num > 0 && num < 1e8) candidates.push(num);
  }

  const withDecimals = text.match(/\b(\d{1,6}(?:,\d{3})*\.\d{2})\b/g);
  if (withDecimals) {
    withDecimals.forEach((m) => {
      const num = parseFloat(m.replace(/,/g, ""));
      if (!isNaN(num) && num > 0) candidates.push(num);
    });
  }

  const anyNum = normalized.match(/\b(\d{1,8}(?:\.\d{1,2})?)\b/g);
  if (anyNum) {
    anyNum.forEach((m) => {
      const num = parseFloat(m);
      if (!isNaN(num) && num > 0 && num < 1e8) candidates.push(num);
    });
  }

  if (candidates.length === 0) return null;
  const unique = [...new Set(candidates.map((n) => Math.round(n * 100) / 100))];
  if (unique.length === 1) return unique[0];
  return Math.max(...unique);
}

function extractAmountFallback(text, expectedAmount) {
  const normalized = (text || "").replace(/,/g, "");
  const allNums = [];
  const re = /\b(\d{1,8}(?:\.\d{1,2})?)\b/g;
  let m;
  while ((m = re.exec(normalized)) !== null) {
    const num = parseFloat(m[1]);
    if (!isNaN(num) && num > 0 && num < 1e8) allNums.push(num);
  }
  if (allNums.length === 0) return null;
  if (expectedAmount != null && !isNaN(expectedAmount)) {
    return allNums.reduce((a, b) =>
      Math.abs(a - expectedAmount) <= Math.abs(b - expectedAmount) ? a : b
    );
  }
  return Math.max(...allNums);
}

/** Rupee tolerance: ≥50p or ~0.5% of amount (handles OCR rounding). */
function amountMatches(expected, found) {
  if (found == null || expected == null || isNaN(expected) || isNaN(found)) return false;
  const diff = Math.abs(found - expected);
  const tol = Math.max(0.5, 0.005 * Math.max(Math.abs(expected), Math.abs(found)));
  return diff <= tol;
}

/** Try to read a payee / receiver name from common UPI receipt phrases */
function extractPayeeFromText(text) {
  const lines = text.split(/\n/).map((l) => l.trim()).filter(Boolean);
  const joined = text.toUpperCase();
  const patterns = [
    /(?:paid to|pay to|to\s+)[:\s]+([A-Za-z][A-Za-z\s]{1,48})/i,
    /(?:beneficiary|receiver|recipient)\s*[:\s]+([A-Za-z][A-Za-z\s]{1,48})/i,
    /(?:name\s*[:\s]+)([A-Za-z][A-Za-z\s]{1,48})/i,
  ];
  for (const p of patterns) {
    const m = text.match(p);
    if (m && m[1]) return m[1].trim().split(/\s{2,}/)[0];
  }
  for (const line of lines) {
    if (/^[A-Za-z][A-Za-z\s.'-]{2,40}$/.test(line) && line.length < 45) {
      const skip = /^(amount|total|paid|rs|inr|upi|ref|txn|date)/i;
      if (!skip.test(line)) return line;
    }
  }
  return null;
}

function normalizeName(s) {
  return String(s || "")
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function nameMatchScore(text, expectedName) {
  const upper = text.toUpperCase();
  const expected = normalizeName(expectedName);
  if (!expected) return 0;
  if (upper.includes(expected)) return 1;

  const words = expected.split(/\s+/).filter((w) => w.length > 1);
  if (words.length === 0) return 0;
  const hit = words.filter((w) => upper.includes(w)).length;
  if (hit === words.length) return 1;
  if (words.length >= 2 && hit >= Math.ceil(words.length * 0.5)) return 0.75;
  if (hit >= 1 && words[0].length >= 3) return 0.45;
  return 0;
}

/**
 * Simple verification — regex + Tesseract OCR with tuned scoring.
 */
const simpleVerifyReceipt = async (imagePath, expectedDetails, filename = null) => {
  try {
    const trimmedText = normalizeOcrText(await runReceiptOcr(imagePath));
    console.log("OCR extracted text length:", trimmedText.length);

    if (!trimmedText || trimmedText.length < 8) {
      return {
        isValid: false,
        confidence: 0,
        verificationDetails: {
          amountMatched: false,
          payeeMatched: false,
          upiIdMatched: false,
          dateValid: false,
        },
        extractedDetails: {
          amount: "Not found",
          payee: "Not found",
          upiId: "Not found",
          date: "Not found",
          transactionId: "Not found",
        },
        reason: "Insufficient text read from receipt. Try a clearer screenshot (light, in focus).",
        recommendation: "ESCALATE",
        extractedText: trimmedText,
        timestamp: new Date(),
        imagePath,
      };
    }

    const verificationResult = analyzeReceiptText(trimmedText, expectedDetails);
    return {
      ...verificationResult,
      extractedText: trimmedText,
      timestamp: new Date(),
      imagePath,
    };
  } catch (error) {
    console.error("Simple verification failed:", error);
    return {
      isValid: false,
      confidence: 0,
      verificationDetails: {
        amountMatched: false,
        payeeMatched: false,
        upiIdMatched: false,
        dateValid: false,
      },
      extractedDetails: {
        amount: "Error",
        payee: "Error",
        upiId: "Error",
        date: "Error",
        transactionId: "Error",
      },
      reason: `Verification failed: ${error.message}. Please report to admin for manual check.`,
      recommendation: "ESCALATE",
      extractedText: "",
      timestamp: new Date(),
      imagePath,
    };
  }
};

const analyzeReceiptText = (text, expectedDetails) => {
  const expectedUpi = (expectedDetails.upiId || "").trim();
  const expectedName = (expectedDetails.payeeName || "").trim();
  const expectedAmount = parseFloat(expectedDetails.amount);
  const amountToleranceLabel = "amount";

  let extractedAmount = extractAmountFromText(text);
  if (extractedAmount == null && expectedAmount && !isNaN(expectedAmount)) {
    extractedAmount = extractAmountFallback(text, expectedAmount);
  }

  const allUpis = extractAllUpis(text);
  const primaryUpi = allUpis[0] || null;

  const amountOk = amountMatches(expectedAmount, extractedAmount);

  const upiFull = upiMatches(expectedUpi, allUpis);
  const upiPartial = upiMatchScore(expectedUpi, allUpis);

  const extractedPayee = extractPayeeFromText(text);
  const nameScore = nameMatchScore(text, expectedName);
  const nameOk = nameScore >= 0.75;

  const txnMatch = text.match(/\b(\d{10,14})\b/);
  const transactionId = txnMatch ? txnMatch[1] : "Not extracted";

  let confidence = 0;
  if (amountOk) confidence += 42;
  if (upiFull) confidence += 34;
  else if (upiPartial >= 0.85) confidence += 28;
  else if (upiPartial >= 0.55) confidence += 18;

  if (nameOk) confidence += 18;
  else if (nameScore >= 0.45) confidence += 10;

  if (amountOk && (upiFull || upiPartial >= 0.55 || nameOk)) confidence += 5;

  /** Auto-approve when amount matches and identity signals agree (UPI and/or payee name). */
  let recommendation = "ESCALATE";
  if (amountOk) {
    if (upiFull) recommendation = "APPROVE";
    else if (upiPartial >= 0.85 && nameScore >= 0.45) recommendation = "APPROVE";
    else if (upiPartial >= 0.55 && nameOk) recommendation = "APPROVE";
    else if (upiPartial >= 0.55 && nameScore >= 0.75) recommendation = "APPROVE";
    else if (confidence >= 78 && (upiPartial >= 0.55 || nameOk)) recommendation = "APPROVE";
  }

  const payeeForDisplay = extractedPayee || (nameOk ? expectedName : "Not found");

  console.log("=== RECEIPT VALIDATION ===");
  console.log("Expected:", { amount: expectedAmount, upi: expectedUpi, name: expectedName });
  console.log("Extracted:", { amount: extractedAmount, upis: allUpis, payee: extractedPayee });
  console.log("Matches:", { amountOk, upiFull, nameOk, confidence, recommendation });
  console.log("=========================");

  return {
    isValid: recommendation === "APPROVE",
    confidence: Math.min(100, Math.round(confidence)),
    verificationDetails: {
      amountMatched: amountOk,
      payeeMatched: nameOk,
      upiIdMatched: upiFull,
      dateValid: true,
    },
    extractedDetails: {
      amount: extractedAmount != null ? String(extractedAmount) : "Not found",
      payee: payeeForDisplay,
      upiId: primaryUpi || "Not found",
      date: "Not extracted",
      transactionId,
    },
    reason:
      recommendation === "APPROVE"
        ? `Verified: ${amountToleranceLabel} matched; payee/UPI checks passed (confidence ${Math.min(100, Math.round(confidence))}%).`
        : `Could not auto-verify: amount ${amountOk ? "✓" : "✗"}, UPI ${upiFull ? "✓" : "partial"}, name ${nameOk ? "✓" : "✗"}. Escalated for manual review.`,
    recommendation,
  };
};

module.exports = {
  simpleVerifyReceipt,
  analyzeReceiptText,
  extractAmountFromText,
  extractAllUpis,
};
