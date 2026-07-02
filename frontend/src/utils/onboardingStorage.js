const STORAGE_KEY = "collab_platform_onboarding_v1";

function readMap() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function hasCompletedOnboardingTour(userId) {
  if (!userId) return true;
  const map = readMap();
  return !!map[String(userId)];
}

export function markOnboardingTourComplete(userId) {
  if (!userId) return;
  const map = readMap();
  map[String(userId)] = true;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
}
