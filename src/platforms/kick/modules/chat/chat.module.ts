import KickModule from "$kick/kick.module.ts";
import { cosmeticsChanged, cosmeticsEnabled } from "$shared/module/helpers/vod-cosmetics.ts";
import type { KickChatMessageEvent } from "$types/platforms/kick/kick.events.types.ts";
import type { KickSettings } from "$types/platforms/kick/kick.settings.types.ts";
import type { KickModuleConfig } from "$types/shared/module/module.types.ts";

export default class ChatModule extends KickModule {
	readonly config: KickModuleConfig = {
		name: "chat",
		appliers: [
			{
				type: "selector",
				selectors: ["#channel-chatroom"],
				callback: this.run.bind(this),
				key: "chat",
			},
			{
				type: "event",
				event: "extension:enhancer-api-refresh",
				key: "vod-chat-refresh",
				callback: () => {
					if (this.vodSlug() && cosmeticsEnabled(this.settings())) this.refreshVod();
				},
			},
			{
				type: "event",
				event: "extension:settings-refresh",
				key: "vod-chat-settings",
				callback: () => {
					if (!this.vodSlug() || !this.room || !this.isActiveRoom(this.room)) return;
					if (!cosmeticsChanged(this.lastSettings, this.settings())) return;
					this.lastSettings = this.settings();
					if (cosmeticsEnabled(this.settings())) void this.initializeChannel(this.room);
					this.refreshVod();
				},
			},
		],
	};

	private room?: Element;
	private observer?: MutationObserver;
	private lastSettings?: KickSettings;
	private readonly pendingMessages = new Set<Element>();
	private animationFrame: number | undefined;

	// Kick keeps the previous route mounted under a hidden wrapper for back navigation.
	private isActiveRoom(room: Element) {
		return room.isConnected && !room.closest('div[style*="display: none"]');
	}

	private run(rooms: Element[]) {
		const room = rooms.find((element) => this.isActiveRoom(element));
		if (!room || room === this.room) return;
		this.room = room;
		this.lastSettings = this.settings();
		this.createObserver(room);
		void this.initializeChannel(room);
		room.querySelectorAll("div[data-index]").forEach((message) => this.scheduleMessage(message));
		if (this.vodSlug() && room.querySelector("[enhancer-message-handled]")) this.refreshVod();
	}

	private vodSlug() {
		return location.pathname.match(/^\/([^/]+)\/videos\/[^/]+/)?.[1].toLowerCase();
	}

	private refreshVod() {
		if (!this.room || !this.isActiveRoom(this.room)) return;
		for (const element of this.room.querySelectorAll("#chatroom-messages div[data-index]")) {
			const data = this.getMessageData(element);
			if (!data?.message.sender?.id) continue;
			this.emitter.emit("kick:vodCosmeticsRefresh", {
				...data,
				isUsingNTV: this.kickUtils().isUsingNTV(element),
				isRerender: true,
			});
		}
	}

	private async initializeChannel(room: Element) {
		const slug = this.vodSlug();
		if (slug && !cosmeticsEnabled(this.settings())) return;
		let channelId = slug ? this.kickUtils().getVodChannelId(slug, room) : undefined;
		if (!slug) {
			await this.commonUtils().waitFor(
				() => this.kickUtils().getChannelInfo(),
				async (channelInfo) => {
					channelId = channelInfo.channelId.toString();
					return true;
				},
				{ maxRetries: 5, delay: 100 },
			);
		}
		if (!channelId) {
			try {
				const channelSlug = slug ?? this.kickUtils().getChannelChatRoomInfo()?.slug;
				if (!channelSlug) {
					this.logger.error("Failed to find chat room component");
					return;
				}
				const { data } = await this.kickApi().getChannel(channelSlug);
				channelId = data.id.toString();
			} catch (error) {
				this.logger.error("Failed to get channel data", error);
			}
		}
		if (!channelId || room !== this.room || !this.isActiveRoom(room) || slug !== this.vodSlug()) return;
		try {
			const joined = await this.enhancerApi().joinChannel(channelId);
			if (joined) {
				this.emitter.emit("extension:joined-channel");
				this.logger.info(`Joined channel ${channelId}`);
			}
		} catch (error) {
			this.logger.error("Failed to join channel", error);
		}
	}

	private getMessageData(element: Element): Omit<KickChatMessageEvent, "isUsingNTV" | "isRerender"> | null {
		const messageData = this.kickUtils().getMessageData(element);
		if (!messageData) return null;
		return {
			message: messageData,
			element,
		};
	}

	private handleMessage(element: Element) {
		try {
			if (!element.isConnected) return;
			if (element.classList.contains("ntv__chat-message--unrendered")) {
				const marker = element.getAttribute("enhancer-message-handled");
				if (marker && !marker.endsWith(":PENDING")) {
					const colonIndex = marker.lastIndexOf(":");
					const baseMarker = colonIndex === -1 ? marker : marker.slice(0, colonIndex);
					element.setAttribute("enhancer-message-handled", `${baseMarker}:PENDING`);
				}
				return;
			}
			const messageData = this.getMessageData(element);
			if (!messageData) return;
			const isUsingNTV = this.kickUtils().isUsingNTV(element);
			const marker = `${messageData.message.id}:${isUsingNTV ? "NTV" : "KICK"}`;
			const previousMarker = element.getAttribute("enhancer-message-handled");
			if (previousMarker === marker) return;
			element.setAttribute("enhancer-message-handled", marker);
			this.emitter.emit("kick:chatMessage", {
				...messageData,
				isUsingNTV,
				isRerender: previousMarker?.startsWith(`${messageData.message.id}:`) ?? false,
			});
		} catch (err) {
			this.logger.error("Failed to parse chat message", err);
		}
	}

	private scheduleMessage(element: Element) {
		this.pendingMessages.add(element);
		if (this.animationFrame !== undefined) return;
		this.animationFrame = requestAnimationFrame(() => {
			this.animationFrame = undefined;
			const messages = Array.from(this.pendingMessages);
			this.pendingMessages.clear();
			for (const message of messages) this.handleMessage(message);
		});
	}

	private scheduleMessagesFromNode(node: Node) {
		if (!(node instanceof Element)) return;
		const parentMessage = node.closest("div[data-index]");
		if (parentMessage) {
			this.scheduleMessage(parentMessage);
			return;
		}
		node.querySelectorAll("div[data-index]").forEach((message) => this.scheduleMessage(message));
	}

	private createObserver(chatRoom: Element): void {
		this.observer?.disconnect();
		this.pendingMessages.clear();
		this.observer = new MutationObserver((mutations) => {
			for (const mutation of mutations) {
				if (mutation.type === "attributes") this.scheduleMessagesFromNode(mutation.target);
				for (const node of mutation.addedNodes) this.scheduleMessagesFromNode(node);
			}
		});
		this.observer.observe(chatRoom, {
			attributes: true,
			attributeFilter: ["class"],
			childList: true,
			subtree: true,
		});
	}
}
