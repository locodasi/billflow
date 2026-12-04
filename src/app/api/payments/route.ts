import { NextResponse } from "next/server";

import { withAuth, HttpError } from "@/lib/api-auth.server";

import { UploadPayload } from "@/app/(dashboard)/payments/_components/modals/UploadMode";
import { InvoiceSummary } from "@/types/Invoice";
import { createPayment, PaymentError } from "@/lib/payments/create-payments";

export const GET = withAuth(async (_request, { supabase }) => {

    throw new HttpError(500, "Not implemented");

    // const { data, error } = await supabase.from("payments").select("*"); 
    // if (error) throw new HttpError(500, error.message);

    // return NextResponse.json(data);
});

export const POST = withAuth(async (request, { supabase }) => {
    const formData = await request.formData();

    const data: UploadPayload = {
        paymentNumber: {
            value: String(formData.get("paymentNumber") ?? ""),
            automatic: false,
        },
        amount: {
            value: Number(formData.get("amount")),
            automatic: false,
        },
        currency: {
            value: String(formData.get("currency") ?? ""),
            automatic: false,
        },
        notes: String(formData.get("notes") ?? ""),
        file: formData.get("file") instanceof File
            ? formData.get("file") as File
            : null,
        payment_method: String(formData.get("payment_method") ?? ""),
        invoicesToPay: JSON.parse(
            String(formData.get("invoicesToPay") ?? "[]")
        ).map((id: string) => ({ id })) as InvoiceSummary[],
    };

    const projectId = String(formData.get("projectId") ?? "");

    try {
        const payment = await createPayment({
            data,
            projectId,
            supabase,
        });

        return NextResponse.json(payment, { status: 201 });
    } catch (error) {
        if (error instanceof PaymentError) {
            const status = error.code === "NOT_FOUND"
                ? 404
                : error.code === "CONFLICT"
                    ? 409
                    : 400;

            throw new HttpError(status, error.message);
        }

        throw error;
    }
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