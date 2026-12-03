// src/lib/env.server.ts → solo para server actions y server components
// src/lib/env.server.ts
import "server-only";
import env, { assertEnv } from "./env";

const serverOnly = {
    SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY!,
    SUPABASE_JWT_PRIVATE_JWK: process.env.SUPABASE_JWT_PRIVATE_JWK!,
    PERSONAL_EMAIL: process.env.PERSONAL_EMAIL!,
} as const;

assertEnv(serverOnly);

const serverEnv = { ...env, ...serverOnly } as const;

export default serverEnv;