/// <reference path="../pb_data/types.d.ts" />
//
// 1757160008_superuser_mfa_follows_smtp.js
//
// 1757160006 turned superuser MFA off unconditionally because the dev
// instance had no SMTP (email OTP undeliverable -> dashboard lockout).
// Production DOES have SMTP (Resend) and should keep superuser MFA on.
//
// Make the rule explicit and environment-driven: superuser MFA is
// enabled when the instance can send mail (settings.smtp.enabled),
// disabled otherwise. Runs after 0006, so prod ends with MFA on and a
// mail-less instance ends with MFA off.

migrate((app) => {
	app
		.db()
		.newQuery(
			`UPDATE _collections
			 SET options = json_set(
			   options,
			   '$.mfa.enabled',
			   json(CASE
			     WHEN (SELECT COALESCE(json_extract(value, '$.smtp.enabled'), 0) FROM _params WHERE id = 'settings') IN (1, 'true')
			     THEN 'true' ELSE 'false' END)
			 )
			 WHERE name = '_superusers'`
		)
		.execute()

	console.log("superuser_mfa_follows_smtp: mfa.enabled derived from settings.smtp.enabled")
}, (app) => {
	// no-op: policy is re-derived on every run
})
