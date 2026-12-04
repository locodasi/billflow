
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";

import { getAvailableProjectCredits } from '@/lib/credits'
import { convertToUSD } from "@/lib/exchange-rate";


import { UploadPayload } from "@/app/(dashboard)/payments/_components/modals/UploadMode";
import { notificationService } from "@/lib/notifications/notification-service";
import { paymentsUploadedEmailTemplate } from "@/lib/notifications/templates/email/helper";
import serverEnv from "@/lib/env.server";

export class PaymentError extends Error {
    constructor(
        message: string,
        public code: "VALIDATION" | "NOT_FOUND" | "CONFLICT"
    ) {
        super(message);
        this.name = "PaymentError";
    }
}

type CreatePaymentParams = {
    data: UploadPayload;
    projectId: string;
    supabase: SupabaseClient<Database>;
};

export type UnpaidInvoice = {
    id: string
    outstanding_amount: number
}

export async function createPayment({
    data,
    projectId,
    supabase,
}: CreatePaymentParams) {
    // 1. Validaciones básicas
    if (!data.paymentNumber?.value?.trim()) {
        throw new PaymentError("Payment number requerido", "VALIDATION");
    }

    if (!data.amount?.value || data.amount.value <= 0) {
        throw new PaymentError("Amount debe ser mayor a 0", "VALIDATION");
    }

    if (!Number.isFinite(data.amount.value)) {
        throw new PaymentError("Amount inválido", "VALIDATION");
    }

    if (!data.currency?.value?.trim()) {
        throw new PaymentError("Currency requerido", "VALIDATION");
    }

    if (!data.file) {
        throw new PaymentError("Archivo PDF requerido", "VALIDATION");
    }

    if (!projectId) {
        throw new PaymentError("Project ID requerido", "VALIDATION");
    }

    // 2. Obtener proyecto
    const { data: project, error: projectError } = await supabase
        .from("projects")
        .select("id, name, currency")
        .eq("id", projectId)
        .single();

    if (projectError || !project) {
        throw new PaymentError("Proyecto no encontrado", "NOT_FOUND");
    }

    // 3. Validar moneda
    const paymentCurrency = data.currency.value.toUpperCase();
    const projectCurrency = project.currency.toUpperCase();

    if (paymentCurrency !== projectCurrency) {
        throw new PaymentError(
            `La moneda del pago (${paymentCurrency}) no coincide con la moneda del proyecto (${projectCurrency})`,
            "VALIDATION"
        );
    }

    // 4. Validar facturas contra el proyecto
    const invoiceIds = [
        ...new Set(data.invoicesToPay.map(invoice => invoice.id))
    ];

    const { data: invoicesToPay, error: invoicesError } = await supabase
        .from("invoice_summary")
        .select("id, outstanding_amount")
        .in("id", invoiceIds)
        .eq("project_id", projectId)
        .gt("outstanding_amount", 0)
        .order("created_at", { ascending: true });

    if (invoicesError) {
        throw new Error(`Error al obtener facturas: ${invoicesError.message}`);
    }

    // No aceptar IDs inexistentes, de otro proyecto o ya pagados
    if (invoicesToPay.length !== invoiceIds.length) {
        throw new PaymentError(
            "Una o más facturas no pertenecen al proyecto o ya no tienen saldo pendiente",
            "VALIDATION"
        );
    }

    // 5. Convertir a USD
    const { exchangeRate, amountUsd } = await convertToUSD(
        data.amount.value,
        paymentCurrency
    );

    // 6. Subir PDF
    const filePath = `${projectId}/payments/${data.paymentNumber.value}.pdf`;

    const { error: uploadError } = await supabase.storage
        .from("documents")
        .upload(filePath, await data.file.arrayBuffer(), {
            contentType: "application/pdf",
            upsert: false,
        });

    if (uploadError) {
        throw new PaymentError(
            `Upload fallido: ${uploadError.message}`,
            "CONFLICT"
        );
    }

    // 7. Insertar payment
    const { data: payment, error: insertError } = await supabase
        .from("payments")
        .insert({
            payment_number: data.paymentNumber.value,
            project_id: projectId,
            amount: data.amount.value,
            currency: paymentCurrency,
            notes: data.notes,
            receipt_pdf_path: filePath,
            status: "pending",
            payment_method: data.payment_method,
            exchange_rate_to_usd: exchangeRate,
            amount_usd: amountUsd,
        })
        .select()
        .single();

    if (insertError) {
        // Evitar dejar un PDF huérfano si falla el INSERT
        await supabase.storage
            .from("documents")
            .remove([filePath]);

        throw new Error(`Insert fallido: ${insertError.message}`);
    }

    // 8. Aplicar pago a facturas
    const unpaidInvoices = await payInvoicesWithPayment(
        payment.id,
        invoicesToPay as UnpaidInvoice[],
        data.amount.value,
        exchangeRate,
        supabase
    );

    await payInvoicesWithProjectCredits(
        project.id,
        payment.id,
        unpaidInvoices,
        exchangeRate,
        supabase
    );

    await sendPaymentNotification({
        amount: data.amount.value,
        currency: paymentCurrency,
        paymentNumber: data.paymentNumber.value,
        paymentId: payment.id,
        projectName: project.name ?? "Tu proyecto",
    });

    return payment;
}

