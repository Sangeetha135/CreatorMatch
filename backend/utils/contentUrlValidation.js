/**
 * Validates that a submitted content URL matches the selected urlType (hostname rules).
 */

const ALLOWED_CONTENT_URL_TYPES = [
  "youtube",
  "googledrive",
  "dropbox",
  "onedrive",
  "instagram",
  "other",
];

function normalizeContentUrl(input) {
  if (input == null || typeof input !== "string") return null;
  const s = input.trim();
  if (!s) return null;
  if (/^https?:\/\//i.test(s)) return s;
  return `https://${s}`;
}

function isValidHttpUrl(string) {
  try {
    const u = new URL(normalizeContentUrl(string));
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * @param {string} contentUrl - raw or normalized URL
 * @param {string} urlType - one of ALLOWED_CONTENT_URL_TYPES
 */
function contentUrlMatchesUrlType(contentUrl, urlType) {
  if (!ALLOWED_CONTENT_URL_TYPES.includes(urlType)) return false;
  const normalized = normalizeContentUrl(contentUrl);
  if (!normalized) return false;

  if (urlType === "other") {
    return isValidHttpUrl(contentUrl);
  }

  let url;
  try {
    url = new URL(normalized);
  } catch {
    return false;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return false;

  const host = url.hostname.toLowerCase();

  switch (urlType) {
    case "youtube":
      return (
        host === "youtu.be" ||
        host === "youtube.com" ||
        host === "m.youtube.com" ||
        host.endsWith(".youtube.com") ||
        host.endsWith("youtube-nocookie.com")
      );
    case "googledrive":
      return (
        host === "drive.google.com" ||
        host === "docs.google.com" ||
        host === "docs.googleusercontent.com"
      );
    case "dropbox":
      return (
        host.includes("dropbox.com") || host.includes("dropboxusercontent.com")
      );
    case "onedrive":
      return (
        host.includes("onedrive.live.com") ||
        host.includes("1drv.ms") ||
        host.includes("sharepoint.com")
      );
    case "instagram":
      return host === "instagram.com" || host.endsWith(".instagram.com");
    default:
      return false;
  }
}

module.exports = {
  ALLOWED_CONTENT_URL_TYPES,
  normalizeContentUrl,
  contentUrlMatchesUrlType,
  isValidHttpUrl,
};
