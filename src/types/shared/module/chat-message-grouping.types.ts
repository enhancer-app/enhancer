export type ChatMessageGroupingData = {
	author: string | undefined;
	canGroup: boolean;
};

export type ChatMessageGroupingSelectors = {
	header: string[];
	separator: string[];
	body?: string[];
	line: string[];
};
