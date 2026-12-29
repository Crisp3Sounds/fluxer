// SPDX-License-Identifier: AGPL-3.0-or-later

const CLIP_MIME_TYPES: Readonly<Record<string, string>> = {
	mp4: 'video/mp4',
	mkv: 'video/x-matroska',
	mov: 'video/quicktime',
	webm: 'video/webm',
	avi: 'video/x-msvideo',
	wmv: 'video/x-ms-wmv',
	gif: 'image/gif',
	webp: 'image/webp',
	mp3: 'audio/mpeg',
	m4a: 'audio/mp4',
	wav: 'audio/wav',
};

export function clipMimeType(name: string): string {
	return CLIP_MIME_TYPES[name.split('.').pop()?.toLowerCase() ?? ''] ?? 'application/octet-stream';
}

export function formatMegabytes(bytes: number): string {
	const megabytes = bytes / (1024 * 1024);
	return megabytes < 10 ? `${megabytes.toFixed(1)} MB` : `${Math.round(megabytes)} MB`;
}

export function formatLength(seconds: number): string {
	const whole = Math.max(1, Math.round(seconds));
	return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

/** What to say when a clip can't be sent, or null when it fits. */
export function describeTooBig(bytes: number, limit: number): string | null {
	if (bytes <= limit) return null;
	return `This clip is ${formatMegabytes(bytes)}, and you can send up to ${formatMegabytes(limit)}. Trim it in Taketwo, or record with Quality set to Small file.`;
}
