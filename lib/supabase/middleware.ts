import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isSupabaseConfigured, requireSupabaseConfig } from "@/lib/supabase/config";
import { LOCAL_SESSION_COOKIE } from "@/lib/auth/constants";

const AUTH_PAGES = new Set(["/login", "/signup"]);

function redirectWithCookies(url: URL, response: NextResponse) {
  const redirect = NextResponse.redirect(url);
  response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
  redirect.headers.set("Cache-Control", "private, no-store");
  return redirect;
}

export async function updateSession(request: NextRequest) {
  const path = request.nextUrl.pathname;
  if (!isSupabaseConfigured()) {
    if (path.startsWith("/app") && !request.cookies.get(LOCAL_SESSION_COOKIE)?.value) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/login";
      loginUrl.search = "";
      loginUrl.searchParams.set("next", path);
      const redirect = NextResponse.redirect(loginUrl);
      redirect.headers.set("Cache-Control", "private, no-store");
      return redirect;
    }
    const response = NextResponse.next({ request });
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  }

  let response = NextResponse.next({ request });
  const { url, key } = requireSupabaseConfig();
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
        Object.entries(headers).forEach(([name, value]) =>
          response.headers.set(name, value),
        );
      },
    },
  });

  // getUser performs a server round trip and returns a freshly validated user.
  // Never authorize from getSession(), whose cookie payload is not revalidated.
  const { data: { user } } = await supabase.auth.getUser();
  if (!user && path.startsWith("/app")) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.search = "";
    loginUrl.searchParams.set("next", path);
    return redirectWithCookies(loginUrl, response);
  }

  if (user && AUTH_PAGES.has(path)) {
    const appUrl = request.nextUrl.clone();
    appUrl.pathname = "/app";
    appUrl.search = "";
    return redirectWithCookies(appUrl, response);
  }

  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
