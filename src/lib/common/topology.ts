import ipaddr from 'ipaddr.js';
import JSON5 from 'json5';
import type { Node, User } from './types';

export type RouteState = 'primary' | 'approved' | 'pending' | 'withdrawn';
export type Branch = { prefix: string; exit: boolean; state: RouteState };
export type Device = { node: Node; label: string; branches: Branch[] };

export function devices(nodes: Node[]): Device[] {
	return nodes
		.map((node) => {
			const advertised = new Set(node.availableRoutes);
			const approved = new Set(node.approvedRoutes);
			const serving = new Set(node.subnetRoutes);
			const branches = Array.from(new Set([...advertised, ...approved]), (prefix): Branch => {
				const exit = prefix === '0.0.0.0/0' || prefix === '::/0';
				let state: RouteState = 'approved';
				if (!advertised.has(prefix)) state = 'withdrawn';
				else if (!approved.has(prefix)) state = 'pending';
				else if (!exit && serving.has(prefix)) state = 'primary';
				return { prefix, exit, state };
			});
			return { node, branches, label: node.givenName || node.name || '#' + node.id };
		})
		.sort(
			(a, b) =>
				Number(!!b.branches.length) - Number(!!a.branches.length) ||
				a.label.localeCompare(b.label, undefined, { numeric: true }),
		);
}

export function matchesQuery(device: Device, query: string) {
	const { node, label, branches } = device;
	return [
		label,
		node.name,
		node.user?.name,
		...(node.ipAddresses ?? []),
		...(node.tags ?? []),
		...branches.map((route) => route.prefix),
	].some((value) => value?.toLowerCase().includes(query.trim().toLowerCase()));
}

type Rule = { source: string[]; destination: string; service: string; id: string };
type Mapping = Record<string, unknown>;
const object = (value: unknown): value is Mapping =>
	!!value && typeof value === 'object' && !Array.isArray(value);
const strings = (value: unknown): value is string[] =>
	Array.isArray(value) &&
	value.length > 0 &&
	value.every((item) => typeof item === 'string' && item.length);
export type Policy = {
	groups: Mapping;
	hosts: Mapping;
	rules: Rule[];
	implicit: boolean;
	incomplete: boolean;
};

// Normalize only the subset we can explain. A failed read must never produce the default policy.
export function parsePolicy(text: string): Policy {
	const raw: unknown = JSON5.parse(text);
	if (
		!object(raw) ||
		Object.keys(raw).some(
			(key) => ['acls', 'grants'].includes(key.toLowerCase()) && key !== key.toLowerCase(),
		)
	)
		throw new Error('Invalid policy');
	const { groups = {}, hosts = {}, acls = [], grants = [] } = raw;
	if (!object(groups) || !object(hosts) || !Array.isArray(acls) || !Array.isArray(grants))
		throw new Error('Invalid policy fields');
	const implicit = !Object.hasOwn(raw, 'acls') && !Object.hasOwn(raw, 'grants');
	// Treat an unfamiliar document shape as unavailable instead of inferring allow-all.
	if (
		implicit &&
		Object.keys(raw).some(
			(field) =>
				![
					'groups',
					'hosts',
					'tagOwners',
					'nodeAttrs',
					'autoApprovers',
					'ssh',
					'tests',
					'sshTests',
					'randomizeClientPort',
				].includes(field) && !field.startsWith('#'),
		)
	)
		throw new Error('Unrecognized policy');
	const rules: Rule[] = [];
	let incomplete = false;
	if (implicit) rules.push({ source: ['*'], destination: '*', service: '*', id: 'default' });
	function collect(items: unknown[], acl: boolean) {
		items.forEach((item, i) => {
			if (
				!object(item) ||
				!strings(item.src) ||
				!strings(item.dst) ||
				item.via ||
				item.srcPosture ||
				(acl
					? item.action !== 'accept' || (item.proto !== undefined && typeof item.proto !== 'string')
					: !strings(item.ip))
			) {
				incomplete = true;
				return;
			}
			if (item.app) incomplete = true;
			const id = (acl ? 'ACL' : 'Grant') + ' #' + (i + 1);
			for (const field of item.dst) {
				// Split on the last colon so IPv6 and tag: selectors stay intact.
				const pos = field.lastIndexOf(':');
				if (acl && (pos < 1 || !/^(\*|\d+(-\d+)?(,\d+(-\d+)?)*)$/.test(field.slice(pos + 1)))) {
					incomplete = true;
					continue;
				}
				const destination = acl ? field.slice(0, pos) : field;
				const service = acl
					? (item.proto ? String(item.proto).toUpperCase() + ' ' : '') + field.slice(pos + 1)
					: (item.ip as string[]).join(', ');
				rules.push({ source: item.src, destination, service, id });
			}
		});
	}
	collect(acls, true);
	collect(grants, false);
	return { groups, hosts, rules, implicit, incomplete };
}

