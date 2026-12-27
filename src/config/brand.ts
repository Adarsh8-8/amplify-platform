export const BRAND_CONFIG = {
  name: process.env.NEXT_PUBLIC_BRAND_NAME || "AMPLIFY",
  legalName: "Amplify Music Technologies Inc.",
  domain: process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
  tagline: "Performance-driven music promotion and creator rewards.",
  supportEmail: "support@amplify-marketplace.example",
  pressEmail: "press@amplify-marketplace.example",
  defaultPlatformFeeBps: 2000, // 20.00%
  minPayoutCents: 2500, // $25.00 minimum withdrawal threshold
  demoModeLabel: "Demo Environment",
  socialLinks: {
    x: "https://x.com",
    youtube: "https://youtube.com",
    instagram: "https://instagram.com",
    linkedin: "https://linkedin.com",
  },
} as const;

export type BrandConfig = typeof BRAND_CONFIG;
