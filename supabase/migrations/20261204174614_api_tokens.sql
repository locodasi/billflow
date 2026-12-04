
  create table "public"."api_keys" (
    "id" uuid not null default gen_random_uuid(),
    "user_id" uuid not null,
    "name" text not null default 'API Key'::text,
    "prefix" text not null,
    "hashed_key" text not null,
    "created_at" timestamp with time zone not null default now(),
    "last_used_at" timestamp with time zone,
    "revoked_at" timestamp with time zone
      );


alter table "public"."api_keys" enable row level security;

CREATE UNIQUE INDEX api_keys_hashed_key_key ON public.api_keys USING btree (hashed_key);

CREATE UNIQUE INDEX api_keys_pkey ON public.api_keys USING btree (id);

CREATE INDEX idx_api_keys_prefix ON public.api_keys USING btree (prefix);

CREATE INDEX idx_api_keys_user_id ON public.api_keys USING btree (user_id);

alter table "public"."api_keys" add constraint "api_keys_pkey" PRIMARY KEY using index "api_keys_pkey";

alter table "public"."api_keys" add constraint "api_keys_hashed_key_key" UNIQUE using index "api_keys_hashed_key_key";

alter table "public"."api_keys" add constraint "api_keys_user_id_fkey" FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE not valid;

alter table "public"."api_keys" validate constraint "api_keys_user_id_fkey";

set check_function_bodies = off;

CREATE OR REPLACE FUNCTION public.renew_api_key(p_key_id uuid, p_prefix text, p_hashed_key text)
 RETURNS TABLE(id uuid, prefix text, created_at timestamp with time zone, last_used_at timestamp with time zone)
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE
    v_id UUID;
    v_prefix TEXT;
    v_created_at TIMESTAMPTZ;
    v_last_used_at TIMESTAMPTZ;
    v_rows INTEGER;
BEGIN
    -- Revocar el token anterior
    UPDATE public.api_keys
    SET revoked_at = NOW()
    WHERE api_keys.id = p_key_id
      AND api_keys.user_id = auth.uid()
      AND api_keys.revoked_at IS NULL;

    GET DIAGNOSTICS v_rows = ROW_COUNT;

    IF v_rows = 0 THEN
        RAISE EXCEPTION 'Token no encontrado o ya revocado';
    END IF;

    -- Crear el nuevo token
    INSERT INTO public.api_keys (
        user_id,
        prefix,
        hashed_key
    )
    VALUES (
        auth.uid(),
        p_prefix,
        p_hashed_key
    )
    RETURNING
        api_keys.id,
        api_keys.prefix,
        api_keys.created_at,
        api_keys.last_used_at
    INTO
        v_id,
        v_prefix,
        v_created_at,
        v_last_used_at;

    RETURN QUERY
    SELECT v_id, v_prefix, v_created_at, v_last_used_at;
END;
$function$
;

grant delete on table "public"."api_keys" to "anon";

grant insert on table "public"."api_keys" to "anon";

grant references on table "public"."api_keys" to "anon";

grant select on table "public"."api_keys" to "anon";

grant trigger on table "public"."api_keys" to "anon";

grant truncate on table "public"."api_keys" to "anon";

grant update on table "public"."api_keys" to "anon";

grant delete on table "public"."api_keys" to "authenticated";

grant insert on table "public"."api_keys" to "authenticated";

grant references on table "public"."api_keys" to "authenticated";

grant select on table "public"."api_keys" to "authenticated";

grant trigger on table "public"."api_keys" to "authenticated";

grant truncate on table "public"."api_keys" to "authenticated";

grant update on table "public"."api_keys" to "authenticated";

grant delete on table "public"."api_keys" to "service_role";

grant insert on table "public"."api_keys" to "service_role";

grant references on table "public"."api_keys" to "service_role";

grant select on table "public"."api_keys" to "service_role";

grant trigger on table "public"."api_keys" to "service_role";

grant truncate on table "public"."api_keys" to "service_role";

grant update on table "public"."api_keys" to "service_role";


  create policy "Users can manage their own API keys"
  on "public"."api_keys"
  as permissive
  for all
  to authenticated
using ((auth.uid() = user_id))
with check ((auth.uid() = user_id));



