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
	const user = {
		id: '1',
		name: 'ops',
		createdAt: '2026-05-01T12:00:00Z',
		provider: '',
		email: 'ops@example.test',
	};
	const expired = {
		user,
		id: '7',
		key: 'hskey-auth-' + 'a'.repeat(16) + '-***',
		reusable: true,
		ephemeral: false,
		used: false,
		expiration: '2022-01-01T11:00:00Z',
		createdAt: '2021-05-05T16:00:00Z',
		aclTags: [],
	};
	const active = {
		...expired,
		id: '8',
		key: 'hskey-auth-' + 'b'.repeat(16) + '-***',
		used: true,
		expiration: null,
	};
	const tagged = {
		...active,
		user: null,
		id: '9',
		key: 'hskey-auth-' + 'c'.repeat(16) + '-' + 'x'.repeat(64),
		aclTags: ['tag:edge', 'tag:' + 'a'.repeat(40)],
	};
	const users = [
		user,
		{ ...user, id: '2', name: 'alice', email: '' },
		{ ...user, id: '3', name: 'bob', email: '' },
	];
	const nodes = [
		{
			id: '1',
			name: 'desktop',
			user,
			tags: [],
			online: true,
			ipAddresses: ['100.64.0.1'],
			availableRoutes: [],
			approvedRoutes: [],
			subnetRoutes: [],
		},
		{
			id: '2',
			name: 'edge',
			user: null,
			tags: ['tag:edge'],
			online: false,
			ipAddresses: ['100.64.0.2'],
			availableRoutes: ['10.0.0.0/16', '10.80.0.0/16'],
			approvedRoutes: ['10.0.0.0/16'],
			subnetRoutes: [],
		},
	];
	if (scenario === 'users') {
		nodes.push({ ...nodes[0], id: '3', name: 'sleep', user: users[1], online: false });
		nodes.forEach((node, i) => {
			node.givenName = node.name;
			node.lastSeen = ['2026-04-03T00:00:00Z', null, '2026-04-01T00:00:00Z'][i];
		});
	}
	let policy = {
		acls: [{ action: 'accept', src: ['ops@'], dst: ['tag:edge:22'], proto: 'tcp' }],
		grants: [{ src: ['ops@'], dst: ['10.0.0.5'], ip: ['tcp:443'] }],
	};
	const writes = [];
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
			if (['topology', 'users', 'preauth', 'console'].includes(scenario)) {
				if (request.method() !== 'GET') writes.push(path);
				if (scenario === 'preauth' && path === '/api/v1/preauthkey')
					return route.fulfill({ json: { preAuthKeys: [expired, active, tagged] } });
				if (path === '/api/v1/user')
					return route.fulfill({ json: { users: scenario === 'users' ? users : [user] } });
				if (path === '/api/v1/node') return route.fulfill({ json: { nodes } });
				if (path === '/api/v1/policy')
					return policy
						? route.fulfill({ json: { policy: JSON.stringify(policy) } })
						: route.fulfill({ status: 500, json: { message: 'offline' } });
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
		assert.equal(await page.locator('nav a').count(), 8);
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
	if (scenario === 'topology') {
		await page.locator('nav a[href*="/topology"]').first().click();
		await page.locator('.controller').waitFor();
		assert.equal(await page.locator('.branch').count(), 2);
		await page.getByText('待批准', { exact: true }).waitFor();
		await page.getByRole('button', { name: '放大' }).click();
		await page.getByText('110%', { exact: true }).click();
		const search = page.getByRole('searchbox');
		await search.fill('tag:edge');
		assert.equal(await page.locator('.device').count(), 1);
		await search.fill('');
		await page.locator('button.device').filter({ hasText: 'desktop' }).click();
		await page.getByText('查看此节点的访问路径', { exact: false }).click();
		await page.getByText('TCP 22', { exact: true }).waitFor();
		assert.equal(await page.locator('.target').count(), 2);
		await page.getByText('规则范围 10.0.0.5', { exact: true }).first().waitFor();
		await page.locator('summary').filter({ hasText: 'edge' }).first().click();
		await page.getByText('ops@ → tag:edge · TCP 22', { exact: true }).waitFor();
		await page.setViewportSize({ width: 390, height: 844 });
		assert.ok(await page.evaluate(() => document.querySelector('main').scrollWidth <= innerWidth));
		await page.locator('.controls select').selectOption('2');
		await page.getByText('在当前可展示的目标中', { exact: false }).waitFor();
		await page.locator('.controls select').selectOption('1');
		policy = null;
		await page.getByText('重新读取策略').click();
		await page.getByRole('alert').waitFor();
		assert.equal(await page.locator('.target').count(), 0);
		policy = { grants: [] };
		await page.getByText('重新读取策略').click();
		await page.getByText('在当前可展示的目标中', { exact: false }).waitFor();
		await page.reload();
		await page.locator('.controller').waitFor();
		assert.equal(await page.locator('.device').count(), 2);
		assert.deepEqual(writes, []);
	}
	if (scenario === 'users') {
		await page.setViewportSize({ width: 1990, height: 604 });
		await page.locator('nav a[href*="/users"]').first().click();
		const rows = page.locator('details.user-row');
		const names = rows.locator('.identity strong');
		await rows.first().waitFor();
		assert.deepEqual(await names.allTextContents(), ['ops', 'alice', 'bob']);
		assert.ok(await rows.first().evaluate((row) => row.clientWidth > 0.7 * innerWidth));
		await page.locator('.sorting button').last().click();
		assert.deepEqual(await names.allTextContents(), ['alice', 'bob', 'ops']);
		await page.locator('.sorting button').last().click();
		assert.deepEqual(await names.allTextContents(), ['ops', 'bob', 'alice']);
		for (const [label, name] of [
			['节点全离线', 'alice'],
			['无节点', 'bob'],
			['有在线节点', 'ops'],
		]) {
			await page.getByRole('button', { name: label, exact: true }).click();
			assert.deepEqual(await names.allTextContents(), [name]);
		}
		await page.getByRole('button', { name: '全部用户' }).click();
		await page.getByRole('searchbox').fill('EXAMPLE.TEST');
		assert.deepEqual(await names.allTextContents(), ['ops']);
		await rows.first().locator('summary').click();
		await rows.locator('.info').waitFor();
		await page.getByRole('searchbox').fill('[');
		await page.getByText('搜索表达式无效', { exact: false }).waitFor();
		await page.getByRole('button', { name: '清除筛选' }).click();
		await page.setViewportSize({ width: 390, height: 844 });
		assert.ok(await page.evaluate(() => document.querySelector('main').scrollWidth <= innerWidth));
		await page.getByRole('button', { name: '卡片视图' }).click();
		await page.locator('.tiles').waitFor();
		await page.getByRole('button', { name: '列表视图' }).click();
		await page.locator('details.keys summary').click();
		await page.locator('details.keys .key-content').waitFor();
		await page.getByRole('button', { name: '创建用户', exact: true }).click();
		await page.locator('#user-create-username').waitFor();
		await page.setViewportSize({ width: 1350, height: 850 });
		await nav.click();
		const summaries = page.locator('.accordion-summary');
		await summaries.first().waitFor();
		await page.getByRole('button', { name: '最后活跃', exact: true }).click();
		assert.deepEqual(await summaries.locator('.font-bold').allTextContents(), [
			'sleep',
			'desktop',
			'edge',
		]);
		await page.getByRole('button', { name: '最后活跃', exact: true }).click();
		assert.deepEqual(await summaries.locator('.font-bold').allTextContents(), [
			'desktop',
			'sleep',
			'edge',
		]);
		assert.deepEqual(writes, []);
	}
	if (scenario === 'preauth') {
		await page.locator('nav a[href*="/users"]').first().click();
		const first = page.locator('details.user-row').first();
		await first.locator('summary').click();
		const rows = first.locator('.preauth-row');
		await rows.first().waitFor();
		assert.deepEqual(await rows.locator('code').allTextContents(), [active.key]);
		await first.locator('.key-header input[type=checkbox]').uncheck();
		assert.deepEqual(await rows.locator('code').allTextContents(), [expired.key, active.key]);
		assert.equal(await rows.locator('.key-value button').count(), 0);
		const tags = page.locator('details.keys');
		await tags.locator('summary').click();
		await tags.locator('code').waitFor();
		await page.evaluate(() =>
			Object.defineProperty(navigator, 'clipboard', {
				value: {
					writeText: async (text) => {
						window.copied = text;
					},
				},
			}),
		);
		await tags.locator('.key-value button').click();
		assert.equal(await page.evaluate(() => window.copied), tagged.key);
		for (const width of [1370, 780, 390, 320]) {
			await page.setViewportSize({ width, height: 880 });
			const fits = await page.locator('.preauth-row').evaluateAll((items) =>
				items.map((row) => {
					const code = row.querySelector('code');
					const action = row.querySelector('.key-action');
					return (
						row.clientWidth >= row.parentElement.clientWidth - 2 &&
						row.scrollWidth <= row.clientWidth + 1 &&
						code.offsetHeight < 36 &&
						code.offsetWidth > 110 &&
						action.offsetHeight < 48
					);
				}),
			);
			assert.deepEqual(fits, [true, true, true], 'pre-auth key layout at ' + width + 'px');
		}
		for (const row of [rows.first(), rows.last()]) {
			await row.locator('.key-action').click();
			await row.getByRole('button', { name: '取消' }).click();
		}
		assert.deepEqual(writes, []);
	}
	if (scenario === 'console') {
		const visit = async (path) => {
			await page.goto(origin + '/admin/' + path + '/');
			await nav.waitFor();
		};
		const checkLayout = async () => {
			const result = await page.evaluate(() => [
				getComputedStyle(document.body).backgroundImage,
				document.querySelector('#page').scrollWidth <=
					document.querySelector('#page').clientWidth + 1,
			]);
			assert.deepEqual(result, ['none', true]);
		};
		await page.locator('.availability-chart').waitFor();
		await checkLayout();
		await visit('nodes');
		const search = page.getByRole('searchbox');
		await search.fill('100.64.0.2');
		const list = page.locator('.inventory-item');
		assert.equal(await list.count(), 1);
		await search.fill('');
		await page.locator('.tags-row button').first().click();
		assert.equal(await list.count(), 1);
		await page.locator('.tags-row button').first().click();
		assert.equal(await list.count(), 2);
		await page.getByText('批量操作', { exact: true }).click();
		await page.locator('.node-row input[type=checkbox]').first().check();
		await page.getByText('批量操作', { exact: true }).click();
		await page.setViewportSize({ width: 390, height: 844 });
		await visit('routes');
		await search.fill('10.80.0.0/16');
		await page.locator('.route-entry').first().waitFor();
		assert.equal(await page.locator('.route-entry').count(), 2);
		await checkLayout();
		await visit('deploy');
		const command = page.locator('.command code');
		const qr = page.locator('.options input[type=checkbox]').nth(1);
		await qr.check();
		assert.match(await command.innerText(), /--qr/);
		await checkLayout();
		await visit('acls');
		await page.locator('.policy-nav button').last().click();
		await page.locator('pre').first().waitFor();
		await checkLayout();
		await visit('settings');
		await page.locator('.api-keys .accordion-control').click();
		await page.locator('.key-table td').first().waitFor();
		assert.equal(await page.locator('.key-table td').nth(1).innerText(), '—');
		assert.equal(
			await page
				.locator('.key-table')
				.evaluate((table) => table.getBoundingClientRect().right <= innerWidth),
			true,
		);
		await page.locator('#theme-selector').selectOption('modern');
		await checkLayout();
		assert.deepEqual(writes, []);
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
		'topology',
		'users',
		'preauth',
		'console',
	]) {
		await test(browser, scenario);
	}
} finally {
	await browser.close();
}
