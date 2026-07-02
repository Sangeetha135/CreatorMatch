const { normalizeContentUrl } = require("./contentUrlValidation");

/**
 * Extract 11-character YouTube video id from common URL shapes.
 */
function extractYoutubeVideoId(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") return null;
  let urlStr;
  try {
    urlStr = normalizeContentUrl(rawUrl.trim());
    if (!urlStr) return null;
  } catch {
    return null;
  }

  try {
    const url = new URL(urlStr);
    const host = url.hostname.replace(/^www\./i, "").toLowerCase();

    if (host === "youtu.be") {
      const id = url.pathname.replace(/^\//, "").split("/")[0];
      return /^[\w-]{11}$/.test(id) ? id : null;
    }

    if (host === "youtube.com" || host.endsWith(".youtube.com")) {
      const v = url.searchParams.get("v");
      if (v && /^[\w-]{11}$/.test(v)) return v;

      const parts = url.pathname.split("/").filter(Boolean);
      for (let i = 0; i < parts.length; i++) {
        const seg = parts[i];
        if (
          (seg === "embed" ||
            seg === "shorts" ||
            seg === "live" ||
            seg === "v") &&
          parts[i + 1]
        ) {
          const id = parts[i + 1].split("?")[0];
          if (/^[\w-]{11}$/.test(id)) return id;
        }
      }
    }
  } catch {
    return null;
  }

  return null;
}

module.exports = { extractYoutubeVideoId };
