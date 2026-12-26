import { SETTINGS_FONT } from "$shared/components/settings/settings-theme.ts";
import { EXTENSION_NAME } from "$shared/extension.constants.ts";
import KickModule from "$kick/kick.module.ts";
import { t, textDirection } from "$shared/i18n/i18n.ts";
import type { EnhancerMessageEvent } from "$types/apis/enhancer.apis.ts";
import type { ChatMessagePopupEvent } from "$types/platforms/twitch/twitch.events.types.ts";
import type { KickModuleConfig } from "$types/shared/module/module.types.ts";
import { h, render } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import styled from "styled-components";

export default class ChatMessagePopupModule extends KickModule {
	config: KickModuleConfig = {
		name: "message-popup",
		appliers: [
			{
				type: "event",
				event: "kick:chatPopupMessage",
				callback: this.render.bind(this),
				key: "message-popup",
			},
			{
				type: "event",
				event: "extension:enhancer-api-message",
				callback: this.renderEnhancerMessage.bind(this),
				key: "enhancer-message-popup",
			},
		],
	};

	private renderEnhancerMessage(message: EnhancerMessageEvent) {
		const text =
			typeof message.data === "object" &&
			message.data !== null &&
			"text" in message.data &&
			typeof message.data.text === "string"
				? message.data.text
				: null;
		if (!text?.trim()) return;
		this.render({ title: EXTENSION_NAME, content: text, autoclose: text.length > 120 ? 30 : 10 });
	}

	private render(message: ChatMessagePopupEvent) {
		const contentElement = document.querySelector("#chatroom-footer");
		if (contentElement) {
			let wrapper = contentElement.querySelector(`.${this.getId()}`);
			if (wrapper) {
				render(null, wrapper);
				wrapper.remove();
			}

			wrapper = document.createElement("div");
			wrapper.classList.add(this.getId());

			contentElement.insertBefore(wrapper, contentElement.firstElementChild);

			render(
				<MessagePopup
					title={message.title}
					autoclose={message.autoclose ?? 15}
					onClose={() => {
						render(null, wrapper);
						wrapper.remove();
						if (message.onClose) {
							message.onClose();
						}
					}}
					content={message.content}
				/>,
				wrapper,
			);
		} else this.logger.error("Failed to render component in chat");
	}
}

const PopupWrapper = styled.div`
	font-family: ${SETTINGS_FONT};
	--main-color: #53fc18;
	padding: 0 1.25rem;
	color: #efeff1;
	font-size: 14px;
	display: flex;
	flex-direction: column;
	gap: 8px;
	position: relative;
`;

const Header = styled.div`
	display: flex;
	justify-content: space-between;
	align-items: center;
	border-bottom: 1px solid rgba(255, 255, 255, 0.1);
	padding-bottom: 8px;
	position: relative;
`;

const HeaderProgress = styled.div<{ width: string }>`
	position: absolute;
	bottom: -1px;
	inset-inline-start: 0;
	height: 1px;
	background-color: var(--main-color);
	width: ${(props) => props.width};
	transition: width 1s linear;
	z-index: 1;
`;

const TitleArea = styled.div`
	display: flex;
	align-items: center;
	gap: 8px;
`;

const Title = styled.strong`
	flex-grow: 1;
`;

const AutocloseTimer = styled.span`
	font-size: 12px;
	color: #8e8e8e;
	white-space: nowrap;
`;

const CloseButton = styled.button`
	cursor: pointer;
	background: transparent;
	border: none;
	color: #8e8e8e;
	font-size: 16px;
	display: flex;
	align-items: center;
	justify-content: center;
	width: 24px;
	height: 24px;
	margin-inline-start: 8px;

	&:hover {
		color: white;
	}
`;

const ContentArea = styled.div`
	padding: 4px 0;
`;

export function MessagePopup({ title, content, autoclose, onClose }: ChatMessagePopupEvent) {
	const [timeLeft, setTimeLeft] = useState(autoclose || 0);
	const intervalRef = useRef<NodeJS.Timeout | null>(null);
	const startTimeRef = useRef<number | null>(null);
	const lastTimeLeftRef = useRef<number | null>(null);

	useEffect(() => {
		if (!autoclose || autoclose <= 0) {
			return;
		}

		startTimeRef.current = Date.now();
		lastTimeLeftRef.current = autoclose;
		setTimeLeft(autoclose);

		intervalRef.current = setInterval(() => {
			if (startTimeRef.current === null) {
				return;
			}

			const elapsed = Math.floor((Date.now() - startTimeRef.current) / 1000);
			const remaining = Math.max(0, autoclose - elapsed);

			if (lastTimeLeftRef.current !== remaining - 1) {
				lastTimeLeftRef.current = remaining - 1;
				setTimeLeft(remaining - 1);
			}

			if (remaining === 0) {
				if (intervalRef.current !== null) {
					window.clearInterval(intervalRef.current);
				}
				onClose?.();
			}
		}, 100);

		return () => {
			if (intervalRef.current !== null) {
				window.clearInterval(intervalRef.current);
			}
		};
	}, [autoclose, onClose]);

	const progressWidth = autoclose && timeLeft > 0 ? `${(timeLeft / autoclose) * 100}%` : "0%";

	const handleClose = () => {
		if (intervalRef.current !== null) {
			clearInterval(intervalRef.current);
		}
		onClose?.();
	};

	return (
		<PopupWrapper dir={textDirection()}>
			<Header>
				<TitleArea>
					<Title>{title}</Title>
					{autoclose && <AutocloseTimer>{t("stream.popup.secondsLeft", { seconds: timeLeft })}</AutocloseTimer>}
				</TitleArea>
				<CloseButton type="button" onClick={handleClose}>
					✕
				</CloseButton>
				{autoclose && <HeaderProgress width={progressWidth} />}
			</Header>
			<ContentArea dir={typeof content === "string" ? "auto" : undefined}>{content}</ContentArea>
		</PopupWrapper>
	);
}
