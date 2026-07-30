# FH Family Connect — start here

Everything is in **one folder, no subfolders**. Nothing to install.

---

## Step 1 — Run it (2 minutes)

1. Open **Terminal** (Cmd+Space, type "Terminal").
2. Type `cd ` — with a space — then drag the `fh-family-connect` folder from Finder into the Terminal
   window. Press Enter.
3. Type `node --version` and press Enter.
   - You need **v22.5.0 or higher**.
   - If it's missing or lower, download the LTS installer from <https://nodejs.org>, run it, then
     quit and reopen Terminal and try again.
4. Type `npm start` and press Enter.
5. Open **<http://localhost:3000>** in Chrome.

Leave Terminal open while you demo. `Ctrl+C` stops the server.

### Accounts — password `demo1234` for all three

| Email | Who they are |
|---|---|
| `sarah.tan@demo.sg` | Diagnosed patient (the index case) |
| `weiming.lim@demo.sg` | Relative who screened positive — cascade restarted |
| `rachel.ng@demo.sg` | Genetic counsellor — programme dashboard |

The login screen lists all three as one-click buttons, so you never have to type them.

### Two commands worth knowing

```bash
npm run reset    # put the demo data back to its starting state
npm test         # runs 371 checks, prints "All 371 checks passed."
```

### Logging in with Singpass

The login screen has a red **Log in with Singpass** button. It runs the full handshake — Singpass ID
and password, a 6-digit one-time password, then an itemised MyInfo consent screen — before signing
you in or pre-filling registration with verified fields you cannot edit.

Every identity below uses the Singpass password **`singpass`**:

| Singpass ID | Who | What happens |
|---|---|---|
| `S8512345A` | Sarah Tan | Logs straight into her existing patient account |
| `S8033221D` | Dr Rachel Ng | Logs into the clinician dashboard |
| `S9012345E` | Nurul Aisyah binte Rahman | **No account yet** — registers with MyInfo details pre-filled |
| `S9587412G` | Rajendran Karthik | No account yet |
| `T0212345H` | Goh Xin Yi | No account yet |

The one-time password is shown on screen, because a prototype has no SMS gateway. In production it
is delivered by SMS and never returned by the API — the code says so explicitly.

### Installing it on your phone

Open the deployed URL on your phone (it must be the https Render address, not localhost) and a banner
offers to install. On Android and Chrome you get a real **Install** button. On iPhone, tap **Share →
Add to Home Screen**. It then launches full-screen with its own icon, no browser chrome.

### Sending a real WhatsApp, SMS or email

When you send a cascade alert, the app builds the message and secure link and opens your own
WhatsApp, Messages or mail app with everything composed — you press send. The relative receives it
from *you*, not from an unknown government number, which is the single biggest factor in whether a
cascade message gets opened. It also means no genetic-adjacent content passes through a third-party
gateway.

If you want the server to send directly instead, set `RESEND_API_KEY` (email) or `TWILIO_ACCOUNT_SID`,
`TWILIO_AUTH_TOKEN` and `TWILIO_FROM` (SMS and WhatsApp) as environment variables. The app detects
them and switches mode automatically — nothing else changes.

Run `npm run reset` right before you present — your rehearsal will have moved the numbers.

### What's in the database

The seed builds a realistic six-month programme, not a toy dataset:

| | |
|---|---|
| Users | 67 across 30+ index families |
| Relatives tracked | 106 |
| Cascade invitations | 93, spread over 6 months with realistic drop-off |
| Screenings completed | 19, of which 7 came back positive |
| DLCN risk assessments | 49 |
| Clinician worklist items | 91, auto-generated and prioritised |
| Total rows | ~4,160 across 43 tables |

The generator uses a fixed random seed, so the numbers you rehearse with are the numbers you present.

---

## Step 2 — Optional: a public URL

Only if markers need to click a link themselves. Presenting from `localhost` is faster and safer.

1. Create a **Public** repo at <https://github.com/new>.
2. Click **uploading an existing file** and drag in **all** the files from this folder. Because there
   are no subfolders, they will all land correctly.
3. At <https://render.com>: **New → Web Service →** choose the repo →
   Build Command `npm install`, Start Command `node server.js`, Free instance → **Deploy**.

The free instance sleeps after 15 minutes idle and takes about 50 seconds to wake, so open the URL a
minute before you present. The database rebuilds itself from the seed on every restart, which means
it always returns to the clean demo state.

---

## Step 3 — The demo script

Roughly six minutes. Have two browser windows side by side.

**1. Sarah's home (patient view)** — log in as Sarah.
Point out: her diagnosis pulled from the database (LDLR variant, LDL 6.8), the 1-in-250 and 50%
figures, and the family cascade progress bar showing 3 relatives notified, 1 booked.

**2. Send a cascade alert** — Home → **Share with my family**.
Pick a relative, show the clinically written template loading for that exact relationship type, tap a
personalisation prompt like "it's a simple blood test", choose WhatsApp, **Send**.

> Say: *the message is not hard-coded — it's pulled from a message_templates table keyed on the
> relationship type, which is how the app knows to speak differently to a parent than to a child.*

**3. Open the secure link** — copy the link that appears, open it in your second window.
This is the relative's view: risk card, education, FAQs. Switch back to Sarah's Family tab and
refresh — it now says **opened**.

> Say: *that's the tracking the programme currently has no way of doing. Sarah can see exactly who
> has engaged and who needs a nudge.*

**4. Register and book** — on the relative's window: **Get screened** → fill in any valid NRIC format
(`S1234567A`), an email, a password of 8+ characters → tick the consent toggles → continue.
Then book a subsidised slot.

