import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_COOKIE, isAdminSession } from "@/lib/admin-session";

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const loggedIn = await isAdminSession(request.cookies.get(ADMIN_COOKIE)?.value);

  if (pathname === "/admin/entrar") {
    if (loggedIn) return NextResponse.redirect(new URL("/admin/agenda", request.url));
    return NextResponse.next();
  }

  if (!loggedIn) {
    const url = new URL("/admin/entrar", request.url);
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin", "/admin/:path*"],
};
