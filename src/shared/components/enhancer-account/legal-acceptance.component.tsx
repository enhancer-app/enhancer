import { t } from "$shared/i18n/i18n.ts";
import { accentAlpha } from "$shared/theme/accent.ts";
import type { LegalAcceptanceScreenProps } from "$types/shared/components/enhancer-account.component.types.ts";
import type { TranslationKey } from "$types/shared/i18n/i18n.types.ts";
import { useState } from "preact/hooks";
import styled from "styled-components";

const DOCUMENTS_URL = "https://documents.enhancer.at/dashboard";

const DOCUMENTS: Record<string, { titleKey: TranslationKey; acceptedKey: TranslationKey; path: string }> = {
	TERMS: { titleKey: "account.documents.terms", acceptedKey: "account.legal.accepted.terms", path: "terms-of-service" },
	PRIVACY: {
		titleKey: "account.documents.privacy",
		acceptedKey: "account.legal.accepted.privacy",
		path: "privacy-policy",
	},
};

const Page = styled.div`
	flex: 1;
	display: flex;
	align-items: center;
	justify-content: center;
	min-height: 100%;
	padding: 48px 56px;
	background: radial-gradient(520px 360px at 50% 30%, ${accentAlpha(0.22)}, transparent 70%);
`;

const Main = styled.div`
	display: flex;
	flex-direction: column;
	align-items: center;
	width: 100%;
	max-width: 420px;
	text-align: center;
`;

const Mark = styled.div`
	display: grid;
	place-items: center;
	width: 64px;
	height: 64px;
	border-radius: 18px;
	background: linear-gradient(180deg, rgba(255, 255, 255, 0.08), rgba(255, 255, 255, 0.02));
	box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.08);

	img {
		width: 40px;
		height: 40px;
		border-radius: 10px;
	}
`;

const Title = styled.h2`
	margin: 22px 0 0;
	font-size: 24px;
	font-weight: 600;
	letter-spacing: -0.03em;
	color: var(--settings-text-primary);
`;

const Lead = styled.p`
	margin: 10px 0 22px;
	font-size: 14px;
	line-height: 1.5;
	color: var(--settings-text-secondary);
`;

const Documents = styled.div`
	display: flex;
	flex-direction: column;
	gap: 8px;
	width: 100%;
`;

const DocumentLink = styled.a`
	display: flex;
	align-items: center;
	gap: 12px;
	padding: 12px 14px;
	border: 1px solid var(--settings-border);
	border-radius: 12px;
	background: var(--settings-surface);
	color: var(--settings-text);
	text-align: start;
	text-decoration: none;

	&:hover {
		border-color: var(--settings-text-faint);
	}

	strong {
		display: block;
		font-size: 13.5px;
		font-weight: 600;
		color: var(--settings-text-strong);
	}

	span {
		font-size: 12px;
		color: var(--settings-text-muted);
	}

	svg {
		width: 14px;
		height: 14px;
		margin-inline-start: auto;
		flex-shrink: 0;
		color: var(--settings-text-muted);
	}
`;

const Consent = styled.label`
	display: flex;
	align-items: flex-start;
	gap: 10px;
	width: 100%;
	margin: 18px 0 14px;
	font-size: 13px;
	line-height: 1.45;
	text-align: start;
	color: var(--settings-text);
	cursor: pointer;

	input {
		margin: 2px 0 0;
		accent-color: var(--settings-accent);
		flex-shrink: 0;
	}
`;

const AcceptButton = styled.button`
	width: 100%;
	height: 44px;
	border: none;
	border-radius: 12px;
	background: var(--settings-accent);
	color: var(--settings-accent-contrast);
	font: inherit;
	font-size: 14px;
	font-weight: 600;
	cursor: pointer;

	&:hover:not(:disabled) {
		background: var(--settings-accent-hover);
	}

	&:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}
`;

const ErrorText = styled.p`
	margin: 0 0 12px;
	font-size: 12.5px;
	color: var(--settings-danger, #ff4757);
`;

const Footer = styled.div`
	display: flex;
	justify-content: center;
	gap: 16px;
	margin-top: 20px;
	font-size: 12.5px;
	color: var(--settings-text-faint);

	a,
	button {
		padding: 0;
		border: none;
		background: none;
		color: var(--settings-text-muted);
		font: inherit;
		text-decoration: none;
		cursor: pointer;
	}

	a:hover,
	button:hover:not(:disabled) {
		color: var(--settings-text-primary);
	}
`;

function documentInfo(document: string) {
	const known = DOCUMENTS[document];
	if (!known) return { title: document, accepted: t("account.legal.accepted.other", { document }), path: "" };
	return { title: t(known.titleKey), accepted: t(known.acceptedKey), path: known.path };
}

export function LegalAcceptanceScreen({
	logoUrl,
	pending,
	dashboardUrl,
	busy,
	onAccept,
	onLogout,
}: LegalAcceptanceScreenProps) {
	const [agreed, setAgreed] = useState(false);
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const acceptedDocuments = pending
		.map((item) => documentInfo(item.document).accepted)
		.reduce((first, second) => t("account.legal.accepted.pair", { first, second }));

	const accept = async () => {
		setSaving(true);
		setError(null);
		const message = await onAccept();
		setError(message);
		setSaving(false);
	};

	return (
		<Page>
			<Main>
				{logoUrl && (
					<Mark>
						<img src={logoUrl} alt="" />
					</Mark>
				)}
				<Title>{t("account.legal.title")}</Title>
				<Lead>{t("account.legal.description")}</Lead>
				<Documents>
					{pending.map((item) => {
						const info = documentInfo(item.document);
						return (
							<DocumentLink
								key={item.document}
								href={`${DOCUMENTS_URL}/${info.path}`}
								target="_blank"
								rel="noopener noreferrer"
							>
								<div>
									<strong>{info.title}</strong>
									<span>{t("account.legal.documentVersion", { version: item.version })}</span>
								</div>
								<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
									<path d="M6 3H3v10h10v-3M9 3h4v4M13 3L7 9" />
								</svg>
							</DocumentLink>
						);
					})}
				</Documents>
				<Consent>
					<input
						type="checkbox"
						checked={agreed}
						disabled={saving}
						onChange={(event) => setAgreed(event.currentTarget.checked)}
					/>
					{t("account.legal.consent", { documents: acceptedDocuments })}
				</Consent>
				{error && (
					<ErrorText>
						<bdi>{error}</bdi>
					</ErrorText>
				)}
				<AcceptButton type="button" disabled={!agreed || saving || busy} onClick={accept}>
					{saving ? t("account.saving") : t("account.legal.accept")}
				</AcceptButton>
				<Footer>
					<button type="button" onClick={onLogout} disabled={saving || busy}>
						{t("account.logOut")}
					</button>
					<a href={dashboardUrl} target="_blank" rel="noopener noreferrer">
						{t("account.legal.disagree")}
					</a>
				</Footer>
			</Main>
		</Page>
	);
}