> Say: *that just created a real user account, linked it to Sarah's family record, and moved the
> invitation to "booked" in the funnel.*

**5. The clinician dashboard** — log in as Dr Rachel Ng in the first window.
Show the funnel (it has moved), the first-degree participation rate against the 25% → 50% target, the
channel breakdown, and the cascade generations.

**6. Restart the cascade** — Patients tab → find the appointment you just booked → **Positive**.
The relative is promoted to an index patient and can now notify their own branch.

> Say: *this is the exponential reach in our model — one diagnosis opens a whole family branch, and
> each positive result opens the next.*

**7. The family tree** — back as Sarah: Family tab → **Family tree**.
A genetic pedigree drawn from the cascade records. Squares are male, circles female, diamonds
unrecorded; filled red is a confirmed carrier, green tested negative, white untested. The dashed ring
marks the index case.

> Say: *this is the clinical view of the problem. Every white shape is a 1-in-2 chance of an
> undetected case, and it updates the moment someone books.*

**8. Multilingual** — Settings → Language → pick 华语, Bahasa Melayu or தமிழ்.
Navigation, headings, education articles, FAQs, the journey timeline, booking service names and the
chatbot's answers all switch. Switch back to English after.

> Say: *multilingual support was a must-have in our deck. All clinical content is translated into all
> four official languages, and the dashboard reports coverage rather than hiding gaps.*

**8a. Accessibility** — Settings → Text size → **A · Largest**, then press Tab a few times.
Every control shows a blue focus ring, the first tab stop is a "Skip to main content" link, and
dialogs trap focus and close on Escape.

> Say: *GovTech Digital Service Standards is one of the six regulations we name. Screen readers get
> labelled controls, switch semantics on the consent toggles and live announcements; we also respect
> reduced-motion and high-contrast settings, and no status is conveyed by colour alone.*

**8c. PDPA data rights** — Settings → **Download my data** produces a JSON file with every record
held about you, including the full consent history, which doubles as a consent receipt. **Erase my
account** shows exactly what is destroyed and what is kept de-identified, and why, before you confirm.

> Say: *withdrawal of consent is a PDPA right, so we implemented it rather than describing it.
> Clinical outcomes are retained in de-identified form — health records cannot simply vanish — and we
> say that plainly on screen instead of burying it.*

**8d. Password reset and lockout** — log out, click **Forgot your password?**.
Five wrong passwords on one address triggers a 15-minute lockout, and completing a reset ends every
other session.

**8b. The assistant's safety boundary** — open the chatbot and ask
*"should I change my statin dose to 40mg"*.
It refuses, explains that only a clinician who can see your record should answer, and hands over HPB
HealthLine on 1800 223 1313.

> Say: *this is what keeps the feature inside health education and outside Healthcare Services Act
> licensing. Keyword matching alone would have answered that with the general treatment article — so
> there is a separate guardrail that detects requests for individualised advice and escalates.*

**9. Risk scoring** — Home → **Open the risk calculator**.
Enter an LDL like 8.9, tick a couple of criteria, calculate. This is the Dutch Lipid Clinic Network
score — the instrument the national programme actually uses to decide eligibility.

> Say: *the eligibility decision is explainable, not a black box. Every point is itemised, and the
> score is saved to the record where it feeds the clinician's worklist.*

**10. The clinician worklist** — as Dr Ng, **Worklist** tab.
91 auto-generated tasks, prioritised, each one a person the cascade has stalled on. Resolve one and
press **Rebuild worklist** — it doesn't duplicate, and a task you just actioned doesn't reappear.

> Say: *this is derived from clinical state, not maintained by hand. It turns a register of 93
> invitations into a list of the twelve people who need a phone call today.*

**11. If you have time** — Cascade tab shows the audit log and a live table of the database with row
counts and foreign keys. Good answer to "is this actually connected to a database?"

---

## Likely questions

**"Is this a real database or mocked?"**
Real SQLite: 34 tables, enforced foreign keys, 4 reporting views, ~2,500 rows. The Cascade tab shows
the live inventory. `npm test` verifies foreign keys reject orphan rows.

**"Where does the risk score come from?"**
Dutch Lipid Clinic Network criteria, implemented in `risk.js`. Family history and physical signs take
only the highest-scoring item, cardiovascular history is additive and capped at 2, LDL is banded, and
a confirmed variant adds 8. Scores above 8 are "definite"; 6 and above meet the testing threshold.

**"How does the worklist decide what's urgent?"**
Four rules in `logic.js`, run against live clinical state. A positive screening with no follow-up
booked is urgent; someone eligible for testing who hasn't booked is high; a link unopened for 21 days
is normal. Tasks deduplicate, auto-close when the condition resolves, and won't reappear within seven
days of being actioned.

**"Does it actually send WhatsApp messages?"**
No — that needs production WhatsApp Business API credentials. Everything the send triggers is real:
the invitation record, the unique link, open tracking, the funnel and the reminders.

**"How is the AI chatbot safe?"**
It answers only from a clinician-reviewed knowledge base table. If it can't match confidently it
declines rather than inventing an answer, and every response carries the non-diagnostic disclaimer.
That keeps it in health education and outside HCSA licensing territory.

**"What about PDPA?"**
Five separate consent purposes, individually toggleable, with a full change history. Turning off chat
logging genuinely stops the writes — the test suite proves it. The app stores diagnosis *status*
only, never a genetic report.

**"What's Singpass doing here?"**
Simulated by NRIC-format verification at registration. In production this is the MyInfo handshake,
which is also where name, contact and address would be pulled from.
