import "server-only";
import { createHash } from "node:crypto";
import { importJWK, SignJWT, type JWK } from "jose";

import env from "./env.server";

export const API_TOKEN_PREFIX = "bf_";
const JWT_TTL_SECONDS = 300;

type SigningKey = { key: CryptoKey | Uint8Array; kid: string };

let signingKeyPromise: Promise<SigningKey> | null = null;

export function hashToken(token: string): string {
    const hash = createHash("sha256").update(token).digest("hex");
    return hash;
}

function loadSigningKey(): Promise<SigningKey> {
    if (!signingKeyPromise) {
        const { key_ops: _keyOps, ext: _ext, ...jwk } = JSON.parse(
            env.SUPABASE_JWT_PRIVATE_JWK
        ) as JWK;

        signingKeyPromise = importJWK(jwk, "ES256")
            .then((key) => ({ key, kid: jwk.kid as string }))
            .catch((error) => {
                signingKeyPromise = null; // para que un fallo no quede cacheado
                throw error;
            });
    }

    return signingKeyPromise;
}

export async function mintUserJwt(userId: string): Promise<string> {
    const now = Math.floor(Date.now() / 1000);
    const { key, kid } = await loadSigningKey();

    const jwt = await new SignJWT({
        role: "authenticated",
        aal: "aal1",
        amr: [{ method: "api_token", timestamp: now }],
    })
        .setProtectedHeader({ alg: "ES256", typ: "JWT", kid })
        .setSubject(userId)
        .setAudience("authenticated")
        .setIssuer(`${env.SUPABASE_URL}/auth/v1`)
        .setIssuedAt(now)
        .setExpirationTime(now + JWT_TTL_SECONDS)
        .sign(key);

    return jwt;
}