import { PreAuthKey } from '$lib/common/types';

export function mapApiPreAuthKey(data: PreAuthKey): PreAuthKey {
	if (!data.id || !data.key) throw new Error('Invalid pre-auth key response');
	return new PreAuthKey(
		data.user ?? null,
		String(data.id),
		data.key,
		data.reusable,
		data.ephemeral,
		data.used,
		data.expiration ?? '',
		data.createdAt,
		data.aclTags ?? [],
	);
}
