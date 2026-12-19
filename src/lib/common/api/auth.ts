import { apiPost } from './base';
import { API_URL_AUTH } from './url';
import type { ApiNode, Node } from '../types';

export function parseAuthId(input: string): string {
	const value = input.trim();
	const id = /^https?:\/\//i.test(value)
		? new URL(value).pathname.split('/').filter(Boolean).at(-1)
		: value;
	if (!id || !/^hskey-authreq-[\w-]{24}$/.test(id)) throw new Error('Invalid Headscale auth ID');
	return id;
}

export async function createNode(input: string, user: string): Promise<Node> {
	const { node } = await apiPost<ApiNode>(`${API_URL_AUTH}/register`, {
		authId: parseAuthId(input),
		user,
	});
	return node;
}

export async function resolveAuth(input: string, action: 'approve' | 'reject') {
	await apiPost(`${API_URL_AUTH}/${action}`, { authId: parseAuthId(input) });
}
