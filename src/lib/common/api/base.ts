import { API_URL_APIKEY } from './url';
import type { ApiApiKeys } from '../types';
import { App } from '$lib/States.svelte';
import { ApiAuthErrorUnauthorized } from '../errors';
import { debug } from '../debug';

// errors received from headscale
export type ApiError = {
	code: number;
	message: string;
	details: unknown[];
};

export type ApiResponse<T> = T | ApiError;

function isApiError<T>(response: ApiResponse<T>): response is ApiError {
	return (response as ApiError).code !== undefined;
}

async function toApiResponse<T>(response: Response): Promise<T> {
	if (response.status === 401) throw new ApiAuthErrorUnauthorized();
	const text = await response.text();
	if (!response.ok && text.trim() === 'Unauthorized') throw new ApiAuthErrorUnauthorized();
	let data: ApiResponse<T>;
	try {
		data = JSON.parse(text);
	} catch {
		throw new Error('Unexpected API response (HTTP ' + response.status + ')');
	}
	if (data && isApiError(data)) throw new Error(data.message);
	if (!response.ok || data == null) throw new Error('HTTP ' + response.status);
	return data as T;
}

function mergeHeaders(initHeaders?: HeadersInit, includeJsonBody: boolean = false): Headers {
	const result = new Headers({ Accept: 'application/json' });
	if (App.apiKey.value) result.set('Authorization', 'Bearer ' + App.apiKey.value);

	if (initHeaders !== undefined) {
		const provided = new Headers(initHeaders);
		provided.forEach((value, key) => {
			result.set(key, value);
		});
	}

	if (includeJsonBody && !result.has('Content-Type')) {
		result.set('Content-Type', 'application/json');
	}

	return result;
}

export function toUrl(path: string, base = App.apiUrl.value): string {
	if (!base && typeof window !== 'undefined') {
		base = window.location.origin;
	}
	if (!base.endsWith('/')) {
		base += '/';
	}
	if (path.startsWith('/')) {
		path = path.substring(1);
	}
	const url = new URL(path, base);
	if (!['https:', 'http:'].includes(url.protocol) || url.origin !== new URL(base).origin) {
		throw new Error('Invalid API URL');
	}
	return url.href;
}

async function apiFetch<T>(path: string, init?: RequestInit, verbose: boolean = false): Promise<T> {
	try {
		const revision = App.revision;
		const response = await fetch(toUrl(path), {
			cache: 'no-store',
			signal: AbortSignal.timeout(15000),
			...init,
			headers: mergeHeaders(init?.headers, init?.body !== undefined),
		});
		if (verbose) {
			debug(response);
		}
		if (revision !== App.revision) throw new Error('API settings changed');
		const result = await toApiResponse<T>(response);
		if (revision !== App.revision) throw new Error('API settings changed');
		return result;
	} catch (err) {
		if (err instanceof Error) {
			debug('Fetch Error:', err.message);
		}
		throw err;
	}
}

export async function apiGet<T>(
	path: string,
	init?: RequestInit,
	verbose: boolean = false,
): Promise<T> {
	return await apiFetch<T>(path, init, verbose);
}

export async function apiDelete<T>(path: string, init?: RequestInit): Promise<T> {
	return await apiFetch<T>(path, { method: 'DELETE', ...init });
}

export async function apiPost<T>(
	path: string,
	data?: unknown,
	init?: RequestInit,
	verbose: boolean = false,
): Promise<T> {
	const requestInit: RequestInit = { method: 'POST', ...init };
	if (data !== undefined) {
		requestInit.body = JSON.stringify(data);
	}
	return await apiFetch<T>(path, requestInit, verbose);
}

export async function apiPut<T>(
	path: string,
	data?: unknown,
	init?: RequestInit,
	verbose: boolean = false,
): Promise<T> {
	const requestInit: RequestInit = { method: 'PUT', ...init };
	if (data !== undefined) {
		requestInit.body = JSON.stringify(data);
	}
	return await apiFetch<T>(path, requestInit, verbose);
}

export async function verifyCredentials(apiUrl: string, apiKey: string) {
	const response = await fetch(toUrl(API_URL_APIKEY, apiUrl), {
		headers: { Authorization: 'Bearer ' + apiKey, Accept: 'application/json' },
		cache: 'no-store',
		signal: AbortSignal.timeout(10000),
	});
	const { apiKeys } = await toApiResponse<ApiApiKeys>(response);
	if (!Array.isArray(apiKeys)) throw new Error('Invalid API key list');
	return apiKeys;
}
