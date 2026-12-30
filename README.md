# ठिबक साथी (Thibak Saathi)

A small workflow app, in Marathi, for the agriculture officers in Maharashtra who handle **drip irrigation subsidy** applications. It shows what is urgent, checks the papers against the rules, and takes each application through four officer steps. AI helps with reading and writing. The officer always decides.

**Live app:** _link will be added when the app is online_

**Login:** choose any officer on the login page. All four use the password `thibak-2027`.

| Officer | Step |
|---|---|
| सहाय्यक कृषी अधिकारी (Assistant Agriculture Officer) | 1. छाननी, document check |
| तालुका कृषी अधिकारी (Taluka Agriculture Officer) | 2. पूर्वसंमती, pre-approval |
| उप कृषी अधिकारी (Deputy Agriculture Officer) | 3. मोका तपासणी, farm check |
| उपविभागीय कृषी अधिकारी (Sub-divisional Agriculture Officer) | 4. अंतिम मंजुरी, final approval |

All names, papers and amounts in the app are made up. Please do not enter real ones.

<p>
  <img src="docs/work-list.jpg" width="260" alt="Work list in Marathi, with the overdue application first">
  <img src="docs/paper-check.jpg" width="260" alt="Quotation beside the name read by AI, with a warning that it differs from the application">
  <img src="docs/impact.jpg" width="260" alt="Impact page with days taken at each step">
</p>

## The problem, and who it affects

Drip pipes save water but cost a lot, so the government pays 75% to 90% of the allowed cost. To get it, a farmer's papers must agree with each other: the application, the ७/१२ land record, the shop's quotation, and later the bill.

A name spelled two ways (विठ्ठल पाटील and विठल पाटिल), a missing GST number or a missing consent letter can send an application back. The farmer loses days, and the officer has to handle the same case again. Each officer step also has a 10-day limit, so an officer with many files needs to know which one comes first.

