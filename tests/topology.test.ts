import { describe, expect, it } from 'vitest';
import { devices, matchesQuery, parsePolicy, preview } from '$lib/common/topology';
import type { Node, User } from '$lib/common/types';

const alice = { id: '1', name: 'alice', email: 'alice@example.test', providerId: 'oidc-1' } as User;
const bob = { id: '2', name: 'bob' } as User;
const users = [alice, bob];
function fixture(id: string, fields: Partial<Node> = {}): Node {
	return {
		id,
		name: 'machine-' + id,
		givenName: 'client-' + id,
		user: alice,
		ipAddresses: ['100.64.0.' + id, 'fd7a:115c:a1e0::' + id],
		tags: [],
		availableRoutes: [],
		approvedRoutes: [],
		subnetRoutes: [],
		online: true,
		...fields,
	} as Node;
}
const lan = '10.0.0.0/16';
const lab = '10.42.0.0/16';
const extra = '10.80.0.0/16';
const exits = ['0.0.0.0/0', '::/0'];
const router = fixture('3', {
	user: null,
	tags: ['tag:edge'],
	availableRoutes: [lan, lab, ...exits],
	approvedRoutes: [lan, extra, ...exits],
	subnetRoutes: [lan, ...exits],
});
const network = devices([
	fixture('1'),
	fixture('2', { online: false }),
	router,
	fixture('4', { user: bob }),
]);
const from = (id: string) => network.find((d) => d.node.id === id)!;
function trace(policy: object, id = '1') {
	return preview(parsePolicy(JSON.stringify(policy)), from(id), network, users);
}

describe('topology', () => {
	it('distinguishes primary, withdrawn and pending branches without treating exits as primary', () => {
		expect(from('3').branches.map((b) => b.state)).toEqual([
			'primary',
			'pending',
			'approved',
			'approved',
			'withdrawn',
		]);
		expect(from('3').branches.filter((b) => b.exit)).toHaveLength(2);
		expect(matchesQuery(from('3'), 'EDGE')).toBe(true);
		expect(matchesQuery(from('3'), '10.42.0')).toBe(true);
		expect(matchesQuery(from('2'), 'alice')).toBe(true);
	});
	it('keeps empty rule lists separate from the implicit default and a failed read', () => {
		expect(
			trace({})
				.targets.map((t) => t.key)
				.sort(),
		).toEqual([lan, 'internet', 'node:2', 'node:3', 'node:4']);
		expect(trace({ acls: [] }).targets).toEqual([]);
		expect(trace({ grants: [] }).targets).toEqual([]);
		for (const bad of ['', 'null', '[]', '{acls:null}', '{ACLs:[]}', '{policy:null}', 'invalid'])
			expect(() => parsePolicy(bad)).toThrow();
	});
	it('resolves group and tag selectors in one direction and preserves ACL service labels', () => {
		const policy = parsePolicy(`{
			// an example with trailing commas
			"groups":{"group:ops":["alice@example.test"]},
			"acls":[{"action":"accept","src":["group:ops"],"dst":["tag:edge:80,443"],"proto":"tcp"},],
		}`);
		const { targets } = preview(policy, from('1'), network, users);
		expect(targets.map((t) => t.key)).toEqual(['node:3']);
		expect(targets[0].matches[0]).toMatchObject({ id: 'ACL #1', service: 'TCP 80,443' });
		expect(preview(policy, from('3'), network, users).targets).toEqual([]);
	});
	it('shows the exact host or narrower CIDR, never extending access to the whole LAN', () => {
		const { targets } = trace({
			hosts: { db: '10.0.42.9' },
			grants: [{ src: ['alice@'], dst: ['db', '10.0.43.0/24', lab, extra], ip: ['tcp:5432'] }],
		});
		expect(targets).toHaveLength(1);
		expect(targets[0].prefix).toBe(lan);
		expect(targets[0].matches.map((m) => m.scope)).toEqual(['10.0.42.9', '10.0.43.0/24']);
	});
	it('parses IPv6 destinations, including the port separator, without matching IPv4', () => {
		const { targets } = trace({
			acls: [
				{ action: 'accept', src: ['100.64.0.1/32'], dst: ['fd7a:115c:a1e0::4:53'], proto: 'udp' },
			],
		});
		expect(targets.map((t) => t.key)).toEqual(['node:4']);
		expect(targets[0].matches[0]).toMatchObject({ scope: 'fd7a:115c:a1e0::4', service: 'UDP 53' });
	});
	it('limits self to other untagged devices of the same user, including offline ones', () => {
		const policy = { grants: [{ src: ['autogroup:member'], dst: ['autogroup:self'], ip: ['*'] }] };
		expect(trace(policy).targets.map((t) => t.key)).toEqual(['node:2']);
		expect(trace(policy, '3').targets).toEqual([]);
	});
	it('merges identical HA subnets and dual-stack exits while retaining each advertising router', () => {
		const alt = fixture('7', { availableRoutes: [lan], approvedRoutes: [lan] });
		const net = devices([fixture('1'), router, alt]);
		const { targets } = preview(
			parsePolicy('{grants:[{src:["*"],dst:["10.0.0.0/8","autogroup:internet"],ip:["*"]}]}'),
			from('1'),
			net,
			users,
		);
		expect(targets.map((t) => [t.prefix, t.routers.length])).toEqual([
			[lan, 2],
			['internet', 1],
		]);
	});
	it('labels an IPv4-only exit rule without including the other address family', () => {
		const { targets } = trace({ grants: [{ src: ['*'], dst: ['0.0.0.0/0'], ip: ['*'] }] });
		expect(targets.find((target) => target.key === 'internet')?.matches[0].scope).toBe('0.0.0.0/0');
	});
	it('omits constrained, unsupported and application-only grants and reports limited coverage', () => {
		const grant = { src: ['*'], dst: ['*'], ip: ['*'] };
		const result = trace({
			grants: [
				{ ...grant, via: ['tag:edge'] },
				{ ...grant, srcPosture: ['posture:laptop'] },
				{ ...grant, dst: ['autogroup:unknown'] },
				{ src: ['*'], dst: ['*'], app: {} },
			],
		});
		expect(result).toMatchObject({ targets: [], incomplete: true });
	});
	it('prefers provider IDs and refuses ambiguous users or tagged devices as personal identities', () => {
		const policy = parsePolicy('{grants:[{src:["alice@"],dst:["bob@"],ip:["*"]}]}');
		const collision = { ...bob, email: 'alice' };
		expect(preview(policy, from('1'), network, [alice, collision]).targets).toHaveLength(0);
		expect(
			preview(policy, from('1'), network, [{ ...alice, providerId: 'alice' }, collision]).targets,
		).toHaveLength(1);
		const tagged = devices([fixture('5', { tags: ['tag:test'] })])[0];
		expect(preview(policy, tagged, network, users).targets).toHaveLength(0);
	});
});
