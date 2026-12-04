// src/proxy.ts
import { createServerClient } from "@supabase/ssr";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import env from "@/lib/env";

const ADMIN_ONLY_ROUTES = [
    "/clients",
    "/metrics/global",
    // agregás las que necesites
];

const PUBLIC_ROUTES = [
    "/login",
    "/set-password",
    "/link-invalid",
    // agregá otras rutas públicas de auth que tengas (recovery, etc.)
];

export async function proxy(req: NextRequest) {
    let res = NextResponse.next({
        request: {
            headers: req.headers,
        },
    });

    const supabase = createServerClient(
        env.SUPABASE_URL,
        env.SUPABASE_PUBLISHABLE_KEY,
        {
            cookies: {
                getAll() {
                    return req.cookies.getAll();
                },
                setAll(cookiesToSet) {
                    cookiesToSet.forEach(({ name, value }) =>
                        req.cookies.set(name, value)
                    );
                    res = NextResponse.next({
                        request: req,
                    });
                    cookiesToSet.forEach(({ name, value, options }) =>
                        res.cookies.set(name, value, options)
                    );
                },
            },
        }
    );

    const { data } = await supabase.auth.getClaims();
    const claims = data?.claims;


    const isAuth = !!claims;
    const pathname = req.nextUrl.pathname;
    const isPublicRoute = PUBLIC_ROUTES.some(route => pathname.startsWith(route));
    const isLoginPage = pathname.startsWith("/login");
    const isApiRoute = pathname.startsWith("/api/");

    if (!isAuth && !isPublicRoute && !isApiRoute) {
        return NextResponse.redirect(new URL("/login", req.url));
    }

    if (isAuth && isLoginPage) {
        return NextResponse.redirect(new URL("/invoices", req.url));
    }

    const isAdminZone = ADMIN_ONLY_ROUTES.some(route =>
        req.nextUrl.pathname.startsWith(route)
    );

    const role = claims?.app_metadata?.role;

    if (isAuth && isAdminZone && role !== "admin") {
        return NextResponse.redirect(new URL("/invoices", req.url));
    }

    return res;
}

export const config = {
    matcher: [
        "/((?!_next/static|_next/image|favicon.ico|icons|pwa|manifest.webmanifest|sw.js).*)",
    ],
};
