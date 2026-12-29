// No production programme is approved at this checkpoint. Reject attempts
// to start a live deployment with simulator overrides or an enabled route.
if (process.env.NODE_ENV === "production" || process.env.VERCEL_ENV || process.env.APP_ENV === "production") {
  if (process.env.ENABLE_MOCKS === "true" || process.env.KONEK_LIVE_ROUTES?.trim()) {
    throw new Error("Unapproved production programme or simulation override");
  }
}

// The Content-Security-Policy is set per-request in src/proxy.ts because it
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
  outputFileTracingRoot: process.cwd(),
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

export default nextConfig;
