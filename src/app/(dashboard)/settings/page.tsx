"use client";

import styled from "styled-components";

import { useFormatter, useNow, useTranslations } from "next-intl";

import { Language, useUserStore } from "@/stores/userStore";

import { useLanguageOptions } from "@/hooks/useLanguagesOptions";

import Header from "@/components/Header";
import NormalSelect from "@/components/Select";
import Switch, { Subtitle, TextWrapper, Title } from "@/components/Switch";

import { UserData, UserImg } from "../_components/UserButton";
import { LogoutButton, Modes } from "../_components/UserButtonModal";
import { updateUserLanguage, updateUserSettings } from "./actions";
import { useState } from "react";
import Icon from "@/components/icons/Icon";
import TokenSection from "./_components/TokenSection";

const SettingsPage = () => {

    const language = useUserStore(s => s.language);
    const settings = useUserStore(s => s.settings);
    const setLanguage = useUserStore(s => s.setLanguage);
    const setSettings = useUserStore(s => s.setSettings);

    const LANGUAGE_OPTIONS = useLanguageOptions();

    const t = useTranslations("settings");

    const handleLanguageChange = async (value: string) => {
        setLanguage(value as Language);
        await updateUserLanguage(value as Language);
    }

    const handleNotificationsEmailSettingsChange = (email: "invoiceUploaded" | "invoiceApproved" | "invoiceRejected", value: boolean) => {
        setSettings({
            notifications: {
                email: {
                    [email]: value,
                },
            },
        });

        updateUserSettings(["notifications", "email", email], value);
    }

    return (
        <>
            <Header title={t("header")} />

            <div style={{display: "flex", flexDirection: "column", overflow: "auto"}}>
                <SectionWrapper >
                    <div style={{ display: "flex", alignItems: "center", gap: "1rem", justifyContent: "space-between" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
                            <UserImg />
                            <UserData showEmail showRole={false} />
                        </div>

                        <DesktopLogout>
                            <LogoutButton text={t("log-out")} styles={{ marginLeft: "auto" }} />
                        </DesktopLogout>

                        <MobileLogout>
                            <LogoutButton styles={{ marginLeft: "auto" }} />
                        </MobileLogout>
                    </div>
                </SectionWrapper>

                <Section title={t("appearance.header")} description={t("appearance.text")}>
                    <div>
                        <Modes />
                    </div>
                </Section>

                <Section title={t("language.header")} description={t("language.text")}>
                    <NormalSelect
                        options={LANGUAGE_OPTIONS}
                        value={LANGUAGE_OPTIONS.find(option => option.value === language) || null}
                        onChange={(selectedOption) => handleLanguageChange(selectedOption.value)}
                    />
                </Section>

                <DropdownSection title={t("notifications.header")} description={t("notifications.text")}>
                    <Switch type="primary" isOn={settings.notifications.email.invoiceUploaded || false} handleToggle={() => handleNotificationsEmailSettingsChange("invoiceUploaded", !settings.notifications.email.invoiceUploaded)} right={false} styles={{ justifyContent: "space-between" }}>
                        <TextWrapper>
                            <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
                                <Title>{t("notifications.new-invoice.header")}</Title>
                                {/* <Soon /> */}
                            </div>
                            <Subtitle>{t("notifications.new-invoice.text")}</Subtitle>
                        </TextWrapper>
                    </Switch>

                    <Switch type="primary" isOn={settings.notifications.email.invoiceApproved || false} handleToggle={() => handleNotificationsEmailSettingsChange("invoiceApproved", !settings.notifications.email.invoiceApproved)} right={false} styles={{ justifyContent: "space-between" }}>
                        <TextWrapper>
                            <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
                                <Title>{t("notifications.payload-approved.header")}</Title>
                            </div>
                            <Subtitle>{t("notifications.payload-approved.text")}</Subtitle>
                        </TextWrapper>
                    </Switch>

                    <Switch type="primary" isOn={settings.notifications.email.invoiceRejected || false} handleToggle={() => handleNotificationsEmailSettingsChange("invoiceRejected", !settings.notifications.email.invoiceRejected)} right={false} styles={{ justifyContent: "space-between" }}>
                        <TextWrapper>
                            <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
                                <Title>{t("notifications.payload-rejected.header")}</Title>
                            </div>
                            <Subtitle>{t("notifications.payload-rejected.text")}</Subtitle>
                        </TextWrapper>
                    </Switch>
                </DropdownSection>

                <DropdownSection title={t("token.header")} description={t("token.text")}>
                    <TokenSection />
                </DropdownSection>
            </div>
        </>
    )
}

export default SettingsPage;

const DesktopLogout = styled.div`
    display: block;

    @media (max-width: 768px) {
        display: none;
    }
`;

const MobileLogout = styled.div`
    display: none;

    @media (max-width: 768px) {
        display: block;
    }
`;


const Soon = () => {

    const t = useTranslations("settings");

    return (
        <div style={{ padding: "0 0.25rem", display: "flex", justifyContent: "center", alignItems: "center", borderRadius: "0.5rem", backgroundColor: "var(--Background-Colors-bg-secondary)" }}>
            <p style={{ fontSize: "0.875rem", color: "var(--Text-text-tertiary)" }}>{t("notifications.soon")}</p>
        </div>
    )
}

const Section = ({ title, description, last = false, children }: { title: string, description: string, last?: boolean, children: React.ReactNode }) => {

    return (
        <SectionWrapper $last={last}>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.1rem" }}>
                <SectionTitle>{title}</SectionTitle>
                <SectionDescription>{description}</SectionDescription>
            </div>
            {children}
        </SectionWrapper>
    )
}

const DropdownSection = ({ title, description, children }: { title: string, description: string, children: React.ReactNode }) => {

    const [isOpen, setIsOpen] = useState(false);

    return (
        <SectionWrapper $last={false}>
            <div style={{ display: "flex", justifyContent:"space-between", alignItems:"center" }}>
                <div style={{ display: "flex", flexDirection: "column", gap: "0.1rem" }}>
                    <SectionTitle>{title}</SectionTitle>
                    <SectionDescription>{description}</SectionDescription>
                </div>

                <Icon icon={isOpen ? "nav-arrow-up" : "nav-arrow-down"} size={24} onClick={()=>setIsOpen(!isOpen)}/>
            </div>

            {isOpen && children}
        </SectionWrapper>
    )
}

const SectionWrapper = styled.div<{ $last?: boolean }>`
    padding: 1rem;
    display: flex;
    flex-direction: column;
    gap: 1rem;
    border-bottom: ${props => props.$last ? "none" : "1px solid var(--Border-Colors-border-secondary)"};
`;

const SectionTitle = styled.p`
    font-size: 1.25rem;
    font-weight: 600;
    color: var(--Text-text-primary);
    line-height: 1rem;
`;

const SectionDescription = styled.p`
    font-size: 0.875rem;
    color: var(--Text-text-tertiary);
    font-weight: 400;
`;