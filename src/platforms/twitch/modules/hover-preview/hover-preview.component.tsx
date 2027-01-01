import { PLATFORM_COLORS } from "$shared/components/cross-platform-follows/platform.shared.tsx";
import { StreamPreviewComponent } from "$shared/components/stream-preview/stream-preview.component.tsx";
import type { StreamPreviewComponentProps } from "$types/shared/components/stream-preview.component.types.ts";
import { useState } from "preact/hooks";
import styled, { keyframes } from "styled-components";

type HoverPreviewProps = Pick<StreamPreviewComponentProps, "login" | "resolveUrl">;

export function HoverPreviewComponent({ login, resolveUrl }: HoverPreviewProps) {
	const [loading, setLoading] = useState(true);
	const finishLoading = () => setLoading(false);

	return (
		<>
			<StreamPreviewComponent
				platform="twitch"
				login={login}
				resolveUrl={resolveUrl}
				onPlaying={finishLoading}
				onFailed={finishLoading}
			/>
			{loading && <Loader />}
		</>
	);
}

const spin = keyframes`
	to { transform: rotate(360deg); }
`;

const Loader = styled.div`
	position: absolute;
	top: calc(50% - 14px);
	left: calc(50% - 14px);
	width: 28px;
	height: 28px;
	border: 3px solid rgba(255, 255, 255, 0.25);
	border-top-color: ${PLATFORM_COLORS.twitch};
	border-radius: 50%;
	animation: ${spin} 0.8s linear infinite;
`;
