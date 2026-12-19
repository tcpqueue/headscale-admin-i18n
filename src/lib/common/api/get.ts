import {
	API_URL_HEALTH,
	API_URL_APIKEY,
	API_URL_NODE,
	API_URL_POLICY,
	API_URL_PREAUTHKEY,
	API_URL_USER,
} from './url';
import { apiGet } from './base';
import type {
	ApiApiKeys,
	ApiKey,
	ApiNodes,
	ApiPolicy,
	ApiPreAuthKeys,
	ApiUsers,
	Node,
	PreAuthKey,
	User,
} from '$lib/common/types';
import { debug } from '../debug';
import { mapApiPreAuthKey } from './mappers';

export async function getPreAuthKeys(
	user_ids?: string[],
	init?: RequestInit,
): Promise<PreAuthKey[]> {
	const { preAuthKeys } = await apiGet<ApiPreAuthKeys>(API_URL_PREAUTHKEY, init);
	const allowed = user_ids && new Set(user_ids);
	return (preAuthKeys ?? [])
		.filter((key) => !allowed || (key.user && allowed.has(key.user.id)))
		.map(mapApiPreAuthKey);
}

type GetUserOptions =
	| { id: string; name?: never; email?: never }
	| { id?: never; name: string; email?: never }
	| { id?: never; name?: never; email: string };

export async function getUsers(init?: RequestInit, options?: GetUserOptions): Promise<User[]> {
	let url = API_URL_USER;
	if (options) url += '?' + new URLSearchParams(Object.entries(options)).toString();
	const { users } = await apiGet<ApiUsers>(url, init);
	return users ?? [];
}

export async function getNodes(user?: string): Promise<Node[]> {
	const { nodes } = await apiGet<ApiNodes>(
		user ? API_URL_NODE + '?' + new URLSearchParams({ user }) : API_URL_NODE,
	);
	return nodes ?? [];
}

export async function getNode(nodeId: string | number, init?: RequestInit): Promise<Node> {
	const { node } = await apiGet<{ node: Node }>(`${API_URL_NODE}/${nodeId}`, init);
	debug('Fetched Node ID:', nodeId);
	return node;
}

export async function getPolicy(): Promise<string> {
	const { policy } = await apiGet<ApiPolicy>(API_URL_POLICY);
	return policy;
}

export async function getApiKeys(init?: RequestInit): Promise<ApiKey[]> {
	const { apiKeys } = await apiGet<ApiApiKeys>(API_URL_APIKEY, init);
	return apiKeys;
}

export async function getHealth(): Promise<{ databaseConnectivity: boolean }> {
	const { databaseConnectivity } = await apiGet<{ databaseConnectivity: boolean }>(API_URL_HEALTH);
	debug('Health check - DB connectivity:', databaseConnectivity);
	return { databaseConnectivity };
}
