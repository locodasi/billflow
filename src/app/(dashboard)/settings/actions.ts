'use server'

import { createServerClient } from "@/lib/supabase.server";
import { Language } from "@/stores/userStore";
import { SupabaseClient } from "@supabase/supabase-js";

export const getUserData = async (supabase: SupabaseClient) => {
    const { data: userData, error } = await supabase.auth.getUser();

    if (error || !userData.user) {
        console.error("Error fetching user:", error);
        throw new Error("No se pudo obtener el usuario");
    }

    return userData.user;
}

export async function updateUserLanguage(language: Language) {

    const supabase = await createServerClient();

    const user = await getUserData(supabase);

    const {data, error} = await supabase.from("profiles").update({ language }).eq("id", user.id);

    if (error){
        console.error("Error updating language:", error);
    }

    return data;
}

export async function updateUserSettings(path: string[], value: boolean) {
    const supabase = await createServerClient();

    const user = await getUserData(supabase);

    const { error } = await supabase.rpc("update_profile_setting", {
        p_profile_id: user.id,
        p_path: path,
        p_value: value,
    });

    if (error) {
        console.error("Error updating settings:", error);
        throw new Error(`Error al actualizar settings: ${error.message}`);
    }
}