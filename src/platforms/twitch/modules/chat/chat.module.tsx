import { cosmeticsChanged, cosmeticsEnabled } from "$shared/module/helpers/vod-cosmetics.ts";
import QueueFactory from "$shared/queue/queue-factory.ts";
import type { ChatType, TwitchChatMessage } from "$types/platforms/twitch/twitch.events.types.ts";
import type { TwitchSettings } from "$types/platforms/twitch/twitch.settings.types.ts";
import type { ChatControllerComponent } from "$types/platforms/twitch/twitch.utils.types.ts";
import type { TwitchModuleConfig } from "$types/shared/module/module.types.ts";
import type { QueueValue } from "$types/shared/queue.types.ts";
import TwitchModule from "../../twitch.module.ts";

export default class ChatModule extends TwitchModule {
	static readonly TWITCHTV_CHAT_SELECTOR = ".chat-scrollable-area__message-container";
	static readonly SEVENTV_CHAT_SELECTOR = "main.seventv-chat-list";
	static readonly SEVENTV_NATIVE_CHAT_SELECTOR = "seventv-container.seventv-chat-list";
	static readonly VOD_CHAT_SELECTOR = ".video-chat__message-list-wrapper ul";
	private static readonly VOD_MESSAGE_SELECTOR = ".vod-message";
	static readonly TWITCHTV_MESSAGE_SELECTOR = ".chat-line__message";
	static readonly SEVENTV_MESSAGE_SELECTOR = ".seventv-message[msg-id]";
	static readonly VALID_MESSAGE_TYPES_IDS = [0];

	private observer: MutationObserver | undefined;
	private vodChannelId?: string;
	private lastSettings?: TwitchSettings;
	private messageHandlerApi: ChatControllerComponent["props"]["messageHandlerAPI"] | undefined;
	private messageHandler: ChatControllerComponent["props"]["messageHandlerAPI"]["handleMessage"] | undefined;
	private messageHandlerGetter: PropertyDescriptor["get"];
	private readonly emittedMessages = new WeakSet<TwitchChatMessage>();
	private readonly sevenTvMessageQueue = new QueueFactory<TwitchChatMessage & QueueValue>().create({ expire: 300 });

	readonly config: TwitchModuleConfig = {
		name: "chat",
		appliers: [
			{
				type: "selector",
				key: "chat",
				selectors: [
					ChatModule.TWITCHTV_CHAT_SELECTOR,
					ChatModule.SEVENTV_CHAT_SELECTOR,
					ChatModule.SEVENTV_NATIVE_CHAT_SELECTOR,
				],
				callback: this.run.bind(this),
				once: true,
			},
			{
				type: "selector",
				key: "vod-chat",
				selectors: [ChatModule.VOD_CHAT_SELECTOR],
				validateUrl: () => !!this.vodId(),
				callback: this.startVod.bind(this),
				once: true,
			},
			{
				type: "event",
				key: "vod-chat-settings",
				event: "extension:settings-refresh",
				callback: () => {
					if (!this.vodId() || !cosmeticsChanged(this.lastSettings, this.settings())) return;
					this.startVod([...document.querySelectorAll(ChatModule.VOD_CHAT_SELECTOR)]);
				},
			},
			{
				type: "event",
				key: "vod-chat-refresh",
				event: "extension:enhancer-api-refresh",
				callback: () => {
					if (!this.vodId() || !cosmeticsEnabled(this.settings())) return;
					document.querySelectorAll(ChatModule.VOD_CHAT_SELECTOR).forEach((list) => this.handleVodNode(list));
				},
			},
			{
				type: "event",
				key: "chat",
				event: "twitch:chatInitialized",
				callback: this.initializeChannel.bind(this),
			},
		],
	};

	private async initializeChannel(channelId: string) {
		try {
			const joined = await this.enhancerApi().joinChannel(channelId);
			if (joined) {
				this.emitter.emit("extension:joined-channel");
				this.logger.info(`Joined channel ${channelId}`);
			}
		} catch (error) {
			if (this.vodChannelId === channelId) this.vodChannelId = undefined;
			this.logger.error("Failed to join channel", error);
		}
	}

	private run(elements: Element[]) {
		this.vodChannelId = undefined;
		if (elements.length > 1) this.logger.warn("Found multiple chat elements");
		this.subscribeToSevenTvMessages();
		this.createObserver([
			...document.querySelectorAll(ChatModule.TWITCHTV_CHAT_SELECTOR),
			...document.querySelectorAll(ChatModule.SEVENTV_CHAT_SELECTOR),
			...document.querySelectorAll(ChatModule.SEVENTV_NATIVE_CHAT_SELECTOR),
		]);
		this.logger.info("Injected chat module");

		this.broadcastInitializeChannel();
	}