function range(value: string) {
	try {
		const [address, length] = value.includes('/')
			? ipaddr.parseCIDR(value)
			: [ipaddr.parse(value), undefined];
		return { address, bits: length ?? address.toByteArray().length * 8 };
	} catch {
		return null;
	}
}

function overlap(a: ReturnType<typeof range>, b: ReturnType<typeof range>) {
	if (!a || !b || a.address.kind() !== b.address.kind()) return false;
	return a.address.match(b.address, Math.min(a.bits, b.bits));
}

export type Match = {
	id: string;
	source: string;
	destination: string;
	service: string;
	scope?: string;
};
export type Target = {
	key: string;
	device?: Device;
	prefix?: string;
	routers: Device[];
	matches: Match[];
};

// A read-only explanation of one source's outgoing IP rules, never an authorization decision.
export function preview(policy: Policy, source: Device, network: Device[], users: User[]) {
	let incomplete = policy.incomplete;
	const ranges = new Map<string, ReturnType<typeof range>>();
	function parse(value: string) {
		if (!ranges.has(value)) ranges.set(value, range(value));
		return ranges.get(value) ?? null;
	}
	function address(selector: string) {
		const host = Object.hasOwn(policy.hosts, selector) ? policy.hosts[selector] : selector;
		return typeof host === 'string' ? host : '';
	}
	const owners = new Map<string, string | undefined>();
	function owner(selector: string) {
		if (!owners.has(selector)) {
			const name = selector.replace(/@$/, '');
			const provider = users.find((user) => user.providerId && user.providerId === name);
			const candidates = users.filter((user) => user.email === name || user.name === name);
			if (!provider && candidates.length !== 1) incomplete = true;
			owners.set(
				selector,
				provider?.id ?? (candidates.length === 1 ? candidates[0].id : undefined),
			);
		}
		return owners.get(selector);
	}
	function matches(selector: string, node: Node, destination: boolean): boolean {
		const personal = !node.tags.length;
		if (selector === '*' || (!destination && selector === 'autogroup:danger-all')) return true;
		if (selector === 'autogroup:tagged') return !personal;
		if (selector === 'autogroup:member') return personal;
		if (selector === 'autogroup:self' && destination)
			return (
				personal &&
				!source.node.tags.length &&
				!!node.user?.id &&
				node.user.id === source.node.user?.id
			);
		if (selector === 'autogroup:internet' && destination) return false;
		if (selector.startsWith('tag:')) return node.tags.includes(selector);
		if (selector.startsWith('group:')) {
			const members = policy.groups[selector];
			if (strings(members) && members.every((m) => m.includes('@'))) {
				return personal && !!node.user && members.some((member) => owner(member) === node.user?.id);
			}
		} else if (selector.includes('@')) {
			return personal && !!node.user && owner(selector) === node.user.id;
		} else {
			const prefix = parse(address(selector));
			if (prefix) return node.ipAddresses.some((ip) => overlap(parse(ip), prefix));
		}
		incomplete = true;
		return false;
	}

	const targets = new Map<string, Target>();
	for (const device of network) {
		if (device.node.id !== source.node.id) {
			const key = 'node:' + device.node.id;
			targets.set(key, { key, device, routers: [], matches: [] });
		}
		for (const branch of device.branches) {
			if (branch.state !== 'primary' && branch.state !== 'approved') continue;
			const key = branch.exit ? 'internet' : branch.prefix;
			if (!targets.has(key)) targets.set(key, { key, prefix: key, routers: [], matches: [] });
			const list = targets.get(key)!.routers;
			if (!list.includes(device)) list.push(device);
		}
	}
	for (const rule of policy.rules) {
		const src = rule.source.find((item) => matches(item, source.node, false));
		if (!src) continue;
		const { id, destination, service } = rule;
		const value = address(destination);
		const dest = parse(value);
		for (const target of targets.values()) {
			const match: Match = { id, source: src, destination, service };
			if (target.device) {
				if (!matches(destination, target.device.node, true)) continue;
				// Preserve IP-specific constraints even on a dual-stack node.
				if (dest) match.scope = value;
			} else if (destination !== '*') {
				if (target.prefix === 'internet') {
					if (destination !== 'autogroup:internet') {
						if (
							!dest ||
							dest.bits !== 0 ||
							!target.routers.some((router) =>
								router.branches.some(
									(branch) => branch.exit && branch.prefix === value && branch.state === 'approved',
								),
							)
						)
							continue;
						match.scope = value;
					}
				} else {
					const route = parse(target.key);
					if (!dest || !route || !overlap(dest, route)) continue;
					if (dest.bits > route.bits) match.scope = value;
				}
			}
			target.matches.push(match);
		}
	}
	return { incomplete, targets: [...targets.values()].filter((item) => item.matches.length) };
}
