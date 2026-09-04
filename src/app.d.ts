// for information about these interfaces
declare global {
	namespace App {
		interface Locals {
			user: import('$lib/server/auth').SessionValidationResult['user'];
			session: import('$lib/server/auth').SessionValidationResult['session'];
			auth: typeof import('$lib/server/auth');
		}
	}

	// Injected by Vite define at build time
	const __APP_VERSION__: string;
}

export {};
