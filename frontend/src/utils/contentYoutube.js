/**
 * After approval, creators add `publishedYoutubeUrl` (new flow).
 * Legacy rows may still have urlType "youtube" on the review link.
 */

export function needsPublishedYoutubeLink(content) {
  if (!content || content.status !== "approved") return false;
  if (content.publishedYoutubeUrl) return false;
  if (content.urlType === "youtube") return false;
  return true;
}

export function contentShowsYoutubeAnalytics(content) {
  if (!content) return false;
  if (content.publishedYoutubeUrl) return true;
  if (
    content.status === "approved" &&
    content.urlType === "youtube" &&
    content.contentUrl
  ) {
    return true;
  }
  return false;
}
