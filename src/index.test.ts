import { describe, it, expect, vi, afterEach } from 'vitest';
import {
	restoreCredentials,
	storeCredentials,
	apiKeyPrefix,
	isCurrentKey,
} from '$lib/common/credentials';
import { ACLBuilder } from '$lib/common/acl.svelte';
import { App } from '$lib/States.svelte';
import {
	disableRoutes,
	parseAuthId,
	setPolicy,
	verifyCredentials,
	expireNode,
	deleteApiKey,
} from '$lib/common/api';
import type { Node } from '$lib/common/types';
import { ApiAuthErrorUnauthorized } from '$lib/common/errors';

function storage(): Storage {
	const values = new Map<string, string>();
	return {
		getItem: (key) => values.get(key) ?? null,
		setItem: (key, value) => {
			values.set(key, value);
		},
		removeItem: (key) => {
			values.delete(key);
		},
		clear: () => values.clear(),
		key: (index) => [...values.keys()][index] ?? null,
		get length() {
			return values.size;
		},
	};
}

const origin = 'https://headscale.test';
const key = 'hskey-api-aBc_123-4567-' + 'x'.repeat(64);

describe('remembered credentials', () => {
	it('restores the same origin and ignores a stale authorization cache', () => {
		const local = storage();
		local.setItem('apiKey', JSON.stringify(' ' + key + ' '));
		local.setItem('apiKeyInfo', 'null');
		expect(restoreCredentials(local, storage(), origin)).toEqual({
			apiUrl: origin,
			apiKey: key,
			remember: true,
		});
	});
	it('supports legacy raw strings and does not mutate storage while reading', () => {
		const local = storage(),
			session = storage();
		local.setItem('apiRememberMe', 'true');
		local.setItem('apiUrl', origin);
		session.setItem('apiKey', key);
		expect(restoreCredentials(local, session, origin).apiKey).toBe(key);
		expect(session.getItem('apiKey')).toBe(key);
		expect(local.getItem('apiKey')).toBeNull();
	});
	it('moves the key only on explicit save and clears inactive storage', () => {
		const local = storage(),
			session = storage();
		for (const remember of [true, false, true]) {
			const credentials = { apiUrl: origin, apiKey: key, remember };
			storeCredentials(local, session, credentials);
			expect(restoreCredentials(local, session, origin)).toEqual(credentials);
			expect((remember ? session : local).getItem('apiKey')).toBeNull();
			expect(restoreCredentials(local, storage(), origin).apiKey).toBe(remember ? key : '');
		}
	});
	it('recognizes both masked key formats and URL-safe dashes', () => {
		expect(isCurrentKey('hskey-api-aBc_123-4567-***', key)).toBe(true);
		expect(isCurrentKey('abc_def***', 'abc_def.secret')).toBe(true);
		expect(isCurrentKey('hskey-api-aBc_123-4568-***', key)).toBe(false);
		expect(apiKeyPrefix(key)).toBe('aBc_123-4567');
		expect(() => apiKeyPrefix('bad/key')).toThrow();
	});
});

describe('Headscale API', () => {
	afterEach(() => vi.unstubAllGlobals());
	it('accepts a registration link or auth ID', () => {
		const id = 'hskey-authreq-' + 'a'.repeat(24);
		expect(parseAuthId(origin + '/register/' + id + '/?lang=zh')).toBe(id);
		expect(parseAuthId(id)).toBe(id);
		expect(() => parseAuthId(key)).toThrow();
	});
	it('round trips a grants-only policy and SSH check rules without adding acls', () => {
		const policy = {
			grants: [{ src: ['*'], dst: ['tag:db'], ip: ['tcp:443'] }],
			tests: [],
			sshTests: [],
			ssh: [
				{
					action: 'check',
					checkPeriod: '8h',
					src: ['alice@'],
					dst: ['autogroup:self'],
					users: ['root'],
				},
			],
			nodeAttrs: [],
			randomizeClientPort: true,
			autoApprovers: { routes: {} },
		};
		expect(JSON.parse(ACLBuilder.fromPolicy(JSON.stringify(policy)).JSON())).toEqual(policy);
		expect(JSON.parse(ACLBuilder.fromPolicy('{"acls":[]}').JSON())).toEqual({ acls: [] });
	});
	it('does not write a rejected policy', async () => {
		App.apiUrl.value = origin;
		const request = vi
			.fn()
			.mockResolvedValue(Response.json({ code: 3, message: 'invalid policy' }, { status: 400 }));
		vi.stubGlobal('fetch', request);
		await expect(setPolicy(ACLBuilder.emptyACL())).rejects.toThrow('invalid policy');
		expect(request).toHaveBeenCalledTimes(1);
		expect(request.mock.calls[0][0]).toBe(origin + '/api/v1/policy/check');
	});
	it('recognizes HTTP 401 even with a proxy-generated response body', async () => {
		vi.stubGlobal('fetch', async () => new Response('<html>Unauthorized</html>', { status: 401 }));
		await expect(verifyCredentials(origin, key)).rejects.toBeInstanceOf(ApiAuthErrorUnauthorized);
	});
	it('does not grant access when the proxy returns an HTML fallback', async () => {
		vi.stubGlobal('fetch', async () => new Response('<html>Login</html>'));
		await expect(verifyCredentials(origin, key)).rejects.toThrow();
	});
	it('revokes the paired exit routes and preserves unrelated subnets', async () => {
		App.apiUrl.value = origin;
		const node = { id: '1', approvedRoutes: ['0.0.0.0/0', '::/0', '192.168.0.0/24'] } as Node;
		const request = vi
			.fn()
			.mockResolvedValue(Response.json({ node: { ...node, approvedRoutes: ['192.168.0.0/24'] } }));
		vi.stubGlobal('fetch', request);
		await disableRoutes(node, '::/0');
		expect(JSON.parse(request.mock.calls[0][1].body)).toEqual({ routes: ['192.168.0.0/24'] });
	});
	it('distinguishes disabling expiry from expiring immediately', async () => {
		App.apiUrl.value = origin;
		const node = { id: '42' } as Node;
		const request = vi.fn(async (_url: string) => Response.json({ node }));
		vi.stubGlobal('fetch', request);
		await expireNode(node, null);
		await expireNode(node);
		expect(request.mock.calls.flatMap(([url]) => [url])).toEqual([
			origin + '/api/v1/node/42/expire?disable_expiry=true',
			origin + '/api/v1/node/42/expire',
		]);
	});
	it('propagates failed deletions instead of displaying success', async () => {
		App.apiUrl.value = origin;
		vi.stubGlobal('fetch', async () =>
			Response.json({ code: 2, message: 'not found' }, { status: 500 }),
		);
		await expect(deleteApiKey('hskey-api-aBc_123-4567-***')).rejects.toThrow('not found');
	});
});
