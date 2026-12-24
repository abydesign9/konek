import withPWAInit from "next-pwa";

// No production programme is approved at this checkpoint. Reject attempts
// to start a live deployment with simulator overrides or an enabled route.
if (process.env.NODE_ENV === "production" || process.env.VERCEL_ENV || process.env.APP_ENV === "production") {
  if (process.env.ENABLE_MOCKS === "true" || process.env.KONEK_LIVE_ROUTES?.trim()) {
    throw new Error("Unapproved production programme or simulation override");
  }
}

const withPWA = withPWAInit({
  dest: "public",
  // Only immutable build resources get runtime caching. Workbox otherwise
  // falls back to a prior account's responses when a request times out.
  cacheStartUrl: false,
  dynamicStartUrl: false,
  runtimeCaching: [
    {
      urlPattern: ({url}) => url.origin === self.location.origin && url.pathname.startsWith("/_next/static/"),
      handler: "CacheFirst",
      options: {cacheName:"konek-build-assets",expiration:{maxEntries:120,maxAgeSeconds:604800}},
    },
    {
      urlPattern: ({url}) => url.origin === self.location.origin,
      handler: "NetworkOnly",
      method: "GET",
    },
  ],
  disable: process.env.NODE_ENV === "development",
  // Don't let the precache manifest enumerate the app's route map — especially
  // the admin console. Precaching those chunks both leaks the surface and serves
  // no offline value (admin/api are online-only). App-shell/public assets still
  // precache normally.
  buildExcludes: [
    /app-build-manifest\.json$/,
    /middleware-manifest\.json$/,
    /_buildManifest\.js$/,
    /_ssgManifest\.js$/,
    /\/admin\//,
    /server\/.*$/,
  ],
});

// The Content-Security-Policy is set per-request in src/middleware.ts because it
// carries a nonce (see that file). Everything below is request-independent and
// stays here as static headers applied to every route.
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-DNS-Prefetch-Control", value: "off" },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Restricted build environments cannot signal separate worker processes.
  ...(process.env.KONEK_BUILD_THREADS === "1"
    ? {
        experimental: { workerThreads: true, cpus: 2 },
        // Filesystem snapshots traverse directories outside the isolated lab.
        // Keep compiler caching in memory without widening filesystem access.
        webpack(config) {
          config.cache = { type: "memory" };
          return config;
        },
      }
    : {}),
  poweredByHeader: false, // don't advertise the framework
  // Lint runs in CI/dev; don't let a cosmetic lint rule block a production deploy.
  eslint: { ignoreDuringBuilds: true },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      {
        // Sensitive JSON (balances, PII, tokens) must never be cached by the
        // browser, a shared CDN, or the service worker.
        source: "/api/:path*",
        headers: [{ key: "Cache-Control", value: "no-store, no-cache, must-revalidate" }],
      },
    ];
  },
};

export default withPWA(nextConfig);
