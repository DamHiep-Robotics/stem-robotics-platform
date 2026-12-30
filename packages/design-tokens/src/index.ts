/**
 * Shared design tokens for apps/public-web, apps/admin-web, and apps/mobile.
 * Rule: Never communicate status with color alone — always pair tone + label.
 */

export const colors = {
  brand: {
    primary: "#0F62FE",
    primaryDark: "#0043CE",
    accent: "#00B8D9",
  },
  neutral: {
    bg: "#F8FAFC",
    surface: "#FFFFFF",
    border: "#E2E8F0",
    text: "#0F172A",
    textMuted: "#475569",
  },
  status: {
    success: { bg: "#DCFCE7", fg: "#166534" },
    warning: { bg: "#FEF9C3", fg: "#854D0E" },
    danger: { bg: "#FEE2E2", fg: "#991B1B" },
    info: { bg: "#DBEAFE", fg: "#1E40AF" },
    neutral: { bg: "#F1F5F9", fg: "#334155" },
  },
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radius = {
  sm: 6,
  md: 10,
  lg: 14,
  pill: 999,
} as const;

export const statusLabelsVi = {
  pending_review: { label: "Chờ duyệt", tone: "warning" },
  approved: { label: "Đã duyệt", tone: "success" },
  rejected: { label: "Từ chối", tone: "danger" },
  locked: { label: "Đã khóa", tone: "info" },
  released: { label: "Đã phát hành", tone: "success" },
  missing_checkout: { label: "Thiếu check-out", tone: "danger" },
  outside_geofence: { label: "Ngoài phạm vi GPS", tone: "warning" },
  low_accuracy: { label: "GPS sai số cao", tone: "warning" },
  within_geofence: { label: "Hợp lệ GPS", tone: "success" },
  pending_replacement_consent: { label: "Chờ GV thay xác nhận", tone: "info" },
  pending_manager_approval: { label: "Chờ quản lý duyệt", tone: "warning" },
} as const;
