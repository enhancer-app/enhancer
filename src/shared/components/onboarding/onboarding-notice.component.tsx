import {
	NoticeActions,
	NoticeCard,
	NoticeCloseIcon,
	NoticeDismissButton,
	NoticeIcon,
	NoticeOutlineButton,
	NoticeWrapper,
	noticeButtonStyles,
} from "$shared/components/changelog/changelog-notice.component.tsx";
import { rich, t } from "$shared/i18n/i18n.ts";
import type { OnboardingNotifier } from "$shared/onboarding/onboarding.notifier.ts";
import styled from "styled-components";

const Text = styled.p`
	flex: 1;
	min-width: 0;
	margin: 0;
	overflow: hidden;
	color: var(--settings-text-primary);
	font-size: 13px;
	line-height: 20px;
	text-overflow: ellipsis;
	white-space: nowrap;

	@container (max-width: 380px) {
		white-space: normal;
		line-height: 1.35;
		padding-block: 6px;
	}
`;

const Title = styled.strong`
	font-weight: 600;
`;

const Detail = styled.span`
	color: var(--settings-text-muted);

	@container (max-width: 560px) {
		display: none;
	}
`;

const PrimaryButton = styled.button`
	${noticeButtonStyles}
	background: var(--settings-accent);
	color: var(--settings-accent-contrast);

	&:hover {
		background: var(--settings-accent-hover);
	}
`;

const CompassIcon = (
	<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
		<circle cx="12" cy="12" r="9" />
		<path d="M15.5 8.5l-2 5-5 2 2-5z" stroke-linejoin="round" />
	</svg>
);

const renderTitle = (text: string) => <Title>{text}</Title>;

const renderDetail = (text: string) => <Detail>{text}</Detail>;

export function OnboardingNotice({ notifier }: { notifier: OnboardingNotifier }) {
	if (!notifier.notice.value) return null;
	return (
		<NoticeWrapper data-settings-notice="">
			<NoticeCard aria-label={t("panel.onboarding.label")}>
				<NoticeIcon>{CompassIcon}</NoticeIcon>
				<Text title={t("panel.onboarding.tooltip")}>
					{rich("panel.onboarding.summary", {
						b: renderTitle,
						detail: renderDetail,
					})}
				</Text>
				<NoticeActions>
					<PrimaryButton onClick={() => void notifier.openTour()}>{t("panel.onboarding.start")}</PrimaryButton>
					<NoticeDismissButton
						onClick={() => void notifier.dismiss()}
						title={t("common.dismiss")}
						aria-label={t("common.dismiss")}
					>
						{NoticeCloseIcon}
					</NoticeDismissButton>
				</NoticeActions>
			</NoticeCard>
		</NoticeWrapper>
	);
}

export function OnboardingOpenButton({ notifier }: { notifier: OnboardingNotifier }) {
	return (
		<NoticeOutlineButton onClick={() => void notifier.openTour()}>{t("panel.onboarding.open")}</NoticeOutlineButton>
	);
}
