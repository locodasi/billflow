import "server-only";
import { NextResponse, after } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/types/supabase";
import { createAdminClient, createBearerClient, createServerClient } from "./supabase.server";
import { API_TOKEN_PREFIX, hashToken, mintUserJwt } from "./api-token.server";

// ---------- Tipos y errores ----------

export type RequestAuth = {
    supabase: SupabaseClient<Database>;
    userId: string;
    via: "cookie" | "bearer" | "api_token";
};

export type RequireAuthOptions = { allowApiToken?: boolean };

export class HttpError extends Error {
    status: number;

    constructor(status: number, message: string) {
        super(message);
        this.status = status;
    }
}

// ---------- Auxiliares ----------

function extractBearer(request: Request): string | null {
    const header = request.headers.get("authorization");
    const match = header?.match(/^Bearer\s+(.+)$/i);
    const token = match ? match[1].trim() : null;

    return token;
}

async function resolveApiToken(rawToken: string): Promise<string | null> {
    const admin = createAdminClient();

    const { data } = await admin
        .from("api_keys")
        .select("id, user_id, revoked_at")
        .eq("hashed_key", hashToken(rawToken))
        .maybeSingle();

    const isValid =
        !!data &&
        !data.revoked_at;

    if (isValid) {
        after(async () => {
            await admin
                .from("api_keys")
                .update({ last_used_at: new Date().toISOString() })
                .eq("id", data.id);
        });
    }

    const userId = isValid ? data.user_id : null;

    return userId;
}

// ---------- Función principal ----------

export async function getAuthFromRequest(request: Request): Promise<RequestAuth | null> {
    const token = extractBearer(request);
    let auth: RequestAuth | null = null;

    if (!token) {
        // Sin header: sesión por cookie
        const supabase = await createServerClient();
        const { data } = await supabase.auth.getUser();
        if (data.user) auth = { supabase, userId: data.user.id, via: "cookie" };
    } else if (token.startsWith(API_TOKEN_PREFIX)) {
        // API token propio → se convierte en JWT
        const userId = await resolveApiToken(token);
        if (userId) {
            const jwt = await mintUserJwt(userId);
            auth = { supabase: createBearerClient(jwt), userId, via: "api_token" };
        }
    } else {
        // JWT de Supabase pasado directo: se valida contra Auth
        const supabase = createBearerClient(token);
        const { data } = await supabase.auth.getUser(token);
        if (data.user) auth = { supabase, userId: data.user.id, via: "bearer" };
    }

    return auth;
}

export function unauthorized(): NextResponse {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
}

export async function requireAuth(
    request: Request,
    options: RequireAuthOptions = {}
): Promise<RequestAuth> {
    const { allowApiToken = true } = options;
    const auth = await getAuthFromRequest(request);

    if (!auth) throw new HttpError(401, "unauthorized");
    if (auth.via === "api_token" && !allowApiToken) {
        throw new HttpError(403, "api_token_not_allowed");
    }

    return auth;
}

// ---------- Wrapper para route handlers ----------

type AuthedHandler<C> = (
    request: Request,
    auth: RequestAuth,
    context: C
) => Promise<Response>;

export function withAuth<C = unknown>(handler: AuthedHandler<C>, options?: RequireAuthOptions) {
    async function route(request: Request, context: C): Promise<Response> {
        let response: Response;

        try {
            const auth = await requireAuth(request, options);
            response = await handler(request, auth, context);
        } catch (error) {
            if (error instanceof HttpError) {
                response = NextResponse.json({ error: error.message }, { status: error.status });
            } else {
                console.error(error);
                response = NextResponse.json({ error: "internal_error" }, { status: 500 });
            }
        }

        return response;
    }

    return route;
}