// SPDX-License-Identifier: AGPL-3.0-or-later

// Opens a finished app with an empty profile and fails unless it reaches the login screen with this build's interface
// and the Builds page. Usage: check-app.mjs <executable> <version> [extra app argument...]
import {spawn} from 'node:child_process';

const PORT = 9345;
const TIMEOUT_MS = 180_000;
const [executable, version, ...appArguments] = process.argv.slice(2);
if (!executable || !version) throw new Error('Usage: check-app.mjs <executable> <version> [extra app argument...]');

const PROBE = `(async () => ({
	version: await fetch('/version.json', {cache: 'no-store'}).then((r) => r.json()).then((b) => b.version, () => null),
	text: document.body.innerText.replace(/\\s+/g, ' ').trim().slice(0, 300),
	hasContinue: [...document.querySelectorAll('button')].some((b) => /continue/i.test(b.innerText)),
	builds: await window.electron?.modBuilds?.getState().then((s) => s.builtInVersion ?? null, (e) => String(e)),
}))()`;

async function probe() {
	const targets = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
	const page = targets.find((target) => target.type === 'page' && target.url.startsWith('fluxer-app://app'));
	if (!page) return null;
	const socket = new WebSocket(page.webSocketDebuggerUrl);
	try {
		return await new Promise((resolve, reject) => {
			setTimeout(() => reject(new Error('The window did not answer')), 5000);
			socket.addEventListener('error', () => reject(new Error('The window hung up')));
			socket.addEventListener('message', ({data}) => resolve(JSON.parse(data).result?.result?.value ?? null));
			socket.addEventListener('open', () => {
				const params = {expression: PROBE, awaitPromise: true, returnByValue: true};
				socket.send(JSON.stringify({id: 1, method: 'Runtime.evaluate', params}));
			});
		});
	} finally {
		socket.close();
	}
}

const child = spawn(executable, ['--fluxer-portable', `--remote-debugging-port=${PORT}`, ...appArguments], {
	stdio: ['ignore', 'pipe', 'pipe'],
});
let output = '';
for (const stream of [child.stdout, child.stderr]) {
	stream.on('data', (chunk) => {
		output = (output + chunk).slice(-3000);
	});
}
child.on('error', (error) => {
	output += String(error);
});

let last = null;
let good = 0;
const deadline = Date.now() + TIMEOUT_MS;
while (Date.now() < deadline && good < 3 && child.exitCode === null && child.signalCode === null) {
	await new Promise((resolve) => setTimeout(resolve, 2000));
	last = (await probe().catch(() => null)) ?? last;
	// A crash shows a moment after the page, so it has to stay right for a few looks in a row.
	good = last?.version === version && last.builds === version && last.hasContinue ? good + 1 : 0;
}
const ended = child.exitCode ?? child.signalCode;
child.kill('SIGKILL');

const seen = `window: ${JSON.stringify(last)}`;
if (good >= 3) {
	console.log(`::notice::The app opens to its login screen. ${seen}`);
	process.exit(0);
}
const log = `The app did not reach its login screen (exit ${ended}). ${seen}\n${output}`;
console.log(`::error::${log.replaceAll('%', '%25').replaceAll('\r', '').replaceAll('\n', '%0A')}`);
process.exit(1);
