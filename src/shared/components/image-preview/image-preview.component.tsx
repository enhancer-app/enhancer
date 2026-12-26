import { t, textDirection } from "$shared/i18n/i18n.ts";
import styled from "styled-components";

export const ImagePreview = (src: string) => {
	return (
		<Wrapper dir={textDirection()}>
			<div>{t("stream.imagePreview.description")}</div>
			{src && <Image src={src} alt={t("stream.imagePreview.alt")} />}
		</Wrapper>
	);
};

const Wrapper = styled.div`
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: 4px;
`;

const Image = styled.img`
	max-height: 200px;
	object-fit: contain;
	width: auto;
	border-radius: 4px;
`;
