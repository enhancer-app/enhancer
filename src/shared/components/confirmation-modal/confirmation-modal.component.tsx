import { SETTINGS_FONT } from "$shared/components/settings/settings-theme.ts";
import { t, textDirection } from "$shared/i18n/i18n.ts";
import { ACCENT } from "$shared/theme/accent.ts";
import type { ComponentChildren } from "preact";
import { useEffect, useRef } from "preact/hooks";
import styled from "styled-components";

const ModalOverlay = styled.div`
	position: fixed;
	top: 0;
	left: 0;
	width: 100%;
	height: 100%;
	background: rgba(0, 0, 0, 0.7);
	display: flex;
	align-items: center;
	justify-content: center;
	z-index: 10001;
	backdrop-filter: blur(4px);
`;

const ModalContent = styled.div`
	background-color: #0d0d0d;
	border-radius: 15px;
	border: 1px solid #232323;
	font-family: ${SETTINGS_FONT} !important;
	padding: 25px;
	box-shadow: 0px 5px 15px rgba(0, 0, 0, 0.5);
	max-width: 500px;
	width: 90%;
`;

const ModalHeader = styled.h3`
	color: white;
	margin-bottom: 15px;
	font-size: 18px;
	text-align: center;
`;

const ModalMessage = styled.p`
	color: #ccc;
	font-size: 14px;
	margin-bottom: 20px;
	line-height: 1.5;
`;

const ModalButtonContainer = styled.div`
	display: flex;
	justify-content: flex-end;
	gap: 10px;
	margin-top: 20px;
`;

const ModalButton = styled.button<{ primary?: boolean }>`
	padding: 8px 15px;
	border-radius: 5px;
	font-size: 12px;
	cursor: pointer;
	border: none;
	transition:
		background-color 0.2s ease,
		color 0.2s ease;
	${(props) =>
		props.primary
			? `
    background-color: ${ACCENT.base};
    color: ${ACCENT.textOnAccent};
    &:hover {
      background-color: ${ACCENT.pressed};
    }
  `
			: `
    background-color: #232323;
    color: #ccc;
    &:hover {
      background-color: #333333;
    }
  `}
`;

export interface ConfirmationModalProps {
	isOpen: boolean;
	title?: string;
	message?: string;
	confirmText?: string;
	cancelText?: string;
	children?: ComponentChildren;
	onConfirm: () => void;
	onCancel: () => void;
}

function keepFocusInside(event: KeyboardEvent, content: HTMLElement | null): void {
	const items = [...(content?.querySelectorAll<HTMLElement>("button, input") ?? [])];
	const edge = event.shiftKey ? items[0] : items.at(-1);
	if (document.activeElement !== edge) return;
	event.preventDefault();
	(event.shiftKey ? items.at(-1) : items[0])?.focus();
}

export const ConfirmationModal = ({
	isOpen,
	title = t("panel.confirmation.title"),
	message = t("panel.confirmation.message"),
	confirmText = t("common.confirm"),
	cancelText = t("common.cancel"),
	children,
	onConfirm,
	onCancel,
}: ConfirmationModalProps) => {
	const cancelRef = useRef<HTMLButtonElement>(null);
	const contentRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		if (!isOpen) return;
		const previous = document.activeElement;
		cancelRef.current?.focus();

		// Captured on window, so the hotkeys of Twitch and Kick do not see keys meant for the dialog.
		const onKeyDown = (event: KeyboardEvent) => {
			event.stopPropagation();
			if (event.key === "Escape") onCancel();
			if (event.key === "Tab") keepFocusInside(event, contentRef.current);
		};
		window.addEventListener("keydown", onKeyDown, true);
		return () => {
			window.removeEventListener("keydown", onKeyDown, true);
			if (previous instanceof HTMLElement) previous.focus();
		};
	}, [isOpen, onCancel]);

	if (!isOpen) return null;

	return (
		<ModalOverlay onClick={onCancel} dir={textDirection()}>
			<ModalContent
				ref={contentRef}
				role="alertdialog"
				aria-modal="true"
				aria-label={title}
				onClick={(e) => e.stopPropagation()}
			>
				<ModalHeader>{title}</ModalHeader>
				<ModalMessage>{message}</ModalMessage>
				{children}
				<ModalButtonContainer>
					<ModalButton ref={cancelRef} type="button" onClick={onCancel}>
						{cancelText}
					</ModalButton>
					<ModalButton primary type="button" onClick={onConfirm}>
						{confirmText}
					</ModalButton>
				</ModalButtonContainer>
			</ModalContent>
		</ModalOverlay>
	);
};
