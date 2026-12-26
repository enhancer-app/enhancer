const FAMILY = "Enhancer Arabic";
const UNICODE_RANGE = "U+0600-06FF, U+0750-077F, U+08A0-08FF, U+FB50-FDFF, U+FE70-FEFF";
const FACES = [
	{ weight: "100 500", fonts: ["Segoe UI", "SF Arabic", "Geeza Pro", "Noto Sans Arabic", "Tahoma"] },
	{
		weight: "501 900",
		fonts: ["Segoe UI Bold", "SF Arabic Bold", "Geeza Pro Bold", "Noto Sans Arabic Bold", "Tahoma Bold"],
	},
];

let added = false;

export function addArabicFont(): void {
	if (added || typeof document === "undefined") return;
	added = true;
	for (const { weight, fonts } of FACES) {
		const source = fonts.map((font) => `local("${font}")`).join(", ");
		document.fonts.add(new FontFace(FAMILY, source, { weight, unicodeRange: UNICODE_RANGE }));
	}
}
