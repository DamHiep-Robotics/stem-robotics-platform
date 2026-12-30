import type { ExpoConfig } from "expo/config";

const config: ExpoConfig = {
  name: "STEM Robotics Platform",
  slug: "stem-robotics-platform",
  version: "0.1.0",
  orientation: "portrait",
  scheme: "stemrobotics",
  userInterfaceStyle: "automatic",
  ios: {
    supportsTablet: true,
    infoPlist: {
      NSLocationWhenInUseUsageDescription:
        "Ứng dụng chỉ sử dụng vị trí khi bạn chủ động bấm Check-in hoặc Check-out buổi dạy.",
      NSCameraUsageDescription:
        "Ứng dụng sử dụng camera để quét mã QR chấm công, chụp ảnh điểm danh lớp (khi bật) và báo cáo giảng dạy.",
      NSFaceIDUsageDescription:
        "Cho phép mở khóa nhanh phiên đăng nhập cá nhân trên thiết bị.",
    },
  },
  android: {
    permissions: [
      "ACCESS_FINE_LOCATION",
      "ACCESS_COARSE_LOCATION",
      "CAMERA",
      "USE_BIOMETRIC",
    ],
  },
  plugins: ["expo-router", "expo-secure-store", "expo-location"],
};

export default config;