	async broadcastInitializeChannel() {
		await this.commonUtils()
			.waitFor<ChatControllerComponent>(
				() => {
					const controller = this.twitchUtils().getChatController();
					return controller?.props.channelID && controller.props.messageHandlerAPI ? controller : undefined;
				},
				(controller, attempt) => {
					this.subscribeToSevenTvMessages(controller.props.messageHandlerAPI);
					this.emitter.emit("twitch:chatInitialized", controller.props.channelID);
					this.logger.info(`Initialized chat (attempt: ${attempt})`);
					return true;
				},
				{ delay: 100, maxRetries: 20, initialDelay: 30 },
			)
			.catch(() => this.logger.warn("Failed to detect channelID for chat initialization after 20 attempts."));
	}

	private vodId() {
		return location.pathname.match(/^\/videos\/(\d+)/)?.[1];
	}

	private startVod(lists: Element[]) {
		if (!lists.length) return;
		const wasEnabled = this.lastSettings && cosmeticsEnabled(this.lastSettings);
		this.lastSettings = this.settings();
		if (cosmeticsEnabled(this.settings())) {
			this.createObserver(lists, (node) => this.handleVodNode(node), { childList: true });
		} else {
			this.observer?.disconnect();
			if (wasEnabled) lists.forEach((list) => this.handleVodNode(list));
		}
	}

	private handleVodNode(node: Node) {
		if (!(node instanceof Element) || !node.isConnected) return;
		const videoId = this.vodId();
		if (!videoId) return;
		const selector = ChatModule.VOD_MESSAGE_SELECTOR;
		const rows = node.matches(selector) ? [node] : node.querySelectorAll(selector);
		for (const element of rows) {
			const message = this.twitchUtils().getVodMessage(element, videoId);
			if (!message) continue;
			if (this.vodChannelId !== message.channelId && cosmeticsEnabled(this.settings())) {
				this.vodChannelId = message.channelId;
				void this.initializeChannel(message.channelId);
			}
			// Live chat events also trigger mention sounds and watchtime tracking.
			this.emitter.emit("twitch:vodMessage", { element, message, type: "VOD" });
		}
	}

	private createObserver(
		elements: Element[],
		handleNode = this.handleAddedNode.bind(this),
		options: MutationObserverInit = { attributeFilter: ["msg-id"], childList: true, subtree: true },
	) {
		this.observer?.disconnect();
		this.observer = new MutationObserver((list) => {
			for (const mutation of list) {
				if (mutation.type === "attributes") handleNode(mutation.target);
				for (const node of mutation.addedNodes) handleNode(node);
			}
		});
		elements.forEach((element) => this.observer?.observe(element, options));
		elements.forEach((element) => handleNode(element, true));
	}

	private handleAddedNode(node: Node, isReplay = false) {
		if (!(node instanceof Element)) return;
		this.handleMessages(node, ChatModule.TWITCHTV_MESSAGE_SELECTOR, "TWITCH", isReplay);
		this.handleMessages(node, ChatModule.SEVENTV_MESSAGE_SELECTOR, "7TV", isReplay);
	}

	private handleMessages(node: Element, selector: string, type: ChatType, isReplay: boolean) {
		const parentMessage = node.closest(selector);
		if (parentMessage) {
			this.handleMessage(parentMessage, type, isReplay);
			return;
		}
		node.querySelectorAll(selector).forEach((element) => this.handleMessage(element, type, isReplay));
	}

	private handleMessage(element: Element, type: ChatType, isReplay: boolean) {
		const message = type === "7TV" ? this.getSevenTvMessage(element) : this.twitchUtils().getChatMessage(element);
		if (!message?.id) return;
		if (!ChatModule.VALID_MESSAGE_TYPES_IDS.includes(message.type ?? 0)) return;
		if (type === "TWITCH" && this.getSevenTvChatElement()) {
			const sevenTvElement = this.findSevenTvMessageElement(message.id);
			if (sevenTvElement) this.handleMessage(sevenTvElement, "7TV", isReplay);
			return;
		}

		const marker = `${type}:${message.nonce || message.id}`;
		if (element.getAttribute("enhancer-message-handled") === marker) return;
		element.setAttribute("enhancer-message-handled", marker);
		const wasEmitted = this.emittedMessages.has(message);
		this.emittedMessages.add(message);
		this.emitter.emit("twitch:chatMessage", {
			element,
			message: { ...message, createdAt: message.createdAt ?? Date.now() },
			type,
			isReplay: isReplay || wasEmitted,
		});
	}

	private sevenTvChatElement: Element | null = null;

	private getSevenTvChatElement(): Element | null {
		if (this.sevenTvChatElement?.isConnected) return this.sevenTvChatElement;
		this.sevenTvChatElement = document.querySelector(ChatModule.SEVENTV_CHAT_SELECTOR);
		return this.sevenTvChatElement;
	}

