import { Mutex } from 'async-mutex';

import { browser } from '$app/environment';
import type { User, Node, PreAuthKey, ApiKeyInfo, ApiKey, Deployment } from '$lib/common/types';
import { getUsers, getPreAuthKeys, getNodes } from '$lib/common/api/get';
import type { ToastStore } from '@skeletonlabs/skeleton';
import { verifyCredentials } from './common/api/base';
import { isCurrentKey, restoreCredentials, storeCredentials, type Credentials } from './common/credentials';
import { ApiAuthErrorUnauthorized } from './common/errors';
import { setPolicy } from '$lib/common/api/modify';
import type { ACLBuilder } from '$lib/common/acl.svelte';
import { arraysEqual, clone, toastError, toastWarning } from './common/funcs';
import { debug } from './common/debug';
import { _ } from 'svelte-i18n';
import { get } from 'svelte/store';
import { getInitialLocale, persistLocalePreference, type SupportedLocale } from '$lib/i18n';

export type LayoutStyle = 'tile' | 'list';

function toggledLayout(style: LayoutStyle): LayoutStyle {
    return style === 'list' ? 'tile' : 'list';
}

export type Valued<T> = {
    value: T
}

export class State<T> {
    #value = $state<T>() as T;
    #effect?: (value?: T) => void

    get value(): T {
        return this.#value
    }

    set value(value: T) {
        this.#value = value
        if (this.#effect !== undefined) {
            this.#effect(value)
        }
    }

    constructor(value: T, effect?: (value?: T) => void) {
        this.#value = value
        this.#effect = effect
    }
}


// state that is wrapped in LocalStorage or SessionStorage
export class StateLocal<T> {
    #key: string;
    #value = $state<T>() as T;
    #effect?: (value?: T) => void;
    #session: boolean;

    get key() {
        return this.#key;
    }

    get value(): T {
        return this.#value;
    }

    set value(value: T) {
        this.#value = value;
        if(this.#effect !== undefined) {
            this.#effect(value);
        }
    }

    get storage(): Storage | null {
        if (!browser) return null;
        return this.#session ? sessionStorage : localStorage;
    }

