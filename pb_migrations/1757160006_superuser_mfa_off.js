/// <reference path="../pb_data/types.d.ts" />
//
// 1757160006_superuser_mfa_off.js
//
// init_schema exported the _superusers collection with `mfa.enabled=true`,
// so once a superuser exists the dashboard sign-in asks for a second factor
// (OTP by email or TOTP authenticator). The instances have no SMTP configured,
// so email OTP cannot be delivered and the dashboard login is effectively
// locked out.
//
// Turn MFA off for the superuser collection so email + password is enough.
// It can be re-enabled from the dashboard once SMTP or a TOTP app is set
// up (Collections -> _superusers -> Options -> Multi-factor auth).
//
// Note: the JSVM exposes nested collection option structs as value copies,
// so `collection.mfa.enabled = false` + app.save() silently no-ops. The
// options JSON is updated in place instead.

migrate((app) => {
	const collection = app.findCollectionByNameOrId("_superusers")
	if (!collection.mfa || collection.mfa.enabled === false) {
		console.log("superuser_mfa_off: already disabled, skipping")
		return
	}
	app.db().newQuery("UPDATE _collections SET options = json_set(options, '$.mfa.enabled', json('false')) WHERE name = '_superusers'").execute()
	console.log("superuser_mfa_off: _superusers MFA disabled")
}, (app) => {
	app.db().newQuery("UPDATE _collections SET options = json_set(options, '$.mfa.enabled', json('true')) WHERE name = '_superusers'").execute()
})
