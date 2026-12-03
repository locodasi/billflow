// src/lib/env.ts
const env = {
    SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL!,
    SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    APP_URL: process.env.NEXT_PUBLIC_APP_URL!,
    FROM_INVOICE_ADRESS: process.env.NEXT_PUBLIC_FROM_INVOICE_ADRESS!,
} as const;

export function assertEnv(vars: Record<string, string | undefined>) {
    Object.entries(vars).forEach(([key, value]) => {
        if (!value) throw new Error(`Missing environment variable: ${key}`);
    });
}

assertEnv(env);

export default env;