    save(value: T) {
        debug(`Saving '${this.#key}' in ${this.#session ? 'sessionStorage' : 'localStorage'}...`);
        this.storage?.setItem(this.#key, this.serialize(value));
    }


    constructor(
        key: string,
        valueDefault: T,
        effect?: (value?: T) => void,
        session: boolean = false,
        saveDefaultOnInit: boolean = true,
    ) {
        this.#key = key;
        this.#effect = effect;
        this.#value = valueDefault;
        this.#session = session;

        if(browser){
            const storedValue = this.storage?.getItem(this.#key);
            const hasStoredValue = storedValue !== null;
            if (storedValue) {
                this.#value = this.deserialize(storedValue);
            }

            let initialSaveSkipped = false;
            $effect.root(()=>{
                $effect(()=>{
                    const value = this.#value;
                    if (!saveDefaultOnInit && !hasStoredValue && !initialSaveSkipped) {
                        initialSaveSkipped = true;
                        return;
                    }

                    initialSaveSkipped = true;
                    this.save(value);
                })
            })
        }
    }

    serialize(value: T): string {
        return JSON.stringify(value);
    }

    deserialize(item: string): T {
        try {
            return JSON.parse(item) as T;
        } catch (error) {
            if (typeof this.#value === 'string') {
                return item as T;
            }

            debug(`Failed to deserialize '${this.#key}', falling back to default value.`, error);
            return this.#value;
        }
    }
}

// application data states
export class HeadscaleAdmin {
    users = new State<User[]>([]);
    nodes = new State<Node[]>([]);
    // routes = new State<Route[]>([]);
    preAuthKeys = new State<PreAuthKey[]>([]);

    // debugging status
    debug = new StateLocal<boolean>('debug', false);

    // theme information
    theme = new StateLocal<string>('theme', 'skeleton', (themeName) => {
        if(themeName !== undefined) {
            document.body.setAttribute('data-theme', themeName);
        }
    })

    // language settings  
    language = new StateLocal<SupportedLocale>(
        'locale',
        getInitialLocale(),
        (language) => {
            if (language !== undefined) {
                persistLocalePreference(language);
            }
        },
        false,
        false,
    )

    // Restore a single snapshot. Reading reactive state must not move credentials
    // between storage areas, and a cached authorization result is never trusted.
    #initial = browser ? restoreCredentials(localStorage, sessionStorage, location.origin)
        : { apiUrl: '', apiKey: '', remember: true };
    apiUrl = new State(this.#initial.apiUrl);
    apiKey = new State(this.#initial.apiKey);
    apiRememberMe = new State(this.#initial.remember);
    apiTtl = new StateLocal<number>('apiTTL', 10000);
    apiKeyInfo = new State<ApiKeyInfo>({
        authorized: null, expires: '', informedUnauthorized: false, informedExpiringSoon: false,
    });
    hasApi = $derived(Boolean(this.apiKey.value && this.apiUrl.value));
    hasValidApi = $derived(this.hasApi && this.apiKeyInfo.value.authorized === true);
    revision = 0;
    #refresh?: Promise<void>;

    private resetConnection() {
        this.revision++;
        this.#refresh = undefined;
        this.users.value = [];
        this.nodes.value = [];
        this.preAuthKeys.value = [];
        this.apiKeyInfo.value = {
            authorized: null, expires: '', informedUnauthorized: false, informedExpiringSoon: false,
        };
    }

    private authorize(keys: ApiKey[]) {
        // Repair legacy mismatches once, after validation. Another tab may
        // have changed the saved connection while this request was pending.
        if (browser && this.#initial.apiKey) {
            const stored = restoreCredentials(localStorage, sessionStorage, location.origin);
            if (stored.apiKey === this.apiKey.value && stored.apiUrl === this.apiUrl.value &&
                stored.remember === this.apiRememberMe.value) {
                try {
                    storeCredentials(localStorage, sessionStorage, stored);
                } catch {
                    // A full storage quota must not invalidate an already verified key.
                    debug('Could not migrate saved API settings');
                }
            }
            this.#initial.apiKey = '';
        }
        const current = keys.find(key => isCurrentKey(key.prefix, this.apiKey.value));
        this.apiKeyInfo.value = {
            ...this.apiKeyInfo.value, authorized: true, informedUnauthorized: false,
            expires: current?.expiration ?? '',
        };
    }

    async connect(credentials: Credentials) {
        const keys = await verifyCredentials(credentials.apiUrl, credentials.apiKey);
        storeCredentials(localStorage, sessionStorage, credentials);
        this.#initial.apiKey = '';
        this.resetConnection();
        this.apiUrl.value = credentials.apiUrl;
        this.apiKey.value = credentials.apiKey;
        this.apiRememberMe.value = credentials.remember;
        this.authorize(keys);
    }

    forgetKey() {
        storeCredentials(localStorage, sessionStorage, {
            apiKey: '', apiUrl: this.apiUrl.value, remember: this.apiRememberMe.value,
        });
        this.resetConnection();
        this.#initial.apiKey = '';
        this.apiKey.value = '';
    }

    // layouts
    layoutUser = new StateLocal<LayoutStyle>('layoutUser', 'list');
    layoutNode = new StateLocal<LayoutStyle>('layoutNode', 'list');
    layoutRoute = new StateLocal<LayoutStyle>('layoutRoute', 'list');

    toggleLayoutUser() {
        this.layoutUser.value = toggledLayout(this.layoutUser.value)
    }

    toggleLayoutNode() {
        this.layoutNode.value = toggledLayout(this.layoutNode.value)
    }

    // deployments
    deploymentDefaults = new StateLocal<Deployment>('deploymentDefaults', {
        // general
        shieldsUp: false,
        generateQR: false,
        reset: false,
        operator: false,
        operatorValue: '$USER',
        forceReauth: false,
        sshServer: false,
        usePreAuthKey: false,
        preAuthKeyUser: '',
        preAuthKey: '',
        unattended: false,
        // advertise
        advertiseExitNode: false,
        advertiseExitNodeLocalAccess: false,
        advertiseRoutes: false,
        advertiseRoutesValues: [],
        advertiseTags: false,
        advertiseTagsValues: [],
        // accept
        acceptDns: false,
        acceptRoutes: false,
        acceptExitNode: false,
        acceptExitNodeValue: '',
    })

    async populateUsers(users?: User[]): Promise<boolean> {
        if (users === undefined) {
            users = await getUsers()
        }
        if(!arraysEqual(this.users.value, users)){
            this.users.value = users
            return true
        }
        return false
    }

    async populateNodes(nodes?: Node[]): Promise<boolean> {
        if (nodes === undefined) {
            nodes = await getNodes()
        }
        if(!arraysEqual(this.nodes.value, nodes)){
            this.nodes.value = nodes
            return true
        }
        return false
    }

    /*
    async populateRoutes(routes?: Route[]): Promise<boolean> {
        if (routes === undefined) {
            routes = await getRoutes()
        }
        if(!arraysEqual(this.routes.value, routes)){
            this.routes.value = routes
            return true
        }
        return false
    }
    */

    async populatePreAuthKeys(preAuthKeys?: PreAuthKey[]): Promise<boolean> {
        if (preAuthKeys === undefined) {
            preAuthKeys = await getPreAuthKeys()
        }

        // A refresh returns masked keys. Preserve only the matching secret, not stale usage or expiry.
        const previous = new Map(this.preAuthKeys.value.map(key => [key.id, key.key]));
        for (const key of preAuthKeys) {
            const secret = previous.get(key.id);
            if (secret && key.key.endsWith('***') && secret.startsWith(key.key.slice(0, -3))) {
                key.key = secret;
            }
        }

        if(!arraysEqual(this.preAuthKeys.value, preAuthKeys)){
            this.preAuthKeys.value = [...preAuthKeys]
            return true
        }
        return false
    }

    async populateAll(handler?: (err: unknown) => void, verify = true): Promise<void> {
        if (!this.hasApi || this.apiKeyInfo.value.authorized === false) return;
        if (this.#refresh) return this.#refresh;
        const revision = this.revision;
        const run = async () => {
            if (verify || !this.hasValidApi) {
                const keys = await verifyCredentials(this.apiUrl.value, this.apiKey.value);
                if (revision !== this.revision) return;
                this.authorize(keys);
            }
            const results = await Promise.allSettled([
                this.populateUsers(), this.populateNodes(), this.populatePreAuthKeys(),
            ]);
            if (revision !== this.revision) return;
            for (const result of results) {
                if (result.status === 'rejected') {
                    if (result.reason instanceof ApiAuthErrorUnauthorized) throw result.reason;
                    handler?.(result.reason);
                }
            }
        };
        this.#refresh = run().catch(err => {
            if (revision !== this.revision) return;
            if (err instanceof ApiAuthErrorUnauthorized) {
                this.resetConnection();
                this.apiKeyInfo.value.authorized = false;
            }
            handler?.(err);
        }).finally(() => {
            if (revision === this.revision) this.#refresh = undefined;
        });
        return this.#refresh;
    }

    async setPolicy(acl: ACLBuilder) {
        await setPolicy(acl);
    }

    toggleLayout(layout?: Valued<LayoutStyle>) {
        if (layout) {
            layout.value = (layout.value === 'tile' ? 'list' : 'tile');
        }
    }

    saveDeploymentDefaults(deployment: Deployment) {
        const d = clone(deployment)
        d.preAuthKeyUser = ''
        d.preAuthKey = ''
        this.deploymentDefaults.value = d
    }

    updateValue(valued: Valued<Identified[]>, item: Identified) {
        valued.value = valued.value.map((itemOld) => (itemOld.id === item.id ? item : itemOld));
    }
}

export const App = new HeadscaleAdmin()


interface Identified {
	id: string;
}

export function updateItem(items: Identified[], item: Identified): Identified[] {
    return items.map((itemOld) => (itemOld.id === item.id ? item : itemOld))
}

const mu = new Mutex();

export function informUserUnauthorized(toastStore: ToastStore) {
	mu.runExclusive(() => {
		if (App.apiKeyInfo.value.informedUnauthorized === true) {
			return;
		}
		App.apiKeyInfo.value.informedUnauthorized = true;
		toastError(get(_)( 'settings.unauthorizedMessage' ), toastStore);
	});
}

export function informUserExpiringSoon(toastStore: ToastStore) {
	mu.runExclusive(() => {
		if (App.apiKeyInfo.value.informedExpiringSoon === true) {
			return;
		}
		App.apiKeyInfo.value.informedExpiringSoon = true;
		toastWarning(get(_)( 'settings.expiringSoonMessage' ), toastStore);
	});
}
