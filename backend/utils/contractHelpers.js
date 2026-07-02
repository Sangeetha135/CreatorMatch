const Contract = require("../models/Contract");
const { renderContractPdfBuffer } = require("./contractPdf");

/**
 * Ensures a contract row exists for brand–influencer on this campaign when a creator is accepted.
 * @param {object} options.compensationAmount — optional override (e.g. invitation compensation)
 */
async function ensureContractForCampaignAndInfluencer(campaignDoc, influencerId, options = {}) {
  const { session, compensationAmount } = options;
  if (!campaignDoc?._id || !influencerId) return null;

  const resolvedAmount =
    compensationAmount != null && Number.isFinite(Number(compensationAmount))
      ? Number(compensationAmount)
      : Number(campaignDoc.budget) || 0;

  let existing = Contract.findOne({
    campaign: campaignDoc._id,
    influencer: influencerId,
  });
  if (session) existing = existing.session(session);
  existing = await existing;
  if (existing) {
    if (existing.status === "signed") {
      return existing;
    }
    existing.terms = existing.terms || {};
    existing.terms.compensation = existing.terms.compensation || {};
    existing.terms.compensation.amount = resolvedAmount;
    if (session) await existing.save({ session });
    else await existing.save();
    return existing;
  }

  const brandId = campaignDoc.brand?._id || campaignDoc.brand;
  const payload = {
    campaign: campaignDoc._id,
    brand: brandId,
    influencer: influencerId,
    status: "pending",
    terms: {
      compensation: { amount: resolvedAmount },
    },
  };

  if (session) {
    const created = await Contract.create([payload], { session });
    return created[0];
  }
  return Contract.create(payload);
}

/**
 * Records influencer typed signature, brand signature from campaign, generates PDF, sets contract to signed.
 */
async function finalizeContractWithInfluencerSignature({
  campaign,
  contract,
  influencerUser,
  invitationCompensation,
  influencerSignedName,
  session,
}) {
  if (!influencerSignedName || String(influencerSignedName).trim().length < 2) {
    throw new Error("Please provide your full legal name to sign the agreement.");
  }
  if (!campaign.brandContractSignature?.signedAt) {
    throw new Error(
      "The brand must sign the campaign agreement before this contract can be completed."
    );
  }
  if (!contract) {
    throw new Error("Contract record not found.");
  }

  const amount =
    invitationCompensation != null && Number.isFinite(Number(invitationCompensation))
      ? Number(invitationCompensation)
      : Number(contract.terms?.compensation?.amount ?? campaign.budget) || 0;

  contract.terms = contract.terms || {};
  contract.terms.compensation = contract.terms.compensation || {};
  contract.terms.compensation.amount = amount;

  const now = new Date();
  contract.signatures.brand = {
    signed: true,
    signedAt: campaign.brandContractSignature.signedAt,
    signedBy: campaign.brandContractSignature.signedBy,
  };
  contract.signatures.influencer = {
    signed: true,
    signedAt: now,
    signedBy: String(influencerSignedName).trim(),
  };
  contract.status = "signed";

  const brandName =
    campaign.brand?.companyName || campaign.brand?.name || "Brand";
  const influencerName = influencerUser?.name || "Creator";

  const pdfBuffer = await renderContractPdfBuffer({
    isPreview: false,
    title: campaign.title,
    description: campaign.description,
    compensationAmount: amount,
    compensationLabel: "agreed compensation (INR)",
    brandName,
    influencerName,
    brandSignedBy: contract.signatures.brand.signedBy,
    brandSignedAt: contract.signatures.brand.signedAt,
    influencerSignedBy: contract.signatures.influencer.signedBy,
    influencerSignedAt: contract.signatures.influencer.signedAt,
  });

  // Store PDF binary in MongoDB — no local disk writes.
  // The url points to the API route that serves it back from the DB.
  contract.documents = contract.documents || [];
  contract.documents.push({
    name: "Collaboration Agreement.pdf",
    url: `/api/contracts/${contract._id}/pdf`,
    pdfBuffer,
    pdfMimeType: "application/pdf",
    uploadedAt: now,
  });

  if (session) await contract.save({ session });
  else await contract.save();

  return contract;
}

module.exports = {
  ensureContractForCampaignAndInfluencer,
  finalizeContractWithInfluencerSignature,
};
