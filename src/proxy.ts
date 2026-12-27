import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { DEMO_SESSION_COOKIE } from "@/lib/auth/session";
import { getStartupDiagnostics } from "@/lib/startup/config-check";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const diag = getStartupDiagnostics();
  if (
    diag.mode === "misconfigured" &&
    pathname.startsWith("/api/") &&
    pathname !== "/api/health"
  ) {
    return NextResponse.json(
      {
        error: "Server configuration incomplete.",
        details: diag.errors,
      },
      { status: 503 }
    );
  }

  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  if (isSupabaseConfigured()) {
    // Clear any leftover demo cookie whenever live Supabase auth is active.
    if (request.cookies.has(DEMO_SESSION_COOKIE)) {
      response.cookies.delete(DEMO_SESSION_COOKIE);
    }

    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return request.cookies.getAll();
          },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value }) => {
              request.cookies.set(name, value);
            });
            response = NextResponse.next({
              request,
            });
            cookiesToSet.forEach(({ name, value, options }) => {
              response.cookies.set(name, value, options);
            });
          },
        },
      }
    );

    // Refresh the Supabase auth session if expired so Server Components stay in sync.
    await supabase.auth.getUser();
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|wav|mp3)$).*)",
  ],
};
