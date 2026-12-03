
"use client"

import { useEffect, useState } from "react";
import styled from "styled-components";
import Button from "@/components/Button";
import { useFormatter, useNow, useTranslations } from "next-intl";
import { useDevice } from "@/hooks/useDevice";
import { createApiKey, deleteApiKey, getApiKeyMetadata, renewApiKey } from "./actions";

type TokenData = {
    id: string;
    prefix: string;
    createdAt: string;
    lastUsedAt: string | null;
};


const TokenSection = () => {

    const t = useTranslations("settings.token");
    const device = useDevice();

    // Metadatos del token existente
    const [token, setToken] = useState<TokenData | null>(null);

    // Token completo: solamente existe después de crear o renovar
    const [plainToken, setPlainToken] = useState<string | null>(null);

    const isNewToken = plainToken !== null;

    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const loadToken = async () => {
            try {
                const result = await getApiKeyMetadata();
                setToken(result);
            } catch (error) {
                console.error(error);
            } finally {
                setLoading(false);
            }
        };

        loadToken();
    }, []);

    const handleCreate = async () => {
        // TODO: llamar a la React Action de creación

        const result = await createApiKey();
        setToken(result.apiKey);
        setPlainToken(result.token);
    };

    const handleDelete = async () => {
        if (!token) return;

        try {
            await deleteApiKey(token.id);

            setToken(null);
            setPlainToken(null);
        } catch (error) {
            console.error(error);
        }
    };

    const handleRenew = async () => {
        if (!token) return;

        try {
            const result = await renewApiKey(token.id);

            setToken(result.apiKey);
            setPlainToken(result.token);
        } catch (error) {
            console.error(error);
        }
    };

    const handleCopy = async () => {
        if (!plainToken) return;

        await navigator.clipboard.writeText(plainToken);
    };

    const getLastUse = (date: string) => {

        const format = useFormatter();

        const now = useNow({
            updateInterval: 60 * 1000
        });

        const lastUsed = new Date(date);

        return t("lastUsed", { time: format.relativeTime(lastUsed, now) })
    }

    if (loading) return <p style={{ color: "var(--Text-text-primary)" }}>Loading...</p>

    return (
        <Container>

            {/* Mensaje únicamente al crear o renovar */}
            {isNewToken && (
                <AlertMessage>
                    <p>{t("copyNow")}</p>
                </AlertMessage>
            )}

            {/* No existe ningún token */}
            {!token && (
                <Button
                    text={t("create")}
                    firstIcon="plus"
                    onClick={handleCreate}
                    size="medium"
                />
            )}

            {/* Existe un token */}
            {token && (
                <TokenContent
                    style={{
                        flexDirection: device === "mobile" ? "column" : "row"
                    }}
                >
                    <div style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>
                        <Token>
                            {isNewToken
                                ? plainToken
                                : `${token.prefix}••••••••••••`
                            }
                        </Token>

                        {!isNewToken && (
                            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                                <InfoText>{t("createdAt", { date: new Date(token.createdAt) })}</InfoText>
                                {
                                    token.lastUsedAt !== null && (
                                        <>
                                            <InfoText>•</InfoText>
                                            <InfoText>{getLastUse(token.lastUsedAt)}</InfoText>
                                        </>
                                    )
                                }
                            </div>
                        )}
                    </div>

                    <div className="actions">

                        {isNewToken ? (
                            <Button
                                text={t("copy")}
                                firstIcon="copy"
                                onClick={handleCopy}
                                size="small"
                            />
                        ) : (
                            <>
                                <Button
                                    text={t("renew")}
                                    firstIcon="restart"
                                    onClick={handleRenew}
                                    size="small"
                                />

                                <Button
                                    text={t("delete")}
                                    firstIcon="cancel"
                                    onClick={handleDelete}
                                    size="small"
                                    type="error"
                                />
                            </>
                        )}

                    </div>
                </TokenContent>
            )}

        </Container>
    );
};

export default TokenSection;

const Container = styled.div`
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
`;

const AlertMessage = styled.div`
    padding: 1rem;
    border-radius: 0.5rem;
    background-color: var(--amber-200);
    color: var(--Warning-700);
`;

const TokenContent = styled.div`
    border: 1px solid var(--Border-Colors-border-secondary);
    padding: 0.75rem;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    border-radius: 0.5rem;
    width: 100%;
    min-width: 0;
    box-sizing: border-box;

    > .actions {
        display: flex;
        gap: 0.75rem;
        flex-shrink: 0;
    }
`;

const Token = styled.p`
    color: var(--Text-text-primary);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    min-width: 0;
    width: 100%;
`;

const InfoText = styled.p`
    color: var(--Text-text-tertiary);
    font-size: 0.75rem;
    font-weight: 400;
`;
