import { t } from "$shared/i18n/i18n.ts";
import { accentAlpha } from "$shared/theme/accent.ts";
import type { EnhancerAccountIdentityProps } from "$types/shared/components/enhancer-account.component.types.ts";
import type { EnhancerAccountCard } from "$types/shared/worker/enhancer-account-worker.types.ts";
import { useEffect, useState } from "preact/hooks";
import styled from "styled-components";

const IdentityButton = styled.button<{ $active: boolean }>`
	display: flex;
	align-items: center;
	flex-shrink: 0;
	gap: 10px;
	width: 100%;
	padding: 8px;
	border: none;
	border-radius: 10px;
	background: ${({ $active }) => ($active ? "var(--settings-surface)" : "transparent")};
	color: var(--settings-text-primary);
	font: inherit;
	text-align: start;
	cursor: pointer;
	transition: background 0.12s ease;

	&:hover {
		background: var(--settings-surface);
	}

	@media (max-width: 760px) {
		padding: 4px;
	}
`;

const AvatarWrap = styled.span<{ $accent: boolean }>`
	position: relative;
	display: grid;
	place-items: center;
	flex-shrink: 0;
	width: 36px;
	height: 36px;
	border-radius: 50%;
	background: ${({ $accent }) => ($accent ? "var(--settings-accent)" : "var(--settings-surface-raised)")};
	box-shadow: ${({ $accent }) =>
		$accent
			? `0 0 0 2px var(--settings-rail), 0 0 0 3px ${accentAlpha(0.5)}`
			: "inset 0 0 0 1px var(--settings-control-border)"};
	color: ${({ $accent }) => ($accent ? "var(--settings-accent-contrast)" : "var(--settings-text-muted)")};
	font-size: 14px;
	font-weight: 600;

	img.avatar {
		width: 100%;
		height: 100%;
		border-radius: 50%;
		object-fit: cover;
	}
`;

const Pip = styled.img`
	position: absolute;
	inset-inline-end: -3px;
	bottom: -3px;
	width: 16px;
	height: 16px;
	border-radius: 4px;
	box-shadow: 0 0 0 2px var(--settings-rail);
	object-fit: cover;
`;

const Who = styled.span`
	flex: 1;
	min-width: 0;
	line-height: 1.3;

	@media (max-width: 510px) {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}
`;

const Name = styled.span`
	display: block;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
	font-size: 14px;
	font-weight: 600;
	letter-spacing: -0.01em;
`;

const Meta = styled.span<{ $cta: boolean }>`
	display: block;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
	font-size: 12px;
	color: ${({ $cta }) => ($cta ? "var(--settings-accent-text)" : "var(--settings-text-muted)")};
`;

const SkeletonLine = styled.span<{ $width: number }>`
	display: block;
	width: ${({ $width }) => $width}px;
	max-width: 100%;
	height: 10px;
	margin: 4px 0;
	border-radius: 5px;
	background: var(--settings-surface-raised);
`;

const Chevron = styled.svg`
	flex-shrink: 0;
	color: var(--settings-text-faint);

	[dir="rtl"] & {
		transform: scaleX(-1);
	}

	@media (max-width: 510px) {
		display: none;
	}
`;

const PersonIcon = (
	<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
		<circle cx="12" cy="8" r="4" />
		<path d="M4 21a8 8 0 0 1 16 0" />
	</svg>
);

export function EnhancerAccountIdentity({
	open,
	active,
	onSelect,
	workerService,
	platform,
}: EnhancerAccountIdentityProps) {
	const [card, setCard] = useState<EnhancerAccountCard | null>(null);

	useEffect(() => {
		if (!open) return;
		let current = true;
		const load = () =>
			void workerService
				.send("getEnhancerAccountCard", { platform })
				.then((next) => {
					if (current && next) setCard(next);
				})
				.catch(() => {});
		load();
		workerService.onBroadcast("enhancer-account-updated", load);
		return () => {
			current = false;
			workerService.offBroadcast("enhancer-account-updated", load);
		};
	}, [open, workerService, platform]);

	if (!card) {
		return (
			<IdentityButton type="button" $active={active} aria-current={active ? "page" : undefined} onClick={onSelect}>
				<AvatarWrap $accent={false} />
				<Who aria-label={t("account.name")}>
					<SkeletonLine $width={110} />
					<SkeletonLine $width={70} />
				</Who>
			</IdentityButton>
		);
	}

	if (!card.loggedIn) {
		return (
			<IdentityButton type="button" $active={active} aria-current={active ? "page" : undefined} onClick={onSelect}>
				<AvatarWrap $accent={false}>{PersonIcon}</AvatarWrap>
				<Who>
					<Name>{t("account.name")}</Name>
					<Meta $cta>{t("account.logIn")}</Meta>
				</Who>
				<Chevron width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
					<path d="m9 18 6-6-6-6" />
				</Chevron>
			</IdentityButton>
		);
	}

	const displayName = card.displayName;
	const badgeImage = card.badgeImageUrl;
	const meta = card.badgesLoaded ? (card.badgeName ?? t("account.identity.noBadge")) : t("account.name");

	return (
		<IdentityButton type="button" $active={active} aria-current={active ? "page" : undefined} onClick={onSelect}>
			<AvatarWrap $accent>
				{card.avatarUrl ? <img className="avatar" src={card.avatarUrl} alt="" /> : displayName?.charAt(0).toUpperCase()}
				{badgeImage && <Pip src={badgeImage} alt="" />}
			</AvatarWrap>
			<Who>
				{displayName ? (
					<Name>
						<bdi>{displayName}</bdi>
					</Name>
				) : (
					<SkeletonLine $width={110} />
				)}
				<Meta $cta={false}>
					<bdi>{meta}</bdi>
				</Meta>
			</Who>
			<Chevron width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
				<path d="m9 18 6-6-6-6" />
			</Chevron>
		</IdentityButton>
	);
}
