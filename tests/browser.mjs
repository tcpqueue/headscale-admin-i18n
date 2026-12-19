import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
import assert from 'node:assert/strict';

const origin = 'https://admin.test';
const key = 'hskey-api-aBc_123-4567-' + 'x'.repeat(64);
const data = {
	apikey: { apiKeys: [{ id: '1', prefix: 'hskey-api-aBc_123-4567-***', expiration: null }] },
	user: { users: [] },
	node: { nodes: [] },
	preauthkey: { preAuthKeys: [] },
	health: { databaseConnectivity: true },
};

async function test(browser, scenario) {
	const context = await browser.newContext();
	const page = await context.newPage();
	page.setDefaultTimeout(5000);
	const errors = [];
	let offline = scenario === 'offline';
	let revoked = scenario === 'unauthorized';
	page.on('pageerror', (error) => errors.push(error.message));
	await context.route('**/*', async (route) => {
		const request = route.request();
		const url = new URL(request.url());
		if (url.origin !== origin) return route.abort();
		const path = url.pathname;
		if (path === '/init') return route.fulfill({ body: '<html></html>', contentType: 'text/html' });
		if (path.startsWith('/api/v1/')) {
			if (offline) return route.fulfill({ status: 503, body: 'offline' });
			if (revoked || request.headers().authorization !== 'Bearer ' + key) {
				return route.fulfill({ status: 401, json: { message: 'Unauthorized' } });
			}
			const json = data[path.slice(8)];
			return json ? route.fulfill({ json }) : route.abort();
		}
		if (!path.startsWith('/admin/')) return route.abort();
		const file = 'build/' + path.slice(7) + (path.endsWith('/') ? 'index.html' : '');
		return route.fulfill({ path: existsSync(file) ? file : 'build/index.html' });
	});

	await page.goto(origin + '/init');
	await page.evaluate(
		({ key, scenario }) => {
			function set(name, value, store = localStorage) {
				store.setItem(name, scenario === 'raw' ? value : JSON.stringify(value));
			}
			if (scenario !== 'first-language') set('locale', 'zh');
			if (['save', 'session-save', 'first-language'].includes(scenario)) return;
			if (['offline', 'revoked'].includes(scenario)) set('apiTTL', 1000);
			if (scenario !== 'missing-url') set('apiUrl', location.origin);
			set('apiRememberMe', !['session-only', 'legacy-local'].includes(scenario));
			set(
				'apiKey',
				key,
				['session-only', 'legacy-session'].includes(scenario) ? sessionStorage : localStorage,
			);
			if (scenario === 'stale-info') set('apiKeyInfo', null);
			if (scenario === 'unauthorized') set('apiKeyInfo', { authorized: true, expires: '' });
		},
		{ key, scenario },
	);
	await page.goto(origin + '/admin/');
	const nav = page.locator('nav a[href*="/nodes"]').first();
	const input = page.locator('#api-key');
	if (scenario === 'first-language')
		await page.getByText('简体中文', { exact: true }).first().click();
	if (['save', 'session-save', 'first-language'].includes(scenario)) {
		await input.fill('  ' + key + '  ');
		await page.locator('#remember-me').setChecked(scenario !== 'session-save');
		await page.locator('button[type=submit]').last().click();
		await page.waitForURL(origin + '/admin/');
		await nav.waitFor();
		await page.reload();
	}
	if (revoked || offline) {
		await input.waitFor();
		assert.equal(await nav.count(), 0);
		offline = false;
	}
	if (!revoked) {
		await nav.waitFor();
		assert.equal(await page.locator('nav a').count(), 7);
		const stored = await page.evaluate(
			(k) => [localStorage, sessionStorage].map((s) => JSON.parse(s.getItem('apiKey')) === k),
			key,
		);
		assert.deepEqual(
			stored,
			['session-save', 'session-only', 'legacy-local'].includes(scenario)
				? [false, true]
				: [true, false],
		);
	}
	if (scenario === 'revoked') {
		revoked = true;
		await input.waitFor();
		assert.equal(await nav.count(), 0);
	}
	if (scenario === 'save') {
		await page.close();
		const reopened = await context.newPage();
		await reopened.goto(origin + '/admin/nodes/');
		await reopened.locator('nav a[href*="/nodes"]').first().waitFor();
		assert.equal(reopened.url(), origin + '/admin/nodes/');
	}
	assert.deepEqual(errors, []);
	await context.close();
	console.log('PASS', scenario);
}

const browser = await chromium.launch();
try {
	for (const scenario of [
		'normal',
		'missing-url',
		'session-only',
		'legacy-session',
		'legacy-local',
		'stale-info',
		'offline',
		'unauthorized',
		'revoked',
		'save',
		'session-save',
		'raw',
		'first-language',
	]) {
		await test(browser, scenario);
	}
} finally {
	await browser.close();
}
