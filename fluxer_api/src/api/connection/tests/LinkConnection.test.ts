// SPDX-License-Identifier: AGPL-3.0-or-later

import {createAuthHarness, createTestAccount, type TestAccount} from '@app/api/auth/tests/AuthTestUtils';
import type {ApiTestHarness} from '@app/api/test/ApiTestHarness';
import {createBuilder} from '@app/api/test/TestRequestBuilder';
import {
	ConnectionTypes,
	LINK_CONNECTION_PROVIDERS,
	resolveLinkConnectionValues,
} from '@fluxer/constants/src/ConnectionConstants';
import type {
	ConnectionResponse,
	ConnectionVerificationResponse,
} from '@fluxer/schema/src/domains/connection/ConnectionSchemas';
import {afterAll, beforeAll, beforeEach, describe, expect, it} from 'vitest';

const CONNECTIONS = '/users/@me/connections';

describe('Profile link connections', () => {
	let harness: ApiTestHarness;
	let account: TestAccount;

	beforeAll(async () => {
		harness = await createAuthHarness();
	});

	beforeEach(async () => {
		await harness.reset();
		account = await createTestAccount(harness);
	});

	afterAll(async () => {
		await harness?.shutdown();
	});

	it.each(LINK_CONNECTION_PROVIDERS)('connects, lists and removes a $name profile', async (provider) => {
		const link = resolveLinkConnectionValues(provider, `https://${provider.hostnames[0]}/user/crispy?si=abc`)!;
		const started = await createBuilder<ConnectionVerificationResponse>(harness, account.token)
			.post(CONNECTIONS)
			.body({type: ConnectionTypes.LINK, identifier: provider.id, link_name: link.name, link_url: link.url})
			.expect(201)
			.execute();
		const created = await createBuilder<ConnectionResponse>(harness, account.token)
			.post(`${CONNECTIONS}/verify`)
			.body({initiation_token: started.initiation_token})
			.expect(201)
			.execute();
		expect(created).toMatchObject({
			type: ConnectionTypes.LINK,
			provider_id: provider.id,
			name: 'crispy',
			url: link.url,
			verified: true,
		});

		const list = () => createBuilder<Array<ConnectionResponse>>(harness, account.token).get(CONNECTIONS).execute();
		expect((await list()).map((connection) => connection.id)).toEqual([created.id]);
		await createBuilder(harness, account.token)
			.delete(`${CONNECTIONS}/${ConnectionTypes.LINK}/${created.id}`)
			.expect(204)
			.execute();
		expect(await list()).toEqual([]);
	});

	it.each([
		['an unknown service', 400, {type: 'link', identifier: 'myspace', link_url: 'https://myspace.com/a'}],
		['a link to another site', 403, {type: 'link', identifier: 'spotify', link_url: 'https://example.com/user/a'}],
		['a domain posing as a service', 400, {type: 'link', identifier: 'example.com', link_url: 'https://example.com/a'}],
		['a service posing as a domain', 400, {type: 'domain', identifier: 'spotify'}],
	])('rejects %s', async (_, status, body) => {
		await createBuilder(harness, account.token).post(CONNECTIONS).body(body).expect(status).execute();
	});
});
