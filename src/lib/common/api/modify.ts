import type { ApiNode, ApiPolicy, ApiUser, Node, PreAuthKey, User } from '$lib/common/types';
import { debug } from '../debug';
import { apiPost, apiPut } from './base';
import type { ACLBuilder } from '../acl.svelte';
import { API_URL_NODE, API_URL_POLICY, API_URL_PREAUTHKEY, API_URL_USER } from './url';
import { createApiKey } from './create';
import { expireApiKey } from './delete';
import { App } from '$lib/States.svelte';
import { setsEqual } from '../funcs';

export async function renameUser(u: User, nameNew: string): Promise<User> {
	const path = `${API_URL_USER}/${u.id}/rename/${encodeURIComponent(nameNew)}`;
	const { user } = await apiPost<ApiUser>(path, undefined);
	debug('Renamed User from "' + u.name + '" to "' + nameNew + '"');
	return user;
}

export async function renameNode(n: Node, nameNew: string): Promise<Node> {
	const path = `${API_URL_NODE}/${n.id}/rename/${encodeURIComponent(nameNew)}`;
	const { node } = await apiPost<ApiNode>(path, undefined);
	debug('Renamed Node from "' + n.givenName + '" to "' + nameNew + '"');
	return node;
}

export async function expirePreAuthKey(pak: PreAuthKey) {
	const path = `${API_URL_PREAUTHKEY}/expire`;
	const data = { id: pak.id };
	await apiPost(path, data);
}

export async function expireNode(n: Node, date?: string | null): Promise<Node> {
	const params = new URLSearchParams();
	if (date === null) {
		params.set('disable_expiry', 'true');
	} else if (date) {
		params.set('expiry', date);
	}
	const suffix = params.size > 0 ? `?${params.toString()}` : '';
	const path = `${API_URL_NODE}/${n.id}/expire${suffix}`;
	const { node } = await apiPost<ApiNode>(path);
	debug('Expired Node "' + n.givenName + '"' + (date ? ' at ' + date : ''));
	return node;
}

export async function setNodeTags(n: Node, tags: string[]): Promise<Node> {
	const path = `${API_URL_NODE}/${n.id}/tags`;
	tags = tags.map((tag) => (tag.startsWith('tag:') ? tag : 'tag:' + tag));
	const { node } = await apiPost<ApiNode>(path, { tags });
	debug('Set Tags for Node "' + n.givenName + '"');
	return node;
}

export async function enableRoutes(node: Node, ...routes: string[]): Promise<string[]> {
	const path = `${API_URL_NODE}/${node.id}/approve_routes`;
	const currentRoutes = new Set(node.approvedRoutes);
	const newRoutes = new Set(node.approvedRoutes.concat(routes));

	if (setsEqual(currentRoutes, newRoutes)) {
		return node.approvedRoutes; // No change needed
	}

	const { node: nodeNew } = await apiPost<ApiNode>(path, { routes: [...newRoutes] });
	debug(`Enabled Routes ${routes.join(', ')} for Node "${node.givenName}"`);
	App.updateValue(App.nodes, nodeNew);
	return nodeNew.approvedRoutes;
}

export async function disableRoutes(node: Node, ...routes: string[]): Promise<string[]> {
	const path = `${API_URL_NODE}/${node.id}/approve_routes`;
	const currentRoutes = new Set(node.approvedRoutes);
	// Headscale always approves both exit routes when either one is sent.
	const remove = new Set(routes);
	if (remove.has('0.0.0.0/0') || remove.has('::/0')) {
		remove.add('0.0.0.0/0');
		remove.add('::/0');
	}
	const newRoutes = new Set(node.approvedRoutes.filter((route) => !remove.has(route)));

	if (setsEqual(currentRoutes, newRoutes)) {
		return node.approvedRoutes; // No change needed
	}

	const { node: nodeNew } = await apiPost<ApiNode>(path, { routes: [...newRoutes] });
	debug(`Disabled Routes ${routes.join(', ')} for Node "${node.givenName}"`);
	App.updateValue(App.nodes, nodeNew);
	return nodeNew.approvedRoutes;
}

export async function checkPolicy(policy: string) {
	await apiPost(API_URL_POLICY + '/check', { policy });
}

export async function setPolicy(acl: ACLBuilder) {
	const policy = acl.JSON(4);
	await checkPolicy(policy);
	await apiPut<ApiPolicy>(API_URL_POLICY, { policy });
}

export async function refreshApiKey() {
	const oldKey = App.apiKey.value;
	const newKey = await createApiKey();
	// Verify and store the replacement before revoking the only working key.
	await App.connect({
		apiUrl: App.apiUrl.value,
		apiKey: newKey,
		remember: App.apiRememberMe.value,
	});
	await expireApiKey(oldKey);
	await App.populateAll(undefined, false);
}

export async function backfillNodeIPs(confirmed: true): Promise<string[]> {
	const params = new URLSearchParams({
		confirmed: String(confirmed),
	});
	const path = `${API_URL_NODE}/backfillips?${params.toString()}`;
	const { changes } = await apiPost<{ changes: string[] }>(path);
	debug('BackfillNodeIPs:', 'Applied', '- Changes:', changes.length);
	return changes;
}
