<div align="center">

# Headscale Admin i18n

**A self-hosted Headscale dashboard in English and Simplified Chinese**

[![Tested with Headscale v0.29.9](https://img.shields.io/badge/Headscale-v0.29.9-2563eb?style=flat-square)](https://github.com/juanfont/headscale/releases/tag/v0.29.9)
[![Static SvelteKit build](https://img.shields.io/badge/SvelteKit-static-ff3e00?style=flat-square)](svelte.config.js)
[![License GPL v3](https://img.shields.io/badge/license-GPL--3.0-117864?style=flat-square)](LICENSE)

**English** · [简体中文](README.zh-CN.md) · [Screenshots](docs/images) · [Topology](#network-topology) · [Quick start](#quick-start) · [Deployment](#deployment) · [Tests](#tests) · [Report a bug](https://github.com/tcpqueue/headscale-admin-i18n/issues)

</div>

Map devices, trace ACLs, manage users, approve subnet routes and validate access policies on your own [Headscale](https://github.com/juanfont/headscale) server. Serve the dashboard under `/admin/` alongside Headscale. The browser calls the REST API directly, so hosting the UI requires only a static web server.

![Headscale control plane, three subnet routers, six advertised subnets and seven clients](https://cdn.jsdelivr.net/gh/tcpqueue/headscale-admin-i18n@v1.0.0/docs/images/topology-en.png)

<details>
<summary>Dashboard, devices, users and route approvals</summary>

![Dashboard with health, node availability and route approvals](https://cdn.jsdelivr.net/gh/tcpqueue/headscale-admin-i18n@v1.0.0/docs/images/dashboard-en.png)
![Node inventory with owner, address, tags and last activity](https://cdn.jsdelivr.net/gh/tcpqueue/headscale-admin-i18n@v1.0.0/docs/images/nodes-en.png)
![Users with online node counts and separate tag-only keys](https://cdn.jsdelivr.net/gh/tcpqueue/headscale-admin-i18n@v1.0.0/docs/images/users-en.png)

![Route approvals for three example subnet routers](https://cdn.jsdelivr.net/gh/tcpqueue/headscale-admin-i18n@v1.0.0/docs/images/routes-en.png)
![Simplified Chinese dashboard in dark mode](https://cdn.jsdelivr.net/gh/tcpqueue/headscale-admin-i18n@v1.0.0/docs/images/dashboard-zh.png)

All screenshots use synthetic network data.

</details>

## What you can do

| Area | Workflow |
| --- | --- |
| [Topology](#network-topology) | Find a device, inspect its subnet announcements and trace outbound access to a rule and port. |
| Users | Search by name, email or ID. Distinguish accounts with online devices, only offline devices or no devices. |
| Devices | Register a node from its auth ID or URL, review pending requests, update tags and set or disable expiry. |
| Routing | Review advertised and approved subnets together. Revoking an exit node removes both default routes while keeping unrelated subnets. |
| Credentials | Create user-bound or tag-only pre-auth keys. Rotate the admin API key after verifying its replacement. |
| Access control | Edit groups, hosts, tag owners, ACLs and SSH rules. Validate changes with Headscale before saving them. |
| Operations | Check database connectivity, filter online devices, export JSON or CSV, and prepare client enrollment commands. |

**Compatibility.** The v1.0.0 dashboard passed integration tests with Headscale [v0.29.8](https://github.com/juanfont/headscale/releases/tag/v0.29.8) and [v0.29.9](https://github.com/juanfont/headscale/releases/tag/v0.29.9). Both use the same [management API](https://github.com/juanfont/headscale/blob/v0.29.9/proto/headscale/v1/headscale.proto). The `API v0.29.8` label in the header shows the build target. Run `headscale version` on the server to check its installed version.

## Network topology

Open **Topology → Network**. Search by device, owner, tag, IP address or prefix. Blue dashed lines connect devices to the Headscale control plane. Subnet branches distinguish primary routes, other approved routes, pending advertisements and approvals with no advertisement. Exit routes carry a globe icon. Node status follows the dashboard refresh interval.

Select a device and choose **Show ACL paths**. Each arrow shows the services matched by the saved policy. Expand a destination to inspect the selector and the rule number. In the example, access to `10.42.0.8` on TCP 443 covers just one host inside `10.42.0.0/16`. Only approved, advertised routes appear in this view. Use **Reload policy** after an external change.

![Outbound ACL and grant matches for one example workstation](https://cdn.jsdelivr.net/gh/tcpqueue/headscale-admin-i18n@v1.0.0/docs/images/policy-en.png)

This read-only preview matches common ACLs and IP grants against the current inventory. It supports users, groups, tags, host aliases, IPv4 and IPv6 prefixes and common autogroups. It skips grants with `via` or posture constraints. SSH, app permissions, client firewalls, actual peer sessions and DERP paths are outside its scope. Missing matches cannot establish denial. Check the [Headscale policy reference](https://headscale.net/stable/ref/policy/) before making access decisions.

## Quick start

For the default `/admin/` path, download the [v1.0.0 web ZIP and checksum](https://github.com/tcpqueue/headscale-admin-i18n/releases/tag/v1.0.0). Copy the extracted `admin/` directory into the web root, configure [route fallback](#deployment) and continue with step 2 below.

### Build from source

You need Git, Node.js 22 and npm on the build machine, plus an existing Headscale installation with an HTTPS endpoint. Run the following in a POSIX shell.

```sh
git clone https://github.com/tcpqueue/headscale-admin-i18n.git
cd headscale-admin-i18n
npm ci
npm run check
ENDPOINT=/admin npm run build
```

1. Publish the **contents** of `build/` to the site's `admin/` directory. The entry file should be `admin/index.html`. Configure [route fallback](#deployment) before opening the site.
2. Run `headscale apikeys create` on the Headscale host. Store the full API key securely when it is shown. A device pre-auth key cannot authorize this dashboard.
3. Open `https://headscale.example.com/admin/`, choose a language and open **Settings**. Leave the API URL empty for same-origin hosting. If you supply a URL, enter the server origin, such as `https://headscale.example.com`. The client appends `/api/v1`.
4. Choose whether to remember the key, then select **Save Settings**. Verify that the node list opens and survives a reload.

> [!IMPORTANT]
> Use a trusted HTTPS origin. The configured API server receives the key as a bearer token. Only enter a key on a dashboard you control. Restrict access to the UI and API at your network or reverse proxy where appropriate.

## Deployment

The default path is `/admin`. Set `ENDPOINT` at build time for a different subpath and adjust the web server configuration to match. Node.js is only needed for building and testing.

| Request | Destination |
| --- | --- |
| `/admin/`, `/admin/_app/*` | The static build, including its versioned assets |
| `/admin/nodes/42/` | The UI entry point when no static file exists |
| `/api/v1/*` | Headscale, with the browser's Authorization header preserved |
| Other paths | The existing Headscale configuration |

### Nginx and BT Panel

Add [docs/nginx-admin.conf](docs/nginx-admin.conf) inside the existing HTTPS `server` block. In BT Panel, open **Website → Settings → Configuration**. If the site already has matching locations, update them in place. Keep the existing Headscale proxy.

```nginx
location = /admin {
    return 301 /admin/;
}

location ^~ /admin/ {
    index index.html;
    try_files $uri $uri/ /admin/index.html;
    expires -1;
}
```

Test the configuration with `nginx -t` before reloading it. For a separate API origin, configure CORS on the API proxy for the exact dashboard origin, the Authorization and Content-Type headers, and the required methods including OPTIONS.

### Upgrade and rollback

Build into a new directory. Retain the previous complete `admin/` directory outside the document root, then switch directories together so the HTML and JavaScript match. Check the entry point, reload a node detail URL and verify the signed-in node list. Restore the previous directory if these checks fail. A frontend rollback cannot undo API writes.

The older Compose example, Windows packaging scripts and Docker publishing workflow reference upstream images. Use the release ZIP or build from source to deploy this fork.

## Credentials and policies

- **Remembered keys** live in local storage. With remembering disabled, the key stays in session storage for the current tab. Both are readable by JavaScript on the same origin. Avoid shared devices and unrelated applications on that origin.
- **Startup** revalidates the stored key. A temporary connection error triggers a retry. HTTP 401 hides management pages and returns to Settings. Forgetting the key clears the browser copy. Revoke compromised credentials on the server.
- **Pre-auth keys** may be displayed only once. Masked prefixes cannot enroll devices. Treat exports and generated commands as sensitive.
- **Policy writes** require Headscale's database policy mode. The JSON editor retains `grants`, `nodeAttrs`, `tests`, `sshTests` and additional sections. Editing and saving reformats JSON and drops comments. Keep a copy of the original policy. In file mode, apply changes on the server.
- **IP backfill** affects the entire network. The local preview cannot predict all address changes made by Headscale.

See the upstream [API guide](https://headscale.net/stable/ref/api/) and [policy reference](https://headscale.net/stable/ref/policy/).

## Troubleshooting

| Symptom | First check |
| --- | --- |
| Only Settings is visible | Check the API origin and the status of `GET /api/v1/apikey`. A 401 indicates rejected credentials. A 200 HTML page indicates a proxy routing problem. |
| Direct links fail on reload | Verify the build path and the fallback to `/admin/index.html`. Keep the fallback scoped to the UI. |
| Old interface after an upgrade | Compare `/admin/_app/version.json` with the deployed file and refresh the page. Clearing site data also removes saved keys. |
| A policy validates but cannot be saved | Check the server's policy mode and the API error. File-based policies require server-side updates. |

## Tests

Run the browser suite after building for `/admin`. It intercepts requests in Chromium and uses dummy credentials. The optional integration suite starts a disposable Headscale process on loopback with its own SQLite database and keys.

```sh
npm test -- --run
npx playwright install chromium --only-shell
npm run test:browser

# Linux, using the official v0.29.8 or v0.29.9 binary
HEADSCALE_BIN=/absolute/path/to/headscale npm test -- --run
```

| Suite | Coverage |
| --- | --- |
| [12 unit tests](src/index.test.ts) | Credential storage, API errors, policy round trips, route and expiry behavior |
| [10 topology tests](tests/topology.test.ts) | Route states, dual-stack exits, overlapping prefixes, group membership and rule matching |
| [7 integration tests](tests/headscale.integration.test.ts) | Real API reads and writes, including auth decisions and key expiry. Skipped unless HEADSCALE_BIN is set. |
| [17 browser scenarios](tests/browser.mjs) | First login, saved sessions, legacy storage, connectivity recovery, revocation, read-only topology, filters, sorting, pre-auth key layout and copying, mobile controls and theme switching |

## Contributing and license

[Open an issue](https://github.com/tcpqueue/headscale-admin-i18n/issues/new) with the server version, browser, deployment path and reproduction steps. Remove keys, headers, private hostnames and network data. For translation changes, update both [locale files](src/lib/locales) and run `npm run i18n:check`.

This independent community fork builds on [serein-213/headscale-admin-il18n](https://github.com/serein-213/headscale-admin-il18n) and [GoodiesHQ/headscale-admin](https://github.com/GoodiesHQ/headscale-admin). It is maintained separately from the Headscale project and distributed under the [GNU GPL v3](LICENSE).
