import { decodeBase64, encodeBase64 } from "$shared/apis/enhancer-snapshot.ts";

/** Packs with gzip. The result is base64, because extension storage only keeps JSON. */
export async function packText(text: string): Promise<string> {
	const packed = new Blob([text]).stream().pipeThrough(new CompressionStream("gzip"));
	return encodeBase64(new Uint8Array(await new Response(packed).arrayBuffer()));
}

/** Returns null when the text is cut or changed. The checksum in gzip detects that. */
export async function unpackText(packed: string): Promise<string | null> {
	try {
		const bytes = new Blob([decodeBase64(packed) as Uint8Array<ArrayBuffer>]);
		return await new Response(bytes.stream().pipeThrough(new DecompressionStream("gzip"))).text();
	} catch {
		return null;
	}
}
