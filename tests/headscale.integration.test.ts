import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { App } from '$lib/States.svelte';
import { ACLBuilder } from '$lib/common/acl.svelte';
import { devices, parsePolicy, preview } from '$lib/common/topology';
import * as api from '$lib/common/api';
import { isCurrentKey } from '$lib/common/credentials';

async function availablePort() {
	const server = createServer();
	await new Promise<void>((done, fail) => server.once('error', fail).listen(0, '127.0.0.1', done));
	const address = server.address();
	server.close();
	if (!address || typeof address === 'string') throw new Error('No loopback port');
	return address.port;
}

// Never point these mutation tests at an existing server. Start a disposable
// process, database, socket, keys and DERP map, all isolated from the host.
describe.skipIf(!process.env.HEADSCALE_BIN)('Headscale API integration', () => {
	let dir: string;
	let service: ChildProcess;
	beforeAll(async () => {
		const bin = resolve(process.env.HEADSCALE_BIN!);
		dir = mkdtempSync(resolve('.headscale-test-'));
		const version = execFileSync(bin, ['version'], { cwd: dir, encoding: 'utf8' });
		console.info('Testing', version.split('\n')[0].trim());
		const config = join(dir, 'config.yaml');
		const [http, metrics, grpc] = await Promise.all([
			availablePort(),
			availablePort(),
			availablePort(),
		]);
		const address = '127.0.0.1:' + http;
		App.apiUrl.value = 'http://' + address;
		writeFileSync(
			join(dir, 'derp.yaml'),
			'regions: {901: {regionid: 901, regioncode: test, regionname: test, nodes: [{name: 901a, regionid: 901, hostname: example.test, ipv4: 127.0.0.1}]}}',
		);
		writeFileSync(
			config,
			JSON.stringify({
				server_url: App.apiUrl.value,
				listen_addr: address,
				metrics_listen_addr: '127.0.0.1:' + metrics,
				grpc_listen_addr: '127.0.0.1:' + grpc,
				noise: { private_key_path: join(dir, 'noise.key') },
				prefixes: { v4: '100.64.0.0/10', v6: 'fd7a:115c:a1e0::/48' },
				derp: { urls: [], paths: [join(dir, 'derp.yaml')], auto_update_enabled: false },
				disable_check_updates: true,
				database: { type: 'sqlite', sqlite: { path: join(dir, 'db') } },
				policy: { mode: 'database' },
				dns: { magic_dns: false, override_local_dns: false },
				unix_socket: join(dir, 'hs.sock'),
			}),
		);
		service = spawn(bin, ['-c', config, 'serve'], { cwd: dir, stdio: 'ignore' });
		await new Promise<void>((ok, fail) => service.once('error', fail).once('spawn', ok));
		for (let i = 0; i < 60; i++) {
			if (service.exitCode !== null) throw new Error('Headscale exited during startup');
			if (
				await fetch(App.apiUrl.value + '/health')
					.then((r) => r.ok)
					.catch(() => false)
			)
				break;
			await delay(100);
		}
		App.apiKey.value = execFileSync(
			bin,
			['-c', config, 'apikeys', 'create', '--expiration', '1h'],
			{ encoding: 'utf8', cwd: dir },
		).trim();
	}, 15000);
	afterAll(async () => {
		if (service?.pid && service.exitCode === null) {
			await new Promise<void>((done) => {
				service.once('exit', () => done());
				service.kill();
			});
		}
		if (dir) rmSync(dir, { recursive: true, force: true });
	}, 15000);

	it('validates a stored key, queries health, creates, expires and removes a second key', async () => {
		await App.populateAll();
		expect(App.hasValidApi).toBe(true);
		expect((await api.getHealth()).databaseConnectivity).toBe(true);
		const key = await api.createApiKey(1);
		const current = (await api.verifyCredentials(App.apiUrl.value, key)).find((k) =>
			isCurrentKey(k.prefix, key),
		);
		expect(current).toBeDefined();
		await api.expireApiKey(key);
		await expect(api.verifyCredentials(App.apiUrl.value, key)).rejects.toThrow();
		await api.deleteApiKey(current!.prefix);
		expect(await api.getApiKeys()).toHaveLength(1);
	});
	it('creates, filters, renames and deletes users', async () => {
		const user = await api.createUser('temp', {
			email: 'temp+test@example.test',
			displayName: 'Hello',
		});
		expect((await api.getUsers(undefined, { email: user.email }))[0].id).toBe(user.id);
		const renamed = await api.renameUser(user, 'renamed');
		expect(renamed.name).toBe('renamed');
		expect(await api.deleteUser(renamed)).toBe(true);
		expect(await api.getUsers(undefined, { id: user.id })).toEqual([]);
	});
	it('checks and writes grants, SSH check, node attributes and tests without losing fields', async () => {
		await api.createUser('tester');
		const policy = {
			tagOwners: { 'tag:server': ['tester@'] },
			grants: [{ src: ['tester@'], dst: ['tag:server'], ip: ['*'] }],
			nodeAttrs: [{ target: ['*'], attr: ['randomize-client-port'] }],
			tests: [],
			sshTests: [],
			ssh: [
				{
					action: 'check',
					src: ['tester@'],
					dst: ['autogroup:self'],
					users: ['root'],
					checkPeriod: '12h',
				},
			],
		};
		await api.setPolicy(ACLBuilder.fromPolicy(JSON.stringify(policy)));
		await expect(api.checkPolicy('{"acls": "invalid"}')).rejects.toThrow();
		expect(JSON.parse(await api.getPolicy())).toEqual(policy);
	});
	it('manages user and tag-only pre-auth keys and preserves new usage information', async () => {
		const user = (await api.getUsers())[0];
		for (const owner of [user, null]) {
			const key = await api.createPreAuthKey(
				owner,
				false,
				false,
				new Date(Date.now() + 3600000),
				owner ? [] : ['tag:server'],
			);
			expect(key.user?.id).toBe(owner?.id);
			expect(key.key.includes('*')).toBe(false);
			App.preAuthKeys.value = [key];
			await App.populatePreAuthKeys();
			expect(App.preAuthKeys.value[0].key === key.key).toBe(true);
			await api.expirePreAuthKey(key);
			await App.populatePreAuthKeys();
			expect(new Date(App.preAuthKeys.value[0].expiration).getTime()).toBeLessThanOrEqual(
				Date.now(),
			);
			await api.deletePreAuthKey(key);
			expect(await api.getPreAuthKeys()).toEqual([]);
		}
	});
	async function pending(id: string) {
		const key = 'hskey-authreq-' + id.repeat(24);
		await api.apiPost('/api/v1/debug/node', { key, user: 'tester', name: 'client-' + id });
		return key;
	}
	it(
		'maps a saved grant to a tagged node without inventing a subnet advertisement',
		{ timeout: 30000 },
		async () => {
			const client = await api.createNode(await pending('d'), 'tester');
			const subnet = '10.42.0.0/16';
			const edge = await api.createNode(await pending('e'), 'tester');
			try {
				await api.setNodeTags(edge, ['server']);
				await api.enableRoutes(edge, subnet);
				const network = devices(await api.getNodes());
				const source = network.find((device) => device.node.id === client.id)!;
				const { targets } = preview(
					parsePolicy(await api.getPolicy()),
					source,
					network,
					await api.getUsers(),
				);
				expect(targets.map((item) => item.key)).toEqual(['node:' + edge.id]);
				expect(targets[0].device!.branches).toContainEqual(
					expect.objectContaining({ prefix: subnet, state: 'withdrawn' }),
				);
			} finally {
				await api.deleteNode(client);
				await api.deleteNode(edge);
			}
		},
	);
	it('approves and rejects pending authentication requests', async () => {
		await api.resolveAuth(await pending('a'), 'approve');
		await api.resolveAuth(await pending('b'), 'reject');
	});
	it(
		'registers and updates a node, including paired exit routes, expiry, tags and backfill',
		{ timeout: 30000 },
		async () => {
			const node = await api.createNode(await pending('c'), 'tester');
			expect((await api.getNode(node.id)).id).toBe(node.id);
			expect((await api.getNodes('tester')).some((n) => n.id === node.id)).toBe(true);
			expect((await api.renameNode(node, 'updated')).givenName).toBe('updated');
			const subnet = '10.42.0.0/16';
			const routes = await api.enableRoutes(node, subnet, '0.0.0.0/0');
			expect(routes).toEqual(expect.arrayContaining([subnet, '0.0.0.0/0', '::/0']));
			expect(await api.disableRoutes(await api.getNode(node.id), '::/0')).toEqual([subnet]);
			const expiry = new Date(Date.now() + 86400000).toISOString();
			expect(Date.parse((await api.expireNode(node, expiry)).expiry!)).toBe(Date.parse(expiry));
			expect((await api.expireNode(node, null)).expiry).toBeNull();
			expect((await api.setNodeTags(node, ['server'])).tags).toContain('tag:server');
			expect(await api.backfillNodeIPs(true)).toEqual([]);
			expect(await api.deleteNode(node)).toBe(true);
			expect(await api.getNodes()).toEqual([]);
		},
	);
});
