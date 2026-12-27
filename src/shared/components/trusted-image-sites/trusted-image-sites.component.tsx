import { t } from "$shared/i18n/i18n.ts";
import { parseImageSite } from "$shared/module/chat-attachments/image-site-trust.ts";
import { useState } from "preact/hooks";
import styled from "styled-components";

const Container = styled.div`
	display: flex;
	flex-direction: column;
	gap: 10px;
	width: 100%;
`;

const List = styled.ul`
	display: flex;
	flex-direction: column;
	gap: 6px;
	margin: 0;
	padding: 0;
	list-style: none;
`;

const Item = styled.li`
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 12px;
	color: white;
	font-size: 14px;
	overflow-wrap: anywhere;
`;

const AddForm = styled.form`
	display: flex;
	gap: 8px;
`;

const SiteInput = styled.input`
	flex: 1;
	min-width: 0;
	padding: 8px 12px;
	border: 1px solid #232323;
	border-radius: 6px;
	background-color: #0d0d0d;
	color: white;
	font-size: 14px;
`;

const QuietButton = styled.button`
	flex-shrink: 0;
	padding: 6px 12px;
	border: none;
	border-radius: 6px;
	background-color: #232323;
	color: #ccc;
	font-size: 13px;
	cursor: pointer;

	&:hover {
		background-color: #333333;
	}
`;

const Note = styled.span`
	color: #999;
	font-size: 13px;
`;

const ErrorNote = styled(Note)`
	color: #ff8280;
`;

type TrustedImageSitesProps = {
	initialSites: string[];
	onChange: (sites: string[]) => Promise<void>;
};

export function TrustedImageSites({ initialSites, onChange }: TrustedImageSitesProps) {
	const [sites, setSites] = useState(initialSites);
	const [input, setInput] = useState("");
	const [invalid, setInvalid] = useState(false);

	const save = async (next: string[]) => {
		await onChange(next);
		setSites(next);
	};

	const add = async (event: Event) => {
		event.preventDefault();
		const site = parseImageSite(input);
		setInvalid(!site);
		if (!site) return;
		if (!sites.includes(site)) await save([...sites, site]);
		setInput("");
	};

	return (
		<Container>
			{sites.length === 0 ? (
				<Note>{t("settings.trustedImageSites.empty")}</Note>
			) : (
				<List>
					{sites.map((site) => (
						<Item key={site}>
							<bdi>{site}</bdi>
							<QuietButton
								type="button"
								aria-label={t("settings.trustedImageSites.remove", { site })}
								onClick={() => void save(sites.filter((item) => item !== site))}
							>
								{t("common.remove")}
							</QuietButton>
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
				<QuietButton type="submit">{t("settings.trustedImageSites.add")}</QuietButton>
			</AddForm>
			{invalid && <ErrorNote role="alert">{t("settings.trustedImageSites.invalid")}</ErrorNote>}
		</Container>
	);
}
