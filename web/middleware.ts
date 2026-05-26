import { NextResponse, type NextRequest } from "next/server";

// Decode JWT payload without verifying signature (verification happens server-side in FastAPI).
// We use this only to short-circuit obviously-unauthorised navigation to /farmer/*.
function readRole(token: string | undefined): string | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const payload = JSON.parse(
      Buffer.from(parts[1].replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf-8"),
    );
    return payload.role ?? null;
  } catch {
    return null;
  }
}

export function middleware(req: NextRequest) {
  const path = req.nextUrl.pathname;
  if (path.startsWith("/farmer")) {
    const token = req.cookies.get("cashew_access")?.value;
    if (readRole(token) !== "farmer") {
      const login = new URL("/login", req.url);
      login.searchParams.set("next", path);
      return NextResponse.redirect(login);
    }
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/farmer/:path*"],
};
