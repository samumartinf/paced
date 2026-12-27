// QA user lifecycle for the Playwright smoke test.
//
//   node tests/e2e/qa-user.mjs create    # sign up + mark onboardingComplete
//   node tests/e2e/qa-user.mjs cleanup   # delete the user's data + the user
//
// Talks to the PocketBase instance at POCKETBASE_URL (default the local PB the
// e2e config expects: http://127.0.0.1:8090). Never point this at production.
//
// Paced's users schema requires `username` on signup (omitting it fails 400
// validation_required) and every /app/* route redirects a fresh user to
// /app/onboarding until `onboardingComplete` is true — hence the PATCH.

const BASE = (process.env.POCKETBASE_URL ?? 'http://127.0.0.1:8090').replace(/\/$/, '');
const EMAIL = process.env.E2E_EMAIL ?? 'qa-smoke@paced.test';
const PASSWORD = process.env.E2E_PASSWORD ?? 'smoke-qa-pass-1234';
const USERNAME = process.env.E2E_USERNAME ?? 'qa-smoke';
const cmd = process.argv[2] ?? 'create';

async function login() {
	const res = await fetch(`${BASE}/api/collections/users/auth-with-password`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ identity: EMAIL, password: PASSWORD })
	});
	const body = await res.json().catch(() => ({}));
	if (!res.ok || !body.token) {
		throw new Error(`login failed (${res.status}): ${JSON.stringify(body).slice(0, 200)}`);
	}
	return body;
}

if (cmd === 'create') {
	const signup = await fetch(`${BASE}/api/collections/users/records`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({
			email: EMAIL,
			password: PASSWORD,
			passwordConfirm: PASSWORD,
			username: USERNAME
		})
	});
	const signupBody = await signup.json().catch(() => ({}));
	// Signup is idempotent: an existing user is fine (the test reuses it).
	if (!signup.ok && !JSON.stringify(signupBody).includes('email')) {
		throw new Error(
			`signup failed (${signup.status}): ${JSON.stringify(signupBody).slice(0, 200)}`
		);
	}

	const auth = await login();
	const patch = await fetch(`${BASE}/api/collections/users/records/${auth.record.id}`, {
		method: 'PATCH',
		headers: { 'Content-Type': 'application/json', Authorization: auth.token },
		body: JSON.stringify({ onboardingComplete: true })
	});
	if (!patch.ok) {
		throw new Error(`onboarding PATCH failed (${patch.status}): ${await patch.text()}`);
	}
	process.stdout.write(
		`QA user ready: ${EMAIL} (${auth.record.id}), signup ${signup.status}, onboarding ${patch.status}\n`
	);
} else if (cmd === 'cleanup') {
	const auth = await login();
	const headers = { Authorization: auth.token };
	// Order matters: completions -> habits -> tasks -> projects (FKs).
	for (const collection of ['habit_completions', 'habits', 'tasks', 'projects']) {
		const list = await (
			await fetch(`${BASE}/api/collections/${collection}/records?perPage=200`, { headers })
		).json();
		let deleted = 0;
		for (const record of list.items ?? []) {
			const res = await fetch(`${BASE}/api/collections/${collection}/records/${record.id}`, {
				method: 'DELETE',
				headers
			});
			if (res.status === 204) deleted++;
		}
		process.stdout.write(`${collection}: deleted ${deleted}\n`);
	}
	const del = await fetch(`${BASE}/api/collections/users/records/${auth.record.id}`, {
		method: 'DELETE',
		headers
	});
	process.stdout.write(`user: delete ${del.status}\n`);
} else {
	process.stdout.write('usage: node tests/e2e/qa-user.mjs create|cleanup\n');
	process.exit(2);
}
