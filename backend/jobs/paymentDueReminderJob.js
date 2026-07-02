const Campaign = require("../models/Campaign");
const User = require("../models/User");
const { sendPaymentDueReminderEmail } = require("../utils/email");

function daysBetween(a, b) {
  return Math.ceil((b - a) / (86400000));
}

/**
 * Email brands when content is approved (content phase completed) but payment is not,
 * and campaign end date is within the next few days.
 */
async function runPaymentDueReminders() {
  const now = new Date();
  const horizon = new Date(now.getTime() + 5 * 86400000);

  try {
    const campaigns = await Campaign.find({
      status: { $nin: ["cancelled", "completed"] },
      endDate: { $gte: now, $lte: horizon },
      "progress.content.status": "completed",
      "progress.payment.status": { $ne: "completed" },
      "reminderFlags.paymentDueEmailSent": { $ne: true },
    })
      .populate("brand", "name email")
      .lean();

    for (const c of campaigns) {
      const accepted = (c.applications || []).filter((a) => a.status === "accepted");
      if (!accepted.length) continue;

      let unpaid = false;
      const payments = c.payments || [];
      for (const app of accepted) {
        const pid = (app.influencer && app.influencer.toString) ? app.influencer.toString() : String(app.influencer);
        const row = payments.find(
          (p) => p.creatorId && p.creatorId.toString() === pid
        );
        if (!row || !row.isPaid) {
          unpaid = true;
          break;
        }
      }
      if (!unpaid) continue;

      const brandEmail = c.brand?.email;
      if (!brandEmail) continue;

      const end = new Date(c.endDate);
      const daysLeft = Math.max(0, daysBetween(now, end));
      const ok = await sendPaymentDueReminderEmail(
        brandEmail,
        c.brand?.name,
        c.title,
        end.toLocaleDateString("en-IN", { dateStyle: "medium" }),
        daysLeft
      );
      if (ok) {
        await Campaign.updateOne(
          { _id: c._id },
          { $set: { "reminderFlags.paymentDueEmailSent": true } }
        );
        console.log(`Payment due reminder sent for campaign ${c._id}`);
      }
    }
  } catch (e) {
    console.error("runPaymentDueReminders:", e.message);
  }
}

module.exports = { runPaymentDueReminders };
