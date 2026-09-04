<script lang="ts">
	import AuthGuard from '$lib/components/auth/AuthGuard.svelte';
</script>

<svelte:head>
	<title>Privacy Policy - Paced</title>
	<meta name="description" content="Privacy Policy for Paced habit tracking and task management app" />
</svelte:head>

<AuthGuard requireAuth={false}>
	{#snippet children()}
		<div class="h-full overflow-y-auto overflow-x-hidden">
			<div class="min-h-screen bg-gray-50 dark:bg-gray-900">
				<div class="container mx-auto max-w-4xl px-4 py-12">
				<div class="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-8 lg:p-12">
					<!-- Header -->
					<div class="text-center mb-12">
						<h1 class="text-4xl font-bold text-gray-900 dark:text-white mb-4">Privacy Policy</h1>
						<p class="text-lg text-gray-600 dark:text-gray-400 mb-2">Your privacy is very important to us.</p>
						<p class="text-sm text-gray-500 dark:text-gray-500">Last updated: {new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</p>
					</div>

					<div class="prose prose-lg prose-gray dark:prose-invert max-w-none">
						<!-- Introduction -->
						<div class="mb-10">
							<p class="text-lg leading-relaxed text-gray-700 dark:text-gray-300">
								This Privacy Policy covers how Paced collects, uses, and protects your information when you use our habit tracking and task management application. We're committed to keeping your data secure and private.
							</p>
						</div>

						<!-- What we collect -->
						<section class="mb-10">
							<h2 class="text-2xl font-semibold text-gray-900 dark:text-white mb-6 pb-2 border-b border-gray-200 dark:border-gray-700">What Information We Collect</h2>
							
							<div class="grid md:grid-cols-2 gap-6">
								<div class="bg-gray-50 dark:bg-gray-900 rounded-lg p-6">
									<h3 class="text-lg font-medium text-gray-900 dark:text-white mb-3">Account Information</h3>
									<ul class="space-y-2 text-gray-700 dark:text-gray-300">
										<li>• Email address</li>
										<li>• Display name</li>
										<li>• Profile information you provide</li>
									</ul>
								</div>
								
								<div class="bg-gray-50 dark:bg-gray-900 rounded-lg p-6">
									<h3 class="text-lg font-medium text-gray-900 dark:text-white mb-3">App Usage Data</h3>
									<ul class="space-y-2 text-gray-700 dark:text-gray-300">
										<li>• Habits and completion records</li>
										<li>• Tasks and projects you create</li>
										<li>• App preferences and settings</li>
									</ul>
								</div>
							</div>
						</section>

						<!-- How we use data -->
						<section class="mb-10">
							<h2 class="text-2xl font-semibold text-gray-900 dark:text-white mb-6 pb-2 border-b border-gray-200 dark:border-gray-700">How We Use Your Information</h2>
							<div class="bg-blue-50 dark:bg-blue-950/30 rounded-lg p-6">
								<p class="text-gray-700 dark:text-gray-300 mb-4">We use your information to:</p>
								<div class="grid md:grid-cols-2 gap-4">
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
							<h2 class="text-2xl font-semibold text-gray-900 dark:text-white mb-6 pb-2 border-b border-gray-200 dark:border-gray-700">Data Sharing</h2>
							<div class="bg-green-50 dark:bg-green-950/30 rounded-lg p-6">
								<p class="text-lg font-medium text-gray-900 dark:text-white mb-3">We don't share your personal information with third parties.</p>
								<p class="text-gray-700 dark:text-gray-300">
									We may only share your information with your explicit consent, to comply with legal obligations, or to protect our rights and safety.
								</p>
							</div>
						</section>

						<!-- Your rights -->
						<section class="mb-10">
							<h2 class="text-2xl font-semibold text-gray-900 dark:text-white mb-6 pb-2 border-b border-gray-200 dark:border-gray-700">Your Rights</h2>
							<div class="grid md:grid-cols-2 gap-4">
								<div class="space-y-3">
									<div class="flex items-center space-x-3">
										<div class="w-2 h-2 bg-blue-500 rounded-full"></div>
										<span class="text-gray-700 dark:text-gray-300">Access your personal data</span>
									</div>
									<div class="flex items-center space-x-3">
										<div class="w-2 h-2 bg-blue-500 rounded-full"></div>
										<span class="text-gray-700 dark:text-gray-300">Correct inaccurate information</span>
									</div>
									<div class="flex items-center space-x-3">
										<div class="w-2 h-2 bg-blue-500 rounded-full"></div>
										<span class="text-gray-700 dark:text-gray-300">Delete your account and data</span>
									</div>
								</div>
								<div class="space-y-3">
									<div class="flex items-center space-x-3">
										<div class="w-2 h-2 bg-blue-500 rounded-full"></div>
										<span class="text-gray-700 dark:text-gray-300">Export your data</span>
									</div>
									<div class="flex items-center space-x-3">
										<div class="w-2 h-2 bg-blue-500 rounded-full"></div>
										<span class="text-gray-700 dark:text-gray-300">Control email preferences</span>
									</div>
								</div>
							</div>
						</section>

						<!-- Security & Storage -->
						<section class="mb-10">
							<h2 class="text-2xl font-semibold text-gray-900 dark:text-white mb-6 pb-2 border-b border-gray-200 dark:border-gray-700">Security & Data Retention</h2>
							<div class="grid md:grid-cols-2 gap-6">
								<div>
									<h3 class="text-lg font-medium text-gray-900 dark:text-white mb-3">Security</h3>
									<p class="text-gray-700 dark:text-gray-300">Your data is protected with industry-standard encryption and security measures.</p>
								</div>
								<div>
									<h3 class="text-lg font-medium text-gray-900 dark:text-white mb-3">Data Retention</h3>
									<p class="text-gray-700 dark:text-gray-300">We keep your data only as long as necessary. When you delete your account, we remove your data within 30 days.</p>
								</div>
							</div>
						</section>

						<!-- Additional sections -->
						<section class="mb-10">
							<h2 class="text-2xl font-semibold text-gray-900 dark:text-white mb-6 pb-2 border-b border-gray-200 dark:border-gray-700">Additional Information</h2>
							<div class="space-y-6">
								<div>
									<h3 class="text-lg font-medium text-gray-900 dark:text-white mb-2">Cookies & Local Storage</h3>
									<p class="text-gray-700 dark:text-gray-300">We use cookies and local storage to maintain your session and remember your preferences. You can control these settings in your browser.</p>
								</div>
								
								<div>
									<h3 class="text-lg font-medium text-gray-900 dark:text-white mb-2">Policy Updates</h3>
									<p class="text-gray-700 dark:text-gray-300">We may update this policy occasionally. Material changes will be posted here with an updated date.</p>
								</div>
								
								<div>
									<h3 class="text-lg font-medium text-gray-900 dark:text-white mb-2">Contact Us</h3>
									<p class="text-gray-700 dark:text-gray-300">Questions about this Privacy Policy? Contact us through the app's support channels.</p>
								</div>
							</div>
						</section>
					</div>

					<!-- Footer -->
					<div class="mt-12 pt-8 border-t border-gray-200 dark:border-gray-700 text-center">
						<a 
							href="/" 
							class="inline-flex items-center px-6 py-3 border border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 font-medium rounded-lg transition-colors duration-200"
						>
							← Back to Home
						</a>
					</div>
				</div>
				</div>
			</div>
		</div>
	{/snippet}
</AuthGuard>