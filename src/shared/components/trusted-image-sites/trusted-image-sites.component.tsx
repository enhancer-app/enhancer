import { t } from "$shared/i18n/i18n.ts";
import {
	DEFAULT_TRUSTED_IMAGE_SITES,
	isTrustedImageHost,
	parseImageSite,
} from "$shared/module/chat-attachments/image-site-trust.ts";
import { useState } from "preact/hooks";
import styled from "styled-components";

const Container = styled.div`
	display: flex;
	flex-direction: column;
	gap: 12px;
	width: 100%;
`;

const FoldButton = styled.button`
	display: inline-flex;
	align-items: center;
	align-self: flex-start;
	gap: 6px;
	height: 30px;
	padding: 0 12px;
	border: none;
	border-radius: 8px;
	background: var(--settings-control-background);
	box-shadow: inset 0 0 0 1px var(--settings-control-border);
	color: var(--settings-text);
	font: inherit;
	font-size: 13px;
	cursor: pointer;

	&:hover {
		background: var(--settings-control-hover);
	}

	svg {
		transition: transform 0.15s ease;
	}

	&[aria-expanded="true"] svg {
		transform: rotate(180deg);
	}
`;

const List = styled.ul`
	display: flex;
	flex-wrap: wrap;
	gap: 6px;
	margin: 0;
	padding: 0;
	list-style: none;
`;

const Item = styled.li`
	display: flex;
	align-items: center;
	max-width: 100%;
	padding-inline-start: 12px;
	border-radius: 999px;
	background: var(--settings-control-background);
	box-shadow: inset 0 0 0 1px var(--settings-control-border);
	color: var(--settings-text);
	font-size: 13px;
	overflow-wrap: anywhere;
`;

const RemoveButton = styled.button`
	display: flex;
	align-items: center;
	justify-content: center;
	flex-shrink: 0;
	width: 30px;
	height: 30px;
	padding: 0;
	border: none;
	border-radius: 999px;
	background: transparent;
	color: var(--settings-text-muted);
	cursor: pointer;

	&:hover {
		color: var(--settings-danger);
	}
`;

const AddForm = styled.form`
	display: flex;
	gap: 8px;
`;

const SiteInput = styled.input`
	flex: 1;
	min-width: 0;
	height: 34px;
	box-sizing: border-box;
	padding: 0 12px;
	border: none;
	border-radius: 8px;
	background: var(--settings-control-background);
	box-shadow: inset 0 0 0 1px var(--settings-control-border);
	color: var(--settings-text-primary);
	font: inherit;
	font-size: 13px;

	&::placeholder {
		color: var(--settings-input-placeholder);
	}

	&[aria-invalid="true"] {
		box-shadow: inset 0 0 0 1px var(--settings-danger);
	}
`;

const AddButton = styled.button`
	flex-shrink: 0;
	height: 34px;
	padding: 0 14px;
	border: none;
	border-radius: 8px;
	background: var(--settings-surface-hover);
	color: var(--settings-text-primary);
	font: inherit;
	font-size: 13px;
	font-weight: 500;
	cursor: pointer;

	&:hover:not(:disabled) {
		background: var(--settings-toggle-hover);
	}

	&:disabled {
		color: var(--settings-text-faint);
		cursor: default;
	}
`;

const RestoreButton = styled.button`
	align-self: flex-start;
	padding: 0;
	border: none;
	background: none;
	color: var(--settings-text-muted);
	font: inherit;
	font-size: 12.5px;
	cursor: pointer;

	&:hover {
		color: var(--settings-text-primary);
		text-decoration: underline;
	}
`;

const Note = styled.span`
	color: var(--settings-text-muted);
	font-size: 13px;
`;

const ErrorNote = styled(Note)`
	color: var(--settings-danger);
`;

type TrustedImageSitesProps = {
	initialSites: string[];
	onChange: (sites: string[]) => Promise<void>;
};

export function TrustedImageSites({ initialSites, onChange }: TrustedImageSitesProps) {
	const [sites, setSites] = useState(initialSites);
	const [input, setInput] = useState("");
	const [invalid, setInvalid] = useState(false);
	const [open, setOpen] = useState(false);
	const missingDefaults = DEFAULT_TRUSTED_IMAGE_SITES.filter((site) => !isTrustedImageHost(site, sites));

	const save = async (next: string[]) => {
		await onChange(next);
		setSites(next);
	};

	const add = async (event: Event) => {
		event.preventDefault();
		const site = parseImageSite(input);
		setInvalid(!site);
		if (!site) return;
		if (!isTrustedImageHost(site, sites)) await save([...sites, site]);
		setInput("");
	};

	return (
		<Container>
			<FoldButton type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
				{open ? t("settings.trustedImageSites.hide") : t("settings.trustedImageSites.show", { count: sites.length })}
				<svg
					width="12"
					height="12"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					strokeWidth="2.5"
					aria-hidden="true"
				>
					<path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
				</svg>
			</FoldButton>
			{open && (
				<>
					{sites.length === 0 ? (
						<Note>{t("settings.trustedImageSites.empty")}</Note>
					) : (
						<List>
							{sites.map((site) => (
								<Item key={site}>
									<bdi>{site}</bdi>
									<RemoveButton
										type="button"
										aria-label={t("settings.trustedImageSites.remove", { site })}
										onClick={() => void save(sites.filter((item) => item !== site))}
									>
										<svg
											width="12"
											height="12"
											viewBox="0 0 24 24"
											stroke="currentColor"
											strokeWidth="2.5"
											aria-hidden="true"
										>
											<path d="M18 6L6 18M6 6l12 12" strokeLinecap="round" />
										</svg>
									</RemoveButton>
								</Item>
							))}
						</List>
					)}
					<AddForm noValidate onSubmit={(event) => void add(event)}>
						<SiteInput
							dir="ltr"
							value={input}
							placeholder="example.com"
							aria-label={t("settings.trustedImageSites.inputLabel")}
							aria-invalid={invalid}
							onInput={(event) => {
								setInput((event.target as HTMLInputElement).value);
								setInvalid(false);
							}}
						/>
						<AddButton type="submit" disabled={!input.trim()}>
							{t("settings.trustedImageSites.add")}
						</AddButton>
					</AddForm>
					{invalid && <ErrorNote role="alert">{t("settings.trustedImageSites.invalid")}</ErrorNote>}
					{missingDefaults.length > 0 && (
						<RestoreButton type="button" onClick={() => void save([...sites, ...missingDefaults])}>
							{t("settings.trustedImageSites.restore")}
						</RestoreButton>
					)}
				</>
			)}
		</Container>
	);
}
