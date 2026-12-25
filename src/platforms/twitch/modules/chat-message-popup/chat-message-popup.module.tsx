import { EXTENSION_NAME } from "$shared/extension.constants.ts";
import { t, textDirection } from "$shared/i18n/i18n.ts";
import TwitchModule from "$twitch/twitch.module.ts";
import type { EnhancerMessageEvent } from "$types/apis/enhancer.apis.ts";
import type { ChatMessagePopupEvent } from "$types/platforms/twitch/twitch.events.types.ts";
import type { TwitchModuleConfig } from "$types/shared/module/module.types.ts";
import { h, render } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import styled from "styled-components";

export default class ChatMessagePopupModule extends TwitchModule {
	static readonly TWITCHTV_CHAT_SELECTOR = ".chat-list--default";
	static readonly SEVENTV_CHAT_SELECTOR = "seventv-container.seventv-chat-list";

	config: TwitchModuleConfig = {
		name: "message-popup",
		appliers: [
			{
				type: "event",
				event: "twitch:chatPopupMessage",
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
		let contentElement: Element | null = null;

		if (document.querySelector(ChatMessagePopupModule.SEVENTV_CHAT_SELECTOR)) {
			contentElement = document.querySelector(ChatMessagePopupModule.SEVENTV_CHAT_SELECTOR);
		} else if (document.querySelector(ChatMessagePopupModule.TWITCHTV_CHAT_SELECTOR)) {
			contentElement = document.querySelector(ChatMessagePopupModule.TWITCHTV_CHAT_SELECTOR);
		}

		if (contentElement) {
			const previousWrapper = contentElement.querySelector(`.${this.getId()}`);
			if (previousWrapper) {
				render(null, previousWrapper);
				previousWrapper.remove();
			}

			const wrappers = this.commonUtils().createEmptyElements(this.getId(), [contentElement], "span");
			wrappers.forEach((wrapper) => {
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
			});
		} else this.logger.error("Failed to render component in chat");
	}
}

const PopupWrapper = styled.div`
	--main-color: #bf94ff;
	margin-bottom: 8px;
	background: #18181b;
	padding: 10px;
	border-radius: 4px;
	color: #efeff1;
	font-size: 14px;
	display: flex;
	flex-direction: column;
	gap: 8px;
	border-top: 1px solid rgba(255, 255, 255, 0.1);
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
