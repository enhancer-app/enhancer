import { ConfirmationModal } from "$shared/components/confirmation-modal/confirmation-modal.component.tsx";
import { t } from "$shared/i18n/i18n.ts";
import { ACCENT } from "$shared/theme/accent.ts";
import { render } from "preact";
import { useState } from "preact/hooks";
import styled from "styled-components";

const TrustLabel = styled.label`
	display: flex;
	align-items: center;
	gap: 8px;
	color: #ccc;
	font-size: 14px;
	cursor: pointer;

	input {
		width: 16px;
		height: 16px;
		margin: 0;
		accent-color: ${ACCENT.base};
		cursor: pointer;
	}
`;

type OpenImageSiteProps = {
	host: string;
	onOpen: (alwaysTrust: boolean) => void;
	onCancel: () => void;
};

function OpenImageSite({ host, onOpen, onCancel }: OpenImageSiteProps) {
	const [alwaysTrust, setAlwaysTrust] = useState(false);

	return (
		<ConfirmationModal
			isOpen
			title={t("chatImages.openSite.title", { site: host })}
			message={t("chatImages.openSite.message")}
			confirmText={t("chatImages.openSite.confirm")}
			onConfirm={() => onOpen(alwaysTrust)}
			onCancel={onCancel}
		>
			<TrustLabel>
				<input
					type="checkbox"
					checked={alwaysTrust}
					onChange={(event) => setAlwaysTrust((event.target as HTMLInputElement).checked)}
				/>
				{t("chatImages.openSite.alwaysTrust")}
			</TrustLabel>
		</ConfirmationModal>
	);
}

let closeCurrent: (() => void) | undefined;

export function confirmImageSite(url: URL, onTrust: (host: string) => void): void {
	closeCurrent?.();
	const root = document.createElement("div");
	document.body.appendChild(root);

	const close = () => {
		render(null, root);
		root.remove();
		closeCurrent = undefined;
	};
	closeCurrent = close;

	const open = (alwaysTrust: boolean) => {
		close();
		if (alwaysTrust) onTrust(url.host);
		window.open(url.href, "_blank", "noopener,noreferrer");
	};

	render(<OpenImageSite host={url.host} onOpen={open} onCancel={close} />, root);
}
