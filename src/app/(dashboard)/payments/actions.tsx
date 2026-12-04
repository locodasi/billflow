// actions/parseInvoice.ts
'use server'

import { extractText, getDocumentProxy } from 'unpdf'

type PaymentData = {
    paymentNumber: string | null
    amount: string | null
    currency: string | null
}

export async function parsePayment(formData: FormData): Promise<PaymentData> {
    const file = formData.get('pdf') as File
    if (!file) throw new Error('No file provided')

    const arrayBuffer = await file.arrayBuffer()
    const pdf = await getDocumentProxy(new Uint8Array(arrayBuffer))
    const { text } = await extractText(pdf, { mergePages: true })

    console.log("Texto extraído del PDF:", text);

    const paymentNumber = text.match(/(\d{4})\s+\d{2}\/\d{2}\/\d{4}/)?.[1] ?? null
    const amount = text.match(/Amount\s*[€$£]?\s*([\d.,]+)/i)?.[1] ?? null
    const currencyMatch = text.match(/ARS|USD|EUR|GBP|JPY|BRL|CAD|CHF|R\$|CA\$|[€£¥$]/)?.[0] ?? null

    const CURRENCY_SYMBOL_MAP: Record<string, string> = {
        '€': 'EUR',
        '£': 'GBP',
        '¥': 'JPY',
        'R$': 'BRL',
        'CA$': 'CAD',
        '$': 'USD',
    }

    const currency = currencyMatch ? (CURRENCY_SYMBOL_MAP[currencyMatch] ?? currencyMatch) : null


    return { paymentNumber, amount, currency }
}

import { UploadPayload } from './_components/modals/UploadMode'

import { createServerClient } from "@/lib/supabase.server";
import { notificationService } from '@/lib/notifications/notification-service'
import { paymentStatusEmailTemplate } from '@/lib/notifications/templates/email/helper'
import { DEFAULT_SETTINGS, UserSettingsInput } from '@/stores/userStore'
import { deepMerge } from '@/lib/deep-merge'
import { createPayment } from '@/lib/payments/create-payments'

export async function createPayload(data: UploadPayload, projectId: string) {
    const supabase = await createServerClient();

    return await createPayment({
        data,
        projectId,
        supabase,
    });
}

export async function updatePaymentStatus(paymentId: string, newStatus: string, rejectionReason?: string) {
    const supabase = await createServerClient();

    const { data: payment, error } = await supabase
        .from('payments')
        .update({ status: newStatus })
        .eq('id', paymentId)
        .select(`
            id,
            payment_number,
            amount,
            currency,
            status,
            project:projects (
                id,
                name,
                client:clients (
                    id,
                    profile:profiles (
                        id,
                        full_name,
                        email,
                        language,
                        settings
                    )
                )
            )
        `)
        .single();

    if (error) throw new Error(`Error al actualizar estado: ${error.message}`);
    if (!payment) throw new Error("No se encontró el recibo actualizado");

    console.log("Datos del pago actualizado:", payment);

    const project = payment.project;
    const owner = project?.client?.profile;
    const settings = deepMerge(DEFAULT_SETTINGS, (owner?.settings as UserSettingsInput | null) ?? {});

    if (!owner?.email) {
        // decidí si esto debe frenar todo o solo loguearse y seguir
        console.warn(`Recibo ${paymentId} actualizado sin owner/email para notificar`);
        return;
    }

    const isApproved = newStatus === "approved";

    if ((settings.notifications.email.invoiceRejected && !isApproved) || (settings.notifications.email.invoiceApproved && isApproved)) {
        await notificationService.send(
            await paymentStatusEmailTemplate({
                recipient: { name: owner.full_name ?? "Usuario", email: owner.email },
                locale: owner.language ?? "es",
                amount: payment.amount,
                currency: payment.currency,
                paymentNumber: payment.payment_number,
                paymentId: payment.id,
                projectName: project?.name ?? "Tu proyecto",
                ...(isApproved
                    ? { status: "approved" }
                    : { status: "rejected", rejectionReason: rejectionReason ?? "" }),
            })
        );
    }
}

