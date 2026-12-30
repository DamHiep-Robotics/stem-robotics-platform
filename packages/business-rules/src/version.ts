import type { AppUpdateMode } from "@stem/types";

export function compareSemver(a: string, b: string): number {
  const pa = a.split(".").map((n) => Number.parseInt(n, 10));
  const pb = b.split(".").map((n) => Number.parseInt(n, 10));
  for (let i = 0; i < 3; i += 1) {
    const va = pa[i] ?? 0;
    const vb = pb[i] ?? 0;
    if (va < vb) return -1;
    if (va > vb) return 1;
  }
  return 0;
}

export function resolveAppUpdateMode(
  currentVersion: string,
  minSupportedVersion: string,
  latestVersion: string,
): AppUpdateMode {
  if (compareSemver(currentVersion, minSupportedVersion) < 0) return "force";
  if (compareSemver(currentVersion, latestVersion) < 0) return "soft";
  return "none";
}
