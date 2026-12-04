
'use server'

import { createServerClient } from "@/lib/supabase.server";
import { randomBytes, createHash } from "node:crypto";

const getUserData = async (supabase: Awaited<ReturnType<typeof createServerClient>>) => {
    const { data: userData, error } = await supabase.auth.getUser();

    if (error || !userData.user) {
        throw new Error("No se pudo obtener el usuario");
    }

    return userData.user;
};

// Obtener los metadatos del token activo
export async function getApiKeyMetadata() {

    const supabase = await createServerClient();
    const user = await getUserData(supabase);

    const { data, error } = await supabase
        .from("api_keys")
        .select("id, prefix, created_at, last_used_at")
        .eq("user_id", user.id)
        .is("revoked_at", null)
        .maybeSingle();

    if (error) {
        console.error("Error fetching API key:", error);
        throw new Error("No se pudo obtener el token");
    }

    if (!data) return null;

    return {
        id: data.id,
        prefix: data.prefix,
        createdAt: data.created_at,
        lastUsedAt: data.last_used_at
    };
}

// Crear una nueva API key
export async function createApiKey() {

    const supabase = await createServerClient();
    const user = await getUserData(supabase);

    // Generar token
    const prefix = `bf_${randomBytes(6).toString("hex")}`;
    const secret = randomBytes(32).toString("base64url");
    const token = `${prefix}_${secret}`;

    // Calcular hash SHA-256
    const hashedKey = createHash("sha256")
        .update(token)
        .digest("hex");

    // Guardar en Supabase
    const { data, error } = await supabase
        .from("api_keys")
        .insert({
            user_id: user.id,
            prefix,
            hashed_key: hashedKey
        })
        .select("id, prefix, created_at, last_used_at")
        .single();

    if (error) {
        console.error("Error creating API key:", error);
        throw new Error("No se pudo crear el token");
    }

    // Devolver el token original solamente en esta respuesta
    return {
        token,
        apiKey: {
            id: data.id,
            prefix: data.prefix,
            createdAt: data.created_at,
            lastUsedAt: data.last_used_at
        }
    };
}


export async function deleteApiKey(id: string) {

    const supabase = await createServerClient();
    const user = await getUserData(supabase);

    const { data, error } = await supabase
        .from("api_keys")
        .update({ revoked_at: new Date().toISOString() })
        .eq("id", id)
        .eq("user_id", user.id)
        .is("revoked_at", null)
        .select("id")
        .maybeSingle();

    if (error) {
        console.error("Error deleting API key:", error);
        throw new Error("No se pudo eliminar el token");
    }

    if (!data) {
        throw new Error("Token no encontrado o ya revocado");
    }

    return true;
}


export async function renewApiKey(id: string) {

    const supabase = await createServerClient();
    await getUserData(supabase);

    // Generar nuevo token
    const prefix = `bf_${randomBytes(6).toString("hex")}`;
    const secret = randomBytes(32).toString("base64url");
    const token = `${prefix}_${secret}`;

    // Calcular hash
    const hashedKey = createHash("sha256")
        .update(token)
        .digest("hex");

    // Renovar mediante RPC (operación atómica)
    const { data, error } = await supabase
        .rpc("renew_api_key", {
            p_key_id: id,
            p_prefix: prefix,
            p_hashed_key: hashedKey
        })
        .single();

    if (error) {
        console.error("Error renewing API key:", error);
        throw new Error("No se pudo renovar el token");
    }

    return {
        token,
        apiKey: {
            id: data.id,
            prefix: data.prefix,
            createdAt: data.created_at,
            lastUsedAt: data.last_used_at
        }
    };
}
