"use client"

import styled from "styled-components";

import Button from "@/components/Button"
import { useFormatter, useNow, useTranslations } from "next-intl";
import { useDevice } from "@/hooks/useDevice";

const TokenSection = () => {

    const t = useTranslations("settings.token");

    const device = useDevice()

    const createdAt = new Date("2026-11-26T01:30:00.000Z");

    const format = useFormatter();

    const now = useNow({
        updateInterval: 60 * 1000
    });

    const lastUsed = new Date("2026-11-26T13:30:00.000Z");
    const relativeDate = format.relativeTime(lastUsed, now);

    // return <Button text={t("create")} firstIcon={"plus"} onClick={()=>{}} size="medium"/>

    return (
        <div style={{ display: "flex", gap: "0.75rem", flexDirection: "column" }}>
            <AlertMessage>
                <p>{t("copyNow")}</p>
            </AlertMessage>

            <TokenContent style={{flexDirection: device === "mobile" ? "column" : "row" }}>
                <p>bf_asdsadsadhkajsdbahsbdhasbaasdsadsdsadasdasdsadjhbfdsjhfbvjhvasdasfsdfsdfsdfsdf</p>

                <div style={{ display: "flex", gap: "0.75rem"}}>
                    {/* <Button text={t("copy")} firstIcon={"copy"} onClick={()=>{}} size="small"/> */}
                    <Button text={t("renew")} firstIcon={"restart"} onClick={() => { }} size="small" />
                    <Button text={t("delete")} firstIcon={"cancel"} onClick={() => { }} size="small" type="error"/>
                </div>
            </TokenContent>
        </div>
    )
}

export default TokenSection

const AlertMessage = styled.div`
    padding: 1rem;
    border-radius: 0.5rem;
    background-color: var(--amber-200);
    color: var(--Warning-700);
`;

const TokenContent = styled.div`
    border: 1px solid var(--Border-Colors-border-secondary);
    padding: 0.5rem;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.25rem;
    border-radius: 0.5rem;
    width: 100%;
    min-width: 0;
    box-sizing: border-box;

    > p {
        color: var(--Text-text-primary);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        min-width: 0;
        width: 100%;
  }
`;