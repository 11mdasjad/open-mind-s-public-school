# Open Mind School APK 1.9.1

## Version 1.9.1 — Fit the app inside the phone's safe screen area

The WebView now sits inside a native container that applies system-bar, display
cutout and keyboard insets to the actual browser bounds. The previous padding
on WebView itself did not keep fixed HTML controls clear of the system bars.
Insets are consumed once in native layout, so headers, sidebar, dialogs and
bottom tabs share the same safe viewport without duplicate CSS padding.
This also updates after rotation and keyboard/window-size changes. System bars
use dark icons on a light background. The sidebar keeps its menu scrollable and
its close/profile controls accessible in short landscape windows.

Version code 21 uses the existing school signing key and application ID for an
in-place update. Browser regression coverage includes 320–430px phones, short
landscape/keyboard-sized viewports and a tablet, on both dashboard and shared
portal navigation. Browser tests do not emulate native Android system insets;
physical-device checks remain necessary for notches, keyboard and gesture or
three-button navigation. No Android device or emulator was connected at build time.

Native implementation reference:
[Android window insets in WebView](https://developer.android.com/develop/ui/views/layout/webapps/understand-window-insets).

Validation for this build: TypeScript/Vite preparation, release assembly and
Android lint passed (zero lint errors). Login/attendance/export regressions and
the screen/viewport suite passed. The all-portal audit recorded 277 clean layout
checks; its stale attendance class label was corrected to include section A,
then all 41 detail checks passed separately with `APK_AUDIT_DETAIL_ONLY=1`.
No audited page overflowed or rendered text below 12px. Release certificate
verification matches APK 1.9.0; the delivered APK has a SHA-256 sidecar.

## Version 1.9.0 — Editable student lists and automatic updates

Super Admin can edit names and roll numbers from Students → class → Edit class
list, and open All details for the full student form. Saved changes refresh
other visible student, profile, attendance and fee screens within about five
seconds while connected. Unsaved input is preserved, and stale forms cannot
overwrite a newer edit. Existing credentials, attendance and fee links remain.
Install this update for automatic refresh in the Android app; the older bundled
APK UI does not receive JavaScript changes from a website deployment.
Uses version code 20 and the existing school release signing key.


## Version 1.8.0 — Class attendance sharing

Attendance sharing lets a class teacher assign an exact class/section/session and
date to another active employee. The employee uses Shared with me to mark the
normal class register. Saved marks appear in student portals. Sharing can be
withdrawn or reassigned; access expires after the assigned day. Received access
never grants employee-attendance, student-profile or finance permissions.
Uses the existing school signing key; no database schema migration is needed.

## Version 1.7.2 — Review and edit recorded attendance

A date with saved employee attendance opens in review mode with an Edit attendance
button. Admin/Principal can edit, cancel or save changes; saving returns to review
mode. Dates without records remain ready for first marking. Staff can choose a
date or select a date from their personal history to view that day's status.

## Version 1.7.1 — Undo employee attendance

Clicking the selected Present, Absent or Leave button again clears the selection,
including previously saved marks. Save attendance applies the removal only to that
employee and date. Staff see the corrected status in their date-based history;
a cleared date reads Not marked. Admin/Principal restrictions remain enforced.

## Version 1.7.0 — Admin/Principal employee attendance

Only Super Admin, School Admin and Principal can mark employees Present, Absent
or Leave. The staff register uses labelled status icons, keeps unsaved edits on
errors, and saves only changed rows. Teachers and other staff have read-only
personal status and history, including a dashboard card refreshed on focus and
every minute. Check-in/out controls are removed and the legacy endpoint rejects
writes, including requests from older APKs. Student attendance access is unchanged.
Version code 16 uses the existing school signing key.

## Version 1.6.1 — Teacher student access

Teachers now see their assigned imported children in Student records, with only
populated assigned class cards. Website teacher dashboard totals also include
imported children. Class assignments authorize homework even before student login
registration, including classes with no section. Attendance keeps its exact
class/section/session scope. Existing teacher credentials remain unchanged.
Version code 15 uses the existing school signing key.

## Version 1.6.0 — Nursery and One sections

Student records, attendance and student fee navigation now show Nursery A,
Nursery B, One A and One B separately. Other classes also separate their recorded
sections. Teacher mapping uses the same class/section/session records on website
and APK. Students without an assigned section stay visible as Section pending.
Version code 14 uses the existing release signing key.

## Version 1.5.1 — Compact class attendance

The APK attendance register now places the serial number beside the student name,
followed by correctly labelled roll and section details. The six table columns
have explicit mobile positions, fixing the misplaced Section label and oversized
student entries. Present, Absent and Leave use compact P / A / L controls with
44px touch targets, accessible full status names and a visible selection check.
The date, section and search filters fit narrow phones without clipped fields.

These presentation changes apply only to the APK. Website rendering and the
attendance save contract remain unchanged. Version code 13 uses the existing
release key for an in-place update. Browser checks cover layout at 320, 360, 390
and 430px, plus status toggling, undo, keyboard selection and saved-record preservation.

## Version 1.5.0 — Shared navigation and faster loading

Every APK screen opens the same blue, role-scoped sidebar. The duplicate white
All features drawer is removed. Calendar, results, receipts and help remain in
More tools. Escape, close and backdrop dismissal preserve keyboard focus.

Portal pages fetch only the directories they use. FeeOffice resolves the default
session without a duplicate state request or an unused legacy invoice download. Navigation telemetry no longer
breaks in-flight request deduplication. Shared Brand/Modal components no longer
pull the public website into the APK. The backend reuses class assignments within
a request, runs independent dashboard queries concurrently and batches recipient
access checks and attendance notifications. Attendance saves use a single atomic
batch with at most six write queries for up to 500 children, preserving record IDs
and check-in/out times. Permissions and mapping are read
fresh on each request; private records are not cached across users.

Version code 12 uses the existing signing key for an in-place update.

## Version 1.4.2 — Roll number order

Student lists sort by roll number numerically before pagination (1, 2, 3, … 10).
Attendance and class fee lists use the same ordering. Blank roll numbers appear
last; equal roll numbers sort by student name. Stored school records are unchanged.
Version code 11 uses the existing school signing key for an in-place update.

## Version 1.4.1 — Student list readability

Class student lists now show a separate sequential S. No. column, continuing
across pages. Attendance registers also show sequential numbering. Student names
use larger, bold, near-black text; list text and headings are larger and darker.
These are display changes; stored roll numbers and admission numbers stay intact.
Version code 10 updates the existing app with the same school signing key.

## Version 1.4.0 — People and Sharing

This release bundles the deployed People and Sharing workspace in the Android
app. Super Admin can generate and privately copy/download eight-digit teacher
credentials, reset credentials, and assign teachers to actual class/section/session
groups. Imported students with missing sections or sessions stay in explicit
separate groups. Teacher attendance loads the server-scoped `/attendance/roster`;
teachers without an assignment see an empty register.

Version code 9 replaces 1.3.1 (code 8) using the same application ID and existing
school release signing key. Install over the previous APK; do not uninstall it
first. Website and APK share the existing live database and credentials. Future
server/data updates apply immediately, while bundled screen changes require a
new APK installation.

This update modifies the existing Android APK only, following the user's latest
instruction to keep working in the APK instead of starting a separate mobile
project. It retains the Android WebView package and existing backend; it is not
a React Native/Expo rewrite and does not claim to be an EAS build.

- Application ID: `in.openmindspublicschool.app`
- Version: `1.9.1`, versionCode `21`
- Launcher icon: the original school logo, shared with the login screen, on a white adaptive background.
- API origin: `https://www.openmindspublicschool.in`
- Android 8+; signed with the same local release key as version 1.0.
- Dedicated frontend entry: `index.apk.html` → `src/apk/main.tsx`.
- Website and APK share optimized API handlers; bundled UI changes require installing this APK.

## Experience

All APK CSS chunks, including lazy-loaded modules, enforce a 12px minimum text
size. Body copy uses 14px, form controls 16px, and primary touch targets at least
44px. Shared workspace rules cover forms, modal dialogs, tables, fee-office
sections, profiles, activity, permissions and settings. APK text uses stronger
contrast and larger mobile labels. Portal headers stack
the role and screen title without clipping. Notifications use readable body text
and controls; navigation no longer floats a button over the inbox. Reports use
full-width download buttons, a readable student selector, and clear disabled states.

Attendance choices in the APK toggle on tap: tapping a pending choice again
undoes it, and choosing another status replaces the selection. Only one status
is selected per student. Undoing a correction to saved attendance restores the
saved status; this does not delete existing attendance. The website retains its
existing radio controls and the backend save contract is unchanged.

Every cold launch opens login. Password visibility, loading/error states,
administrator-assisted password recovery, activation links and the existing
CSRF/session login are supported. Remember me stores the identifier only, never
a password or session token in browser storage. Expired sessions return to login.

Student tabs: Home / Study / Schedule / Results / Profile.
Teacher tabs: Home / Classes / Attendance / Tasks / Profile.
Admin and operational staff tabs: Home / Management / Reports / Notifications /
Profile. Other staff roles retain their assigned server permissions. The All
features drawer and original portal menu preserve access to existing workflows.

## Integration coverage

| Screens | Existing backend used |
| --- | --- |
| Role dashboards | `/dashboard`, `/portal-summary`, `/workspace-summary` |
| Student/teacher profiles and management | `/students`, `/students/register`, `/employees`, student profile APIs |
| People and Sharing / class mapping | `/users/generate`, `/users/:id/generated-credentials`, `/users/class-mappings` |
| Attendance marking/history | `/attendance/roster`, `/attendance`, `/attendance/register`, `/attendance/self`, scoped portal summary |
| Classes/sections, homework, submissions, timetable | `/records/academics`, `/records/homework`, `/records/submissions`, `/records/timetable` |
| Assignment review | Existing `/records/submissions/:id/feedback` workflow |
| Exam schedule, marks, results and report cards | `/exams`, existing mark/approval routes and protected report PDFs |
| Fees, breakdown, history, receipts and management | Existing fee-office screens, `/fees`, protected receipts and fee documents |
| Online payment | Existing Razorpay order and server verification flow, only when enabled by the server |
| Notices, notifications, leave, approvals | Existing records, notification feed and approval workflow routes |
| Library and events | Existing scoped `/records/:module` routes |
| Reports and settings | Existing report, school-settings and account password routes |

PDF, CSV and Excel downloads still use Android's system Save dialog. Uploads
use the Android file picker. Website fees and school records are never simulated
as saved or paid by the live APK UI. Failed reads show retry; mutations are not
queued offline or silently retried. Draft/cancelled invoices are excluded from
the additional fee-history summary.

## Live school systems only

There are no demo accounts, sample-data modules, preview routes or disconnected
feature placeholders. Login uses the same seven portal choices as the website.
All school data comes from the existing authenticated APIs; server permissions
and existing school workflows remain authoritative. The APK changes presentation
and navigation only. The website and backend are not modified.

## Build and checks

From the repository root, with JDK 17 and Android SDK 35 configured:

```sh
npm run android:prepare
cd android
./gradlew assembleRelease lintRelease
```

Do not replace the existing `keystore/school-release.jks` or `signing.properties`.
Both are private and ignored by Git. They must be preserved for installable
updates. The APK is at `app/build/outputs/apk/release/app-release.apk`.

Browser verification, using local fixtures and no writes to school data:

```sh
node tests/android.browser.mjs
node tests/apk-screens.browser.mjs
node --import tsx tests/apk-all-pages.browser.mjs
```

The all-pages suite walks all seven supported portals, 17 fee-office sections,
student profile tabs, employee details, activity views and available add/edit
dialogs. It checks that rendered text is at least 12px and pages do not overflow
the viewport; tables retain their own horizontal scrolling. Fixtures exist only
in the test process and are never bundled in the APK.

These checks cover login, mobile widths, the original attendance/exports,
role navigation, new screens, homework creation/submission/review, offline
login, session expiry, retries and rejection of removed preview routes. They do not
replace physical-device checks for installation, keyboard, native file dialogs,
assistive technology or real payment-app returns. No live-account workflow has
been tested without a designated school test account.
