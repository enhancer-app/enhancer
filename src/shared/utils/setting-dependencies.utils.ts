import type { SettingDefinition } from "$types/shared/components/settings.component.types.ts";

type SettingNode<T> = { setting: SettingDefinition<T>; children: SettingDefinition<T>[] };

type RenderGroup<T> = { kind: "card"; items: SettingNode<T>[] } | { kind: "panel"; item: SettingDefinition<T> };

export function groupSettings<T>(settings: SettingDefinition<T>[], nest: boolean): RenderGroup<T>[] {
	const groups: RenderGroup<T>[] = [];
	for (const setting of settings) {
		if (setting.hideInfo) {
			groups.push({ kind: "panel", item: setting });
			continue;
		}
		let last = groups[groups.length - 1];
		if (last?.kind !== "card") {
			last = { kind: "card", items: [] };
			groups.push(last);
		}
		const dependency = setting.dependsOn;
		const parent =
			nest && dependency && (dependency.value ?? true) === true
				? last.items.find((node) =>
						[node.setting, ...node.children].some((item) => item.id === dependency.key && item.type === "toggle"),
					)
				: undefined;
		if (parent) parent.children.push(setting);
		else last.items.push({ setting, children: [] });
	}
	return groups;
}

export function isSettingDisabled<T>(
	setting: SettingDefinition<T>,
	definitions: SettingDefinition<T>[],
	settings: T,
): boolean {
	const dependency = setting.dependsOn;
	if (!dependency) return false;
	if (settings[dependency.key as keyof T] !== (dependency.value ?? true)) return true;
	const parent = definitions.find((definition) => definition.id === dependency.key);
	return parent ? isSettingDisabled(parent, definitions, settings) : false;
}
