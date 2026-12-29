<script lang="ts">
	import AuthGuard from '$lib/components/auth/AuthGuard.svelte';

	// Bump only when the policy text changes.
	const PRIVACY_LAST_UPDATED = new Date(2026, 11, 30);
</script>

<svelte:head>
	<title>Privacy Policy - Paced</title>
	<meta
		name="description"
		content="Privacy Policy for Paced habit tracking and task management app"
	/>
</svelte:head>

<AuthGuard requireAuth={false}>
	<div class="h-full overflow-y-auto overflow-x-hidden">
		<div class="min-h-screen bg-gray-50 dark:bg-gray-900">
			<div class="container mx-auto max-w-4xl px-4 py-12">
				<div
					class="rounded-xl border border-gray-200 bg-white p-8 shadow-sm dark:border-gray-700 dark:bg-gray-800 lg:p-12"
				>
					<!-- Header -->
					<div class="mb-12 text-center">
						<h1 class="mb-4 text-4xl font-bold text-gray-900 dark:text-white">Privacy Policy</h1>
						<p class="mb-2 text-lg text-gray-600 dark:text-gray-400">
							Your privacy is very important to us.
						</p>
						<p class="text-sm text-gray-500 dark:text-gray-500">
							Last updated: {PRIVACY_LAST_UPDATED.toLocaleDateString('en-US', {
								year: 'numeric',
								month: 'long',
								day: 'numeric'
							})}
						</p>
					</div>

					<div class="prose prose-lg prose-gray dark:prose-invert max-w-none">
						<!-- Introduction -->
						<div class="mb-10">
							<p class="text-lg leading-relaxed text-gray-700 dark:text-gray-300">
								This Privacy Policy covers how Paced collects, uses, and protects your information
								when you use our habit tracking and task management application. We're committed to
								keeping your data secure and private.
							</p>
						</div>

						<!-- What we collect -->
						<section class="mb-10">
							<h2
								class="mb-6 border-b border-gray-200 pb-2 text-2xl font-semibold text-gray-900 dark:border-gray-700 dark:text-white"
							>
								What Information We Collect
							</h2>

							<div class="grid gap-6 md:grid-cols-2">
								<div class="rounded-lg bg-gray-50 p-6 dark:bg-gray-900">
									<h3 class="mb-3 text-lg font-medium text-gray-900 dark:text-white">
										Account Information
									</h3>
									<ul class="space-y-2 text-gray-700 dark:text-gray-300">
										<li>• Email address</li>
										<li>• Display name</li>
										<li>• Profile information you provide</li>
									</ul>
								</div>

								<div class="rounded-lg bg-gray-50 p-6 dark:bg-gray-900">
									<h3 class="mb-3 text-lg font-medium text-gray-900 dark:text-white">
										App Usage Data
									</h3>
									<ul class="space-y-2 text-gray-700 dark:text-gray-300">
										<li>• Habits and completion records</li>
										<li>• Tasks and projects you create</li>
										<li>• App preferences and settings</li>
									</ul>
								</div>
							</div>
						</section>

						<!-- Website analytics -->
						<section class="mb-10">
							<h2
								class="mb-6 border-b border-gray-200 pb-2 text-2xl font-semibold text-gray-900 dark:border-gray-700 dark:text-white"
							>
								Website Analytics
							</h2>
							<div class="rounded-lg bg-gray-50 p-6 dark:bg-gray-900">
								<p class="mb-4 text-gray-700 dark:text-gray-300">
									This website (paced.app) uses Umami, a cookieless and privacy-friendly analytics
									tool that we self-host, to count anonymous page views and button clicks (for
									example clicks on the App Store, Google Play and try-it buttons).
								</p>
								<p class="text-gray-700 dark:text-gray-300">
									It does not use cookies, does not store your IP address, does not build a profile
									of you, and does not track you across other websites. The Paced app itself
									contains no analytics or tracking. Because no personal data is collected, this
									website does not show a cookie banner.
								</p>
							</div>
						</section>

						<!-- How we use data -->
						<section class="mb-10">
							<h2
								class="mb-6 border-b border-gray-200 pb-2 text-2xl font-semibold text-gray-900 dark:border-gray-700 dark:text-white"
							>
								How We Use Your Information
							</h2>
							<div class="rounded-lg bg-blue-50 p-6 dark:bg-blue-950/30">
								<p class="mb-4 text-gray-700 dark:text-gray-300">We use your information to:</p>
								<div class="grid gap-4 md:grid-cols-2">
									<ul class="space-y-2 text-gray-700 dark:text-gray-300">
										<li>• Provide and maintain the app</li>
										<li>• Secure your account and data</li>
									</ul>
									<ul class="space-y-2 text-gray-700 dark:text-gray-300">
										<li>• Track your habits and manage tasks</li>
										<li>• Improve the app experience</li>
									</ul>
								</div>
							</div>
						</section>

						<!-- Data sharing -->
						<section class="mb-10">
							<h2
								class="mb-6 border-b border-gray-200 pb-2 text-2xl font-semibold text-gray-900 dark:border-gray-700 dark:text-white"
							>
								Data Sharing
							</h2>
							<div class="rounded-lg bg-green-50 p-6 dark:bg-green-950/30">
								<p class="mb-3 text-lg font-medium text-gray-900 dark:text-white">
									We don't share your personal information with third parties.
								</p>
								<p class="text-gray-700 dark:text-gray-300">
									We may only share your information with your explicit consent, to comply with
									legal obligations, or to protect our rights and safety.
								</p>
							</div>
						</section>

						<!-- Sharing projects -->
						<section class="mb-10">
							<h2
								class="mb-6 border-b border-gray-200 pb-2 text-2xl font-semibold text-gray-900 dark:border-gray-700 dark:text-white"
							>
								Sharing Projects with Other People
							</h2>
							<div class="rounded-lg bg-gray-50 p-6 dark:bg-gray-900">
								<p class="mb-3 text-gray-700 dark:text-gray-300">
									When you share a project, we store the email address you enter with that project
									and show it to people who can already see the project. We store the display name
									you set in Settings and show it to people you share projects with.
								</p>
								<p class="mb-3 text-gray-700 dark:text-gray-300">
									To display a friendlier name than the email address, Paced checks whether an
									account exists for the exact email address you typed. Only an exact match is
									answered — the check cannot search for or list accounts. Each check requires you
									to be signed in and is limited to 20 checks per hour per account and 60 per hour
									per network address.
								</p>
								<p class="text-gray-700 dark:text-gray-300">
									Each check is logged for abuse prevention (the email address checked, your
									account, time and network address) and deleted after 30 days. Your device also
									caches the result of a check locally for 7 days so the same check is not repeated.
								</p>
							</div>
						</section>

						<!-- Your rights -->
						<section class="mb-10">
							<h2
								class="mb-6 border-b border-gray-200 pb-2 text-2xl font-semibold text-gray-900 dark:border-gray-700 dark:text-white"
							>
								Your Rights
							</h2>
							<div class="grid gap-4 md:grid-cols-2">
								<div class="space-y-3">
									<div class="flex items-center space-x-3">
										<div class="h-2 w-2 rounded-full bg-blue-500"></div>
										<span class="text-gray-700 dark:text-gray-300">Access your personal data</span>
									</div>
									<div class="flex items-center space-x-3">
										<div class="h-2 w-2 rounded-full bg-blue-500"></div>
										<span class="text-gray-700 dark:text-gray-300"
											>Correct inaccurate information</span
										>
									</div>
									<div class="flex items-center space-x-3">
										<div class="h-2 w-2 rounded-full bg-blue-500"></div>
										<span class="text-gray-700 dark:text-gray-300"
											>Delete your account and data</span
										>
									</div>
								</div>
								<div class="space-y-3">
									<div class="flex items-center space-x-3">
										<div class="h-2 w-2 rounded-full bg-blue-500"></div>
										<span class="text-gray-700 dark:text-gray-300">Export your data</span>
									</div>
									<div class="flex items-center space-x-3">
										<div class="h-2 w-2 rounded-full bg-blue-500"></div>
										<span class="text-gray-700 dark:text-gray-300">Control email preferences</span>
									</div>
								</div>
							</div>
						</section>

						<!-- Security & Storage -->
						<section class="mb-10">
							<h2
								class="mb-6 border-b border-gray-200 pb-2 text-2xl font-semibold text-gray-900 dark:border-gray-700 dark:text-white"
							>
								Security & Data Retention
							</h2>
							<div class="grid gap-6 md:grid-cols-2">
								<div>
									<h3 class="mb-3 text-lg font-medium text-gray-900 dark:text-white">Security</h3>
									<p class="text-gray-700 dark:text-gray-300">
										Your data is protected with industry-standard encryption and security measures.
									</p>
								</div>
								<div>
									<h3 class="mb-3 text-lg font-medium text-gray-900 dark:text-white">
										Data Retention
									</h3>
									<p class="text-gray-700 dark:text-gray-300">
										We keep your data only as long as necessary. When you delete your account, we
										remove your data within 30 days.
									</p>
								</div>
							</div>
						</section>

						<!-- Additional sections -->
						<section class="mb-10">
							<h2
								class="mb-6 border-b border-gray-200 pb-2 text-2xl font-semibold text-gray-900 dark:border-gray-700 dark:text-white"
							>
								Additional Information
							</h2>
							<div class="space-y-6">
								<div>
									<h3 class="mb-2 text-lg font-medium text-gray-900 dark:text-white">
										Cookies & Local Storage
									</h3>
									<p class="text-gray-700 dark:text-gray-300">
										We use cookies and local storage to maintain your session and remember your
										preferences. You can control these settings in your browser.
									</p>
								</div>

								<div>
									<h3 class="mb-2 text-lg font-medium text-gray-900 dark:text-white">
										Policy Updates
									</h3>
									<p class="text-gray-700 dark:text-gray-300">
										We may update this policy occasionally. Material changes will be posted here
										with an updated date.
									</p>
								</div>

								<div>
									<h3 class="mb-2 text-lg font-medium text-gray-900 dark:text-white">Contact Us</h3>
									<p class="text-gray-700 dark:text-gray-300">
										Questions about this Privacy Policy? Contact us through the app's support
										channels.
									</p>
								</div>
							</div>
						</section>
					</div>

					<!-- Footer -->
					<div class="mt-12 border-t border-gray-200 pt-8 text-center dark:border-gray-700">
						<a
							href="/"
							class="inline-flex items-center rounded-lg border border-gray-300 px-6 py-3 font-medium text-gray-700 transition-colors duration-200 hover:bg-gray-50 dark:border-gray-600 dark:text-gray-300 dark:hover:bg-gray-700"
						>
							← Back to Home
						</a>
					</div>
				</div>
			</div>
		</div>
	</div>
</AuthGuard>
