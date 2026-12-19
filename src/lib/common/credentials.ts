export type Credentials = { apiUrl: string; apiKey: string; remember: boolean };

function readString(storage: Storage, name: string): string {
	const raw = storage.getItem(name);
	if (!raw) return '';
	try {
		const value = JSON.parse(raw);
		return typeof value === 'string' ? value.trim() : '';
	} catch {
		// Older builds used plain strings.
		return raw.trim();
	}
}

export function restoreCredentials(local: Storage, session: Storage, origin: string): Credentials {
	const saved = readString(local, 'apiKey');
	const temporary = readString(session, 'apiKey');
	const preference = local.getItem('apiRememberMe');
	const remember =
		preference === null ? !temporary : preference === 'true' || preference === '"true"';
	const apiKey = remember ? saved || temporary : temporary || saved;
	return {
		apiKey,
		apiUrl:
			(!remember && temporary && readString(session, 'apiUrl')) ||
			readString(local, 'apiUrl') ||
			(apiKey ? origin : ''),
		remember,
	};
}

export function storeCredentials(local: Storage, session: Storage, credentials: Credentials) {
	const { apiUrl, apiKey, remember } = credentials;
	const target = remember ? local : session;
	if (apiKey) target.setItem('apiKey', JSON.stringify(apiKey));
	else target.removeItem('apiKey');
	(remember ? session : local).removeItem('apiKey');
	if (!remember && apiKey) session.setItem('apiUrl', JSON.stringify(apiUrl));
	else session.removeItem('apiUrl');
	local.setItem('apiRememberMe', JSON.stringify(remember));
	local.setItem('apiUrl', JSON.stringify(apiUrl));
	local.removeItem('apiKeyInfo');
}

// Headscale renders masked prefixes for both hskey-api- and legacy dot keys.
// Prefixes may themselves contain dashes.
export function apiKeyPrefix(key: string): string {
	const match = /^hskey-api-([\w-]{12})-/.exec(key) ?? /^([\w-]{7})(?:\.|\*{3}$)/.exec(key);
	if (match) return match[1];
	if (/^(?:[\w-]{7}|[\w-]{12})$/.test(key)) return key;
	throw new Error('Invalid API key prefix');
}

export function isCurrentKey(prefix: string, key: string): boolean {
	try {
		return apiKeyPrefix(prefix) === apiKeyPrefix(key);
	} catch {
		return false;
	}
}
