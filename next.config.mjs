/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    serverComponentsExternalPackages: [
      "puppeteer-core",
      "@sparticuz/chromium",
      "@prisma/client",
      "bcryptjs",
    ],
    outputFileTracingIncludes: {
      "/api/pdf": [
        "./node_modules/@fontsource/hind-siliguri/files/*.woff2",
        "./node_modules/@fontsource/plus-jakarta-sans/files/*.woff2",
        "./node_modules/@fontsource/jetbrains-mono/files/*.woff2",
        "./node_modules/@sparticuz/chromium/bin/**/*",
      ],
      "/api/master-charts/pdf": [
        "./node_modules/@fontsource/hind-siliguri/files/*.woff2",
        "./node_modules/@fontsource/plus-jakarta-sans/files/*.woff2",
        "./node_modules/@fontsource/jetbrains-mono/files/*.woff2",
        "./node_modules/@sparticuz/chromium/bin/**/*",
      ],
      "/api/admin/orders/[id]/pdf": [
        "./node_modules/@fontsource/hind-siliguri/files/*.woff2",
        "./node_modules/@fontsource/plus-jakarta-sans/files/*.woff2",
        "./node_modules/@fontsource/jetbrains-mono/files/*.woff2",
        "./node_modules/@sparticuz/chromium/bin/**/*",
      ],
    },
  },
};

export default nextConfig;
