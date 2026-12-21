/**
 * One way to load a attachment: an address, or a function that fetches it and gives back an
 * address (a `blob:` URL of a download that needs the host's own request, say).
 */
export type AttachmentSource = string | (() => Promise<string | undefined | null>);

/**
 * Turns what a question stores for a attachment image or document into the sources to load it from,
 * best first. A host that keeps files behind its own download (a file id, a token that changes)
 * sets one with `setAttachmentResolver`; without it the stored value is the address.
 */
export type AttachmentResolver = (value: string) => AttachmentSource | AttachmentSource[] | undefined | null;

let resolver: AttachmentResolver | undefined;

export function setAttachmentResolver(next?: AttachmentResolver): void {
  resolver = next;
}

/** The sources for a stored value, those `safe` refuses dropped; the value itself when no resolver gives any. */
export function resolveAttachmentSources(
  value: string | undefined,
  safe: (src: string | undefined) => string | undefined,
): AttachmentSource[] {
  const stored = value?.trim();
  if (!stored) return [];
  const resolved = resolver ? [resolver(stored) ?? []].flat() : [];
  const sources = (resolved.length ? resolved : [stored]).filter(
    (source) => typeof source === "function" || !!safe(source),
  );
  return [...new Set(sources)];
}