export async function payInvoicesWithPayment(
    paymentId: string,
    invoices: UnpaidInvoice[],
    amount: number,
    exchangeRate: number,
    supabase: SupabaseClient
): Promise<UnpaidInvoice[]> {
    let remainingAmount = amount
    const unpaidInvoices: UnpaidInvoice[] = []

    for (const invoice of invoices) {
        if (remainingAmount <= 0) {
            unpaidInvoices.push(invoice)
            continue
        }

        if (invoice.outstanding_amount == null) {
            console.error(
                `outstanding_amount null para invoice ${invoice.id}, se omite`
            )
            unpaidInvoices.push(invoice)
            continue
        }

        const amountToPay = Math.min(
            invoice.outstanding_amount,
            remainingAmount
        )

        const { error } = await supabase
            .from("payment_invoices")
            .insert({
                payment_id: paymentId,
                invoice_id: invoice.id,
                amount_applied: amountToPay,
                amount_applied_usd: amountToPay * exchangeRate,
            })

        if (error) {
            console.error(
                `Error al relacionar pago con factura ${invoice.id}: ${error.message}`
            )

            // Como el pago no se pudo aplicar, la factura sigue pendiente.
            unpaidInvoices.push(invoice)
            continue
        }

        remainingAmount -= amountToPay

        const remainingInvoiceAmount =
            invoice.outstanding_amount - amountToPay

        if (remainingInvoiceAmount > 0) {
            unpaidInvoices.push({
                ...invoice,
                outstanding_amount: remainingInvoiceAmount,
            })
        }
    }

    // El excedente del recibo se convierte en crédito.
    if (remainingAmount > 0) {
        const { error } = await supabase
            .from("project_credits")
            .insert({
                payment_id: paymentId,
                amount: remainingAmount,
            })

        if (error) {
            throw new Error(
                `Error al crear saldo a favor: ${error.message}`
            )
        }
    }

    return unpaidInvoices
}

export async function payInvoicesWithProjectCredits(
    projectId: string,
    paymentId: string,
    invoices: UnpaidInvoice[],
    exchangeRate: number,
    supabase: SupabaseClient
) {
    if (invoices.length === 0) {
        return
    }

    const credits = await getAvailableProjectCredits(
        projectId,
        supabase
    )

    if (credits.length === 0) {
        return
    }

    let creditIndex = 0

    for (const invoice of invoices) {
        let invoiceRemaining = invoice.outstanding_amount

        while (invoiceRemaining > 0 && creditIndex < credits.length) {
            const credit = credits[creditIndex]

            if (credit.amount <= 0) {
                creditIndex++
                continue
            }

            const amountToApply = Math.min(
                invoiceRemaining,
                credit.amount
            )

            const { error } = await supabase
                .from("credit_applications")
                .insert({
                    credit_id: credit.id,
                    invoice_id: invoice.id,
                    payment_id: paymentId,
                    amount_applied: amountToApply,
                    amount_applied_usd: amountToApply * exchangeRate,
                })

            if (error) {
                throw new Error(
                    `Error al aplicar crédito ${credit.id} a factura ${invoice.id}: ${error.message}`
                )
            }

            // Actualizamos el crédito en memoria.
            credit.amount -= amountToApply

            // Actualizamos lo que queda de la factura.
            invoiceRemaining -= amountToApply

            // Si este crédito se agotó, pasamos al siguiente.
            if (credit.amount <= 0) {
                creditIndex++
            }
        }
    }
}



type SendPaymentNotificationParams = {
    amount: number;
    currency: string;
    paymentNumber: string;
    paymentId: string;
    projectName: string;
};

export async function sendPaymentNotification({
    amount,
    currency,
    paymentNumber,
    paymentId,
    projectName,
}: SendPaymentNotificationParams) {
    const result = await notificationService.send(
        await paymentsUploadedEmailTemplate({
            recipient: {
                name: "Lucas",
                email: serverEnv.PERSONAL_EMAIL,
            },
            locale: "es",
            amount,
            currency,
            paymentNumber,
            paymentId,
            projectName,
        })
    );

    if (!result.success) {
        console.error("[sendPaymentNotification]", result.error);
    }
}
