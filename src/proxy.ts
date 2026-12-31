import {personal as personalGuides,business as businessGuides} from "@/lib/marketing/products";
import {testerGate} from "./lib/security/testerGate";
import { NextRequest, NextResponse } from "next/server";

// Two Content-Security-Policy tiers, chosen per request path:
//
//  • The authenticated app (wallet, cards, KYC, admin, everything that touches
//    money or PII) gets a STRICT nonce CSP: `script-src 'nonce-…'
//    'strict-dynamic'` — no 'unsafe-inline', so an injected inline <script>
//    can't run. This requires per-request (dynamic) rendering.
//
//  • The pure public marketing pages (landing, product/company pages, help,
//    legal) get a cache-friendly CSP without a nonce, so they can be STATICALLY
//    generated and served from the CDN — fast. These pages carry no session, no
//    user data and no reflected input, so allowing inline scripts there is low
//    risk. 'unsafe-inline' is scoped to script-src only; object-src, base-uri,
//    frame-ancestors etc. stay locked down.
//
// Login/signup are deliberately treated as app (strict) even though they're
// public — they handle credentials.

const PROTECTED_API_PREFIXES = ["/api/keepalive", "/api/cron", "/api/webhooks", "/api/v1"];

function isStateChangingMethod(method: string): boolean {
  return ["POST", "PUT", "PATCH", "DELETE"].includes(method.toUpperCase());
}

function isSameOriginRequest(request: NextRequest): boolean {
  const origin = request.headers.get("origin") ?? request.headers.get("referer");
  if (!origin) return false;
  try {
    return new URL(origin).origin === request.nextUrl.origin;
  } catch {
    return false;
  }
}

function shouldEnforceCsrf(request: NextRequest): boolean {
  if (!request.nextUrl.pathname.startsWith("/api/")) return false;
  if (!isStateChangingMethod(request.method)) return false;

  const pathname = request.nextUrl.pathname;
  if (PROTECTED_API_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(prefix + "/"))) return false;

  return true;
}

const MARKETING_PATHS = new Set([
  "/",
  "/personal",
  "/landing",
  ...personalGuides.map(p=>"/personal/"+p.slug),
  ...businessGuides.map(p=>"/business-solutions/"+p.slug),
  "/business-solutions",
  "/connectivity",
  "/pricing",
  "/about",
  "/referrals",
  "/ambassadors",
  "/influencers",
  "/creator-club",
  "/help",
  "/help/videos",
  "/faq",
  "/terms",
  "/privacy",
]);

function isPublicMarketing(pathname: string): boolean {
  if (MARKETING_PATHS.has(pathname)) return true;
  // /company, /company/careers, /company/blog and blog posts
  if (pathname === "/company" || pathname.startsWith("/company/")) return true;
  return false;
}

const COMMON_DIRECTIVES = (isDev: boolean) => [
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  `connect-src 'self'${isDev ? " ws: wss:" : ""}`,
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
];

export function proxy(request: NextRequest) {
  const isDev = process.env.NODE_ENV !== "production";

  const gate=testerGate(request.headers.get("authorization"));
  if(gate==="deny")return new NextResponse("Tester sign-in required.",{
    status:401,headers:{"WWW-Authenticate":'Basic realm="Raviion test access"',"Cache-Control":"private, no-store"}
  });

  if (shouldEnforceCsrf(request) && !isSameOriginRequest(request)) {
    return NextResponse.json({ error: "csrf validation failed" }, { status: 403 });
  }

  const path=request.nextUrl.pathname;
  const requestHeaders = new Headers(request.headers);
  if(gate==="allow")requestHeaders.delete("authorization");
  // Never take the product boundary from a caller-supplied header or referrer.
  const scoped=path.startsWith("/api/business-account/");
  const business=scoped||path==="/api/workspaces"||path.startsWith("/api/business/")||
    path==="/business"||path.startsWith("/business/")||path.startsWith("/business-account/");
  requestHeaders.set("x-ravion-portal",business?"business":"personal");
  if(path.startsWith("/api/"))return NextResponse.next({request:{headers:requestHeaders}});
  if((path==="/login"||path==="/signup")&&/^\/business(?:\/|$)/.test(request.nextUrl.searchParams.get("next")||"")){
    const target=request.nextUrl.clone();
    target.pathname="/business-"+path.slice(1);
    return NextResponse.redirect(target);
  }

  // ---- Public marketing pages: relaxed, static-cacheable CSP (no nonce) ----
  if (isPublicMarketing(request.nextUrl.pathname)) {
    const csp = [
      "default-src 'self'",
      `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
      ...COMMON_DIRECTIVES(isDev),
    ].join("; ");
    const res = gate==="allow"?NextResponse.next({request:{headers:requestHeaders}}):NextResponse.next();
    res.headers.set("Content-Security-Policy", csp);
    res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
    res.headers.set("X-Content-Type-Options", "nosniff");
    res.headers.set("X-Frame-Options", "DENY");
    return res;
  }

  // ---- App / auth / admin: strict nonce CSP with strict-dynamic ----
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = [
    "default-src 'self'",
    `script-src 'nonce-${nonce}' 'strict-dynamic' 'self'${isDev ? " 'unsafe-eval'" : ""}`,
    ...COMMON_DIRECTIVES(isDev),
  ].join("; ");

  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("x-konek-path", request.nextUrl.pathname);
  requestHeaders.set("Content-Security-Policy", csp);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  return response;
}

export const config = {
  matcher: [
    "/api/:path*",
    {
      source:
        "/((?!api|_next/static|_next/image|favicon.ico|manifest.json|sw.js|workbox-|fallback-|.*\\.(?:png|jpg|jpeg|gif|svg|ico|webp|txt|xml|json|js|woff2?)$).*)",

    },
  ],
};
