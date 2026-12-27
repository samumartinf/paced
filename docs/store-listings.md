# Store listing copy — the canonical text

The Play Store and App Store listings are edited in the consoles; this file is
the versioned copy so the claims can be reviewed with the code. Update this
file in the same PR as the change it describes.

## Claims to keep out

| Claim                                                         | Why                                                                                                                                         |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| "the first habit app with an MCP server" / "first … with MCP" | Not provable; rivals ship MCP too. Say "works with Claude and other AI assistants".                                                         |
| "lock screen widgets"                                         | `PacedWidget.swift` ships `.systemSmall/.systemMedium/.systemLarge` home-screen widgets only. Say "widgets" (home screen), not lock screen. |
| Any user-count ("thousands of users")                         | Removed from the landing footer (TRUTH-1). Keep it out of listings too.                                                                     |

## Google Play

Short description (80 chars):

> Habits, tasks and projects that sync across every device — with your AI.

Full description — paragraph that replaced the "first MCP app" line:

> Paced works with Claude and other AI assistants through MCP (Model Context
> Protocol), so you can ask your assistant about your habits and tasks.

## App Store

Subtitle / description: use "widgets" (or "home screen widgets") — never
"lock screen widgets".

### App privacy label (App Store Connect → App Privacy)

The stored page says **Data Not Collected**. That is wrong for the hosted
service (`paced-pb.samuelmf.com`), which stores what the app syncs. Answer it
as **Data Linked to You**, purpose **App Functionality**, **not used to track**:

| Apple data type                   | Collected?   | Notes                                        |
| --------------------------------- | ------------ | -------------------------------------------- |
| Contact Info → Email Address      | Yes (linked) | Account email for sign-in / OTP.             |
| Contact Info → Name               | No           | Username is derived, not a real name.        |
| User Content → Other User Content | Yes (linked) | Habits, tasks, projects, completion history. |
| Identifiers → User ID             | Yes (linked) | PocketBase user id.                          |
| Diagnostics / Usage Data          | No           | No analytics SDK.                            |
| Tracking                          | No           | Nothing is used to track across apps/sites.  |

Self-hosters point the app at their own PocketBase, so their data never reaches
the hosted service; the label describes the hosted default.

Keep the privacy policy URL pointing at `/privacy` (the page whose "Last
updated" date is fixed by TRUTH-5).