**How sure are we?** The steps, time limits and rules below come from an official guideline. The pain points are less certain: drip dealers have [complained about applications being sent back](https://www.agriempire.in/streamline-irrigation-subsidies-drip-dealers-demand-unified-portal-and-lower-acreage-limits-for-sprinklers), and a [vendor's blog](https://phyfarm.com/drip-irrigation-subsidy-maharashtra-mahadbt/) blames name mismatches. We have not yet interviewed an officer. That is the first thing to do before a pilot.

## What the app does

1. **Document check.** The officer reads the ७/१२ and the quotation, and confirms six details. The app compares them with the application. The officer recommends it or returns it to the farmer.
2. **Pre-approval.** The taluka officer pre-approves, returns it to step 1, or rejects it. The farmer then has 30 days to buy and fit the system.
3. **Farm check.** Made for a phone, one question at a time: is the farmer present, is it the right land, does the system work, how much pipe is really there? It also takes a photo, the location and a note. The answers so far stay on the phone if the page closes.
4. **Final approval.** The officer sees the billed and counted material side by side and approves the subsidy, or returns it to step 3.

On every step:

- **Work list:** the most overdue application comes first. When two have the same deadline, one that has come back corrected goes ahead.
- **Rule check:** each problem is explained in one sentence.
- **Reasons:** needed to return, to reject, or to go ahead when a rule does not match.
- **History:** who did what, when and why, including what AI read and what the officer changed. The database refuses to edit or delete it. Only the demo reset clears it.
- **Fair clock:** the officer's days stop while the farmer is correcting papers.

### Try it in five minutes

1. Log in as सहाय्यक कृषी अधिकारी and open **रमेश विठ्ठल पाटील (TS-102)**.
2. Press **AI कडून वाचून घ्या**. Match each answer with the paper and save. The app shows that the quotation has a different name.
3. Return it to the farmer. AI can draft the reason. (The draft needs a Gemini key.)
4. Open it again from **इतर टप्प्यांवर** and press the **डेमो** button, which plays the farmer and sends corrected papers.
5. Check the papers again and recommend it. Then log in as the next officers to finish it, and open **परिणाम पाहा** to see the measures change.

Other cases worth opening: **TS-103** (smudged area, no consent letter, overdue), **TS-105** (subsidy already taken 4 years ago), **TS-109** (bill dated before pre-approval) and **TS-110** (less pipe on the farm than on the bill). **डेमो पुन्हा सुरू करा** at the bottom of the work list starts everything again.

## How close it is to the real process

The app follows the official [NDKSP micro irrigation guideline](https://mahapocra.gov.in/documents/Micro_Irrigation_Guideline_NDKSP.pdf) (Nanaji Deshmukh Krushi Sanjivani Project, in Marathi).

| Taken from the guideline | |
|---|---|
| Time limits (Annexure 1, page 14) | 10 days for each of the four officer steps, 30 days for the farmer |
| Subsidy | 80% up to 2 hectares, 75% for 2.01 to 5 hectares, 90% for SC/ST farmers |
| Limits | Up to 5 hectares of land, and no second subsidy on the same land within 7 years |
| Early fitting | Not eligible if the system is fitted before pre-approval |
| Rejection | Officers can face action for rejecting without a valid reason, so the app always asks for one |

What we changed or left out:

- **Three stages are left out** to keep the app small: the first check by the समूह सहाय्यक, the village committee's approval, and the accounts officer's check.
- **Cost limits** are listed only for some land sizes. For sizes in between, we draw a straight line between the two nearest. We use one pipe spacing (1.2 m × 0.6 m).
- **When an officer sends a case back to another officer,** that officer gets a fresh 10 days. This is our choice.
- **The farmer has no login.** A clearly marked demo button plays the farmer.
- **Other portals may differ.** We could not confirm that MahaDBT, the state's main portal, uses the same steps.

## Where AI helps, and why there

| Step | AI does | Why AI | The officer does |
|---|---|---|---|
| 1 | Reads six details from the pictures | Typing them is slow | Matches each one with the paper and ticks it |
| 2 and 4 | Writes a short summary | The case has a long history by now | Reads it, marks it right or wrong |
| 3 | Writes down a spoken Marathi note | Typing on a farm is hard | Reads and corrects it |
| Any return or rejection | Drafts the reason in Marathi | A clear reason can save a second return | Edits and sends it |

**Where we do not use AI:** eligibility, the subsidy amount, deadlines and the order of work. These are plain rules, so the same papers always give the same answer and anyone can check why. AI never recommends "approve" or "reject".

**What we learned by testing.** We printed the name विठल पाटिल on a made-up quotation and asked Gemini to read it. It often "corrected" the spelling and still said it was sure. That would hide the very mistake the officer is looking for. So:

- AI must spell each name letter by letter before it writes the name.
- Two Gemini models read the same paper. If they disagree, or only one answers, the app says it is not sure. In our last check, all five readings that came back misspelled at least one name, but the two models made different mistakes.
- The rules use only what the officer has confirmed, never an unchecked AI answer.
- If an AI text has a number that is not in the application, the app does not show it.

Two models can still make the same mistake, so the officer's check stays necessary.

**If AI is busy or switched off,** every step works by hand. For the demo papers and summaries, the app ships real Gemini answers that we saved earlier. They are labelled as saved, with their date, and a button asks for a new one.

## How we would measure impact

The **परिणाम** page works these out from the app's own history. Today it shows made-up applications, so **it proves nothing yet**.

| Question | Measure |
|---|---|
| Is the work faster? | **Main measure:** officer days from application to final approval (median). Also days per step, share decided on time, and minutes to check papers with and without AI |
| Are farmers asked fewer times? | Applications sent back to the farmer more than once |
| Is quality still good? | Applications sent back by the next officer |
| Can AI be trusted? | AI answers changed by the officer, and how many of those AI was sure about |

**Pilot plan**

1. **Before:** work out the same numbers from the dates of applications in the three months before the app starts.
2. **Compare:** use the app in some talukas for three months, next to similar talukas that keep the present method. This matters because funds and seasons change the numbers too.
3. **Check again:** a second officer checks 1 in 20 applications without seeing the AI answer. Without this, a mistake missed by both AI and the officer would never show.
4. **Targets (our proposal):** officer days down by 30%, repeated returns down by half, and no rise in mistakes.

**Why we expect it to work**

- All problems are shown together at step 1, so the farmer can fix them in one round instead of several.
- Overdue work is at the top, so files are less likely to be forgotten.
- A clear reason tells the farmer exactly which paper to bring.

**What it cannot do:** bring the money sooner. Many selected farmers have [waited because of funds](https://agrowon.esakal.com/agro-special/mahadbt-subsidy-selection-delayed-lakhs-of-farmers-in-limbo-rat16), which no app can fix. That is why we measure officer days, not payment dates.

## Main technical decisions

| Decision | Why |
|---|---|
| **Next.js and TypeScript, one app** | Screens and server in one place, easy for one person to finish and host |
| **One table of steps** ([workflow.ts](src/domain/workflow.ts)) | Every status change goes through it, so no screen can skip a step |
| **Rules apart from screens and database** ([src/domain](src/domain)) | Easy to test, and easy to show to an officer |
| **Postgres, with history that can only be added to** | A database trigger blocks changes, not just the app |
| **Built-in local Postgres (PGlite)** | Reviewers can run the app without installing a database |
| **A version number on each application** | Two officers cannot overwrite each other's decision |
| **Gemini behind one file** ([model.ts](src/ai/model.ts)) | Reads pictures, voice and Marathi with one free key. Changing the provider means changing one file |
| **Marathi and English share one shape** ([src/i18n](src/i18n)) | A missing translation stops the build |

The AI key stays on the server. On Gemini's free plan, Google may use what is sent to it, so real papers would need a paid plan and the department's approval.

```
src/domain      steps, rules, subsidy, deadlines, impact (no screen or database code)
src/server      database, login, saving decisions, demo data
src/ai          Gemini calls, checks on its answers, saved answers
src/papers      draws the made-up ७/१२ and quotation
src/app         pages and API routes
src/components  parts of the screens
src/i18n        all Marathi and English text
tests           automatic tests
```

## Run it on your computer

You need [Node.js](https://nodejs.org) 22.12 or newer (22 or 24 recommended). Nothing else is required.

```
npm ci
npm run dev
```

Open <http://localhost:3000>. The first start creates a local database in `.data/` and fills it with 13 made-up applications.

**To use live AI,** copy `.env.example` to `.env.local` and add a free key from [Google AI Studio](https://aistudio.google.com/apikey) after `GEMINI_API_KEY=`. Without a key, the saved answers still work.

```
npm test             # automatic tests, without calling Gemini
npm run typecheck
npm run build
```

`npm start` runs the built app and needs `SESSION_SECRET` (any long random text). A hosted copy also needs `DATABASE_URL` for Postgres. Three more scripts call Gemini and use up your free limit: `save-ai`, `check-reading` and `check-voice`.

## Not done yet

- **No officer has used it.** The Marathi needs a reading by someone who does this work.
- **Clean papers only.** AI was tested on our own printed-style papers. Real scans are messier, and handwriting was not tested.
- **Voice** was tested with a computer-made voice, not outdoors on a phone.
- **One demo password** for everyone. Real use needs the department's own login.
- **No network, no saving.** The farm check keeps its answers on the phone, but needs a connection to send them.
