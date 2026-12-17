import "server-only";

// Share only an outstanding store-level lock lookup within this runtime.
// Never retain a completed decision or share a session/authorization result.
const pendingLocks = new Map<number, Promise<boolean>>();

async function readMasterLock(blogId: number): Promise<boolean> {
  try {
    const base = (process.env.MASTER_WP_URL || "").replace(/\/$/, "");
    const key = process.env.MASTER_API_KEY || "";
    if (!base || !key || !blogId) return false;

    const response = await fetch(
      `${base}/wp-json/letz/v1/master-vendors/${blogId}`,
      {
        headers: {
          Authorization: `Bearer ${key}`,
          "X-Letz-Master-Key": key,
        },
        cache: "no-store",
      }
    );
    if (!response.ok) return false;
    const parsed: unknown = await response.json().catch(() => null);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return false;
    const access = (parsed as Record<string, unknown>).dashboard_access;
    return Boolean(
      access && typeof access === "object" && !Array.isArray(access) &&
      (access as Record<string, unknown>).locked === true
    );
  } catch {
    // Preserve the existing lock-read failure behavior; policy changes are separate.
    return false;
  }
}

// Callers must first verify the signed session and authorize the selected store.
export function getMasterDashboardLocked(
  blogId: number,
  source: "proxy" | "layout"
): Promise<boolean> {
  const current = pendingLocks.get(blogId);
  if (current) {
    if (process.env.VERCEL_ENV === "preview") {
      console.info("[master-lock] join", { blogId, source });
    }
    return current;
  }
  if (process.env.VERCEL_ENV === "preview") {
    console.info("[master-lock] upstream", { blogId, source });
  }
  const lookup = readMasterLock(blogId).finally(() => {
    if (pendingLocks.get(blogId) === lookup) pendingLocks.delete(blogId);
  });
  pendingLocks.set(blogId, lookup);
  return lookup;
}
