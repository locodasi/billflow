import { NextResponse } from "next/server";
import { withAuth, HttpError } from "@/lib/api-auth.server";

export const GET = withAuth(async (_request, { supabase }) => {
    const { data, error } = await supabase.from("invoices").select("*");
    if (error) throw new HttpError(500, error.message);

    return NextResponse.json(data);
});

//En uso normal incluso action
// const auth = await getAuthFromRequest(request);
// if (!auth) return unauthorized();

// export async function GET() {
//     return NextResponse.json({ status: "ok" });
// }

// export const GET = withAuth(async () => {
//     return NextResponse.json({ ok: true });
// });

// export const GET = withAuth(async (_request, { supabase }) => {
//     const { data, error } = await supabase.from("invoices").select("*");
//     if (error) throw new HttpError(500, error.message);

//     return NextResponse.json(data);
// });

// export const POST = withAuth(
//     async (_request, { supabase }) => {
//         const { error } = await supabase.from("settings").update({ theme: "dark" });
//         if (error) throw new HttpError(500, error.message);

//         return NextResponse.json({ ok: true });
//     },
//     { allowApiToken: false }
// );

// type Ctx = { params: Promise<{ id: string }> };

// export const GET = withAuth<Ctx>(async (_request, { supabase }, { params }) => {
//     const { id } = await params;
//     const { data, error } = await supabase.from("invoices").select("*").eq("id", id).single();
//     if (error) throw new HttpError(404, "not_found");

//     return NextResponse.json(data);
// });