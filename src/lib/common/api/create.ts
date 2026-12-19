import { apiPost } from './base';
import { type ApiApiKey, type ApiPreAuthKey, type ApiUser, type User } from '$lib/common/types';
import { debug } from '$lib/common/debug';
import { API_URL_APIKEY, API_URL_PREAUTHKEY, API_URL_USER } from './url';
import { mapApiPreAuthKey } from './mappers';

export async function createApiKey(expirationDays?: number) {
	// create API Key with custom expiration (default: 90 days)
	const days = expirationDays ?? 90;
	if (!Number.isInteger(days) || days <= 0) throw new Error('Expiration must be positive');
	const date = new Date();
	date.setDate(date.getDate() + days);
	const { apiKey } = await apiPost<ApiApiKey>(API_URL_APIKEY, { expiration: date.toISOString() });
	return apiKey;
}

export async function createUser(
	username: string,
	profile: { displayName?: string; email?: string; pictureUrl?: string } = {},
): Promise<User> {
	if (username.length === 0) {
		throw new Error('Username cannot be empty');
	}
	const data = { ...profile, name: username };
	const { user } = await apiPost<ApiUser>(API_URL_USER, data);
	debug('Created user "' + username + '"');
	return user;
}

export async function createPreAuthKey(
	user: User | null,
	ephemeral: boolean,
	reusable: boolean,
	expiration: Date | string,
	tags: string[] = [],
) {
	const data = {
		user: user?.id,
		reusable,
		ephemeral,
		expiration: new Date(expiration).toISOString(),
		aclTags: tags.map((tag) => (tag.startsWith('tag:') ? tag : 'tag:' + tag)),
	};
	const { preAuthKey } = await apiPost<ApiPreAuthKey>(API_URL_PREAUTHKEY, data);
	return mapApiPreAuthKey(preAuthKey);
}