	private subscribeToSevenTvMessages(
		messageHandlerApi = this.twitchUtils().getChatController()?.props.messageHandlerAPI,
	) {
		if (!this.getSevenTvChatElement()) return;
		if (!messageHandlerApi) return;
		const descriptor = Object.getOwnPropertyDescriptor(messageHandlerApi, "handleMessage");
		if (
			messageHandlerApi === this.messageHandlerApi &&
			((this.messageHandlerGetter && descriptor?.get === this.messageHandlerGetter) ||
				(this.messageHandler && descriptor?.value === this.messageHandler))
		) {
			return;
		}
		if (descriptor && !descriptor.configurable) return;

		const chatModule = this;
		const wrapHandler = (originalHandler: ChatControllerComponent["props"]["messageHandlerAPI"]["handleMessage"]) => {
			return function (
				this: ChatControllerComponent["props"]["messageHandlerAPI"],
				...messages: Parameters<typeof originalHandler>
			) {
				for (const message of messages) chatModule.bufferSevenTvMessage(message);
				return originalHandler.apply(this, messages);
			};
		};

		if (descriptor?.get) {
			const originalGetter = descriptor.get;
			const messageHandlerGetter = function (this: ChatControllerComponent["props"]["messageHandlerAPI"]) {
				const originalHandler = originalGetter.call(this);
				return typeof originalHandler === "function" ? wrapHandler(originalHandler) : originalHandler;
			};
			Object.defineProperty(messageHandlerApi, "handleMessage", {
				...descriptor,
				get: messageHandlerGetter,
			});
			this.messageHandlerApi = messageHandlerApi;
			this.messageHandler = undefined;
			this.messageHandlerGetter = messageHandlerGetter;
			return;
		}

		const originalHandler = messageHandlerApi.handleMessage;
		if (typeof originalHandler !== "function") return;
		const messageHandler = wrapHandler(originalHandler);
		Object.defineProperty(messageHandlerApi, "handleMessage", {
			configurable: true,
			enumerable: descriptor?.enumerable ?? false,
			value: messageHandler,
			writable: descriptor?.writable ?? true,
		});
		this.messageHandlerApi = messageHandlerApi;
		this.messageHandler = messageHandler;
		this.messageHandlerGetter = undefined;
	}

	private bufferSevenTvMessage(rawMessage: TwitchChatMessage) {
		const wrappedMessage = (rawMessage as any).message;
		const isWrappedMessage =
			wrappedMessage && typeof wrappedMessage === "object" && "id" in wrappedMessage && "user" in wrappedMessage;
		const message = isWrappedMessage ? (wrappedMessage as TwitchChatMessage) : rawMessage;
		const createdAt = Date.now();

		if (ChatModule.VALID_MESSAGE_TYPES_IDS.includes(message.type) || isWrappedMessage) {
			if (message.nonce) {
				this.sevenTvMessageQueue.addByValue({ ...message, createdAt, queueKey: message.nonce });
			}
			if (message.id) {
				this.sevenTvMessageQueue.addByValue({ ...message, createdAt, queueKey: message.id });
				this.processSevenTvMessage(message.id);
			}
			return;
		}

		if (!this.isNonceLinkMessage(message)) return;
		const queuedMessage = this.sevenTvMessageQueue.getAndRemove(message.nonce);
		if (!queuedMessage || !message.id) return;
		this.sevenTvMessageQueue.addByValue({ ...queuedMessage, id: message.id, queueKey: message.id });
		this.processSevenTvMessage(message.id);
	}

	private isNonceLinkMessage(message: TwitchChatMessage) {
		if (!message.nonce || !message.id) return false;
		return !message.user && typeof message.messageBody !== "string";
	}

	private processSevenTvMessage(id: string) {
		const element = this.findSevenTvMessageElement(id);
		if (element) this.handleMessage(element, "7TV", false);
	}

	private findSevenTvMessageElement(id: string) {
		const root = this.getSevenTvChatElement() ?? document;
		return root.querySelector(`${ChatModule.SEVENTV_MESSAGE_SELECTOR}[msg-id="${CSS.escape(id)}"]`);
	}

	private twitchChatElement: Element | null = null;

	private getTwitchChatElement(): Element | null {
		if (this.twitchChatElement?.isConnected) return this.twitchChatElement;
		this.twitchChatElement = document.querySelector(ChatModule.TWITCHTV_CHAT_SELECTOR);
		return this.twitchChatElement;
	}

	private getSevenTvMessage(element: Element) {
		const id = element.getAttribute("msg-id");
		if (!id) return;
		const queuedMessage = this.sevenTvMessageQueue.get(id);
		if (queuedMessage) {
			if (queuedMessage.nonce) this.sevenTvMessageQueue.remove(queuedMessage.nonce);
			return queuedMessage;
		}

		// Newest lines are appended last, so scanning backwards matches on the first few instead of the whole chat.
		const nativeElements = (this.getTwitchChatElement() ?? document).querySelectorAll(
			ChatModule.TWITCHTV_MESSAGE_SELECTOR,
		);
		for (let index = nativeElements.length - 1; index >= 0; index--) {
			const message = this.twitchUtils().getChatMessage(nativeElements[index]);
			if (message?.id === id) return message;
		}
	}
}
