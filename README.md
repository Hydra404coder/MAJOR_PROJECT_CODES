<p align="center">
  <img src="docs/assets/leena-banner.svg" alt="LEENA — A quieter kind of intelligence. Robotics mission workspace." width="100%" />
</p>

<h1 align="center">LEENA</h1>
<p align="center"><strong>Plan the mission. Take the controls. Keep moving with intent.</strong></p>
<p align="center">
  A robotics mission workspace bringing autonomous mission simulation, hands-on driving,<br />
  and an optional AI copilot into one calm, considered interface.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-16-202a23?style=flat-square&amp;logo=nextdotjs&amp;logoColor=white" alt="Next.js 16" />
  <img src="https://img.shields.io/badge/React-19-202a23?style=flat-square&amp;logo=react&amp;logoColor=b9cfa3" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5.9-202a23?style=flat-square&amp;logo=typescript&amp;logoColor=b9cfa3" alt="TypeScript 5.9" />
  <img src="https://img.shields.io/badge/Node.js-22-202a23?style=flat-square&amp;logo=nodedotjs&amp;logoColor=b9cfa3" alt="Node.js 22" />
  <img src="https://img.shields.io/badge/Project-AIML%20%7C%202026–27-4c653e?style=flat-square" alt="AIML major project, 2026–27" />
</p>

<p align="center">
  <a href="#meet-the-team">The team</a> ·
  <a href="#inside-the-workspace">Features</a> ·
  <a href="#get-it-running">Quick start</a> ·
  <a href="#under-the-hood">Architecture</a> ·
  <a href="Tracked_Robotic_Platform_Project_Report.pdf">Project report</a>
</p>

---

## Construction site simulator

Visit [LEENA Jobsite](https://leena-major-project.vercel.app/) or browse [the source](apps/leena-jobsite) for the six-page project presentation and 3D construction site. Dispatch a delivery, take manual control, and export the route for inspection. The simulation runs in the browser without credentials.

From the repository root, use Node.js 22.13 or later.

```bash
cd apps/leena-jobsite
npm ci
npm start
```

Open [localhost:3000](http://localhost:3000). For Netlify, set the base directory to `apps/leena-jobsite` and follow the [hosting instructions](apps/leena-jobsite#hosting-on-netlify).

## The idea

A robot should be easy to understand before you ask it to move.

LEENA puts mission planning, route progress, robot health, manual control, and activity history in one workspace. Explore a warehouse, a hospital care wing, or a research studio. Dispatch a mission, take over with a two-hand controller, or ask the copilot to suggest the next task.

This repository contains the **browser mission console and simulator**, alongside our **Safety-Arbitrated Tracked Robotic Platform** dissertation. The report covers the mechanical design and ROS 2 prototype work; the web app makes the mission workflow interactive. Its motion, camera preview, telemetry, and observations are simulated. Connecting a physical robot requires a live adapter and hardware validation.

## Meet the team

**Four people. One shared build.**

| Team member | University seat number |
| :--- | :--- |
| **Aditya Rajesh** | `1AT23AI005` |
| **Akhil Shibu** | `1AT23AI006` |
| **[Mahamad Zaid](https://github.com/Zaidnaz)** | `1AT23AI027` |
| **Mrutyunjaya Mandal** | `1AT23AI035` |

**B.E. in Artificial Intelligence & Machine Learning · Atria Institute of Technology, Bengaluru · Affiliated to Visvesvaraya Technological University · Academic year 2026–2027.**

Under the guidance of **Dr. Devi Kannan**, Professor and Head, Department of Computer Science and Engineering. Our thanks to **Dr. Rajesha S**, Principal, the AIML faculty, and the families and friends who supported the project.

Team names, university seat numbers, and academic acknowledgements follow the [submitted project report](Tracked_Robotic_Platform_Project_Report.pdf).

## Inside the workspace

| Capability | What you can do |
| :--- | :--- |
| **Mission control** | Run inspection, delivery, inventory observation, patrol, exploration, and research missions. Pick checkpoints, pause, resume, cancel, or return to base. |
| **Three environments** | Move between warehouse logistics, hospital service, and research scenarios, each with its own stations and obstacles. |
| **Driving mode** | Take control with independent throttle and steering sticks, keyboard controls, precision/cruise speed caps, and a landscape layout. |
| **Live workspace** | Follow simulated position, heading, battery, health, and a first-person scene preview. |
| **Docking & charging** | Return to the dock, align, charge, and undock. Low battery triggers automatic return at 20%. |
| **AI copilot** | Ask for help and receive validated mission proposals. You review the proposal and press Start to dispatch. |
| **Multilingual voice** | Use optional push-to-talk and spoken replies in English, Hindi, or Kannada through Sarvam. |
| **Admin oversight** | View robot telemetry, mission progress, and safety status. Update stations and mission availability; robot commands stay in User mode. |
| **Activity & recovery** | Export JSON/CSV records. Reload into a paused mission with local state restored and movement stopped. |

### Take the wheel

| Input | Action |
| :--- | :--- |
| `W` / `↑` | Forward |
| `S` / `↓` | Reverse |
| `A` / `←` · `D` / `→` | Steer left · right |
| `Space` | Brake |
| `Esc` | Exit driving mode |
| Left stick · Right stick | Throttle · steering on touch screens |

Finish or cancel the current mission before enabling manual control. Releasing the controls, losing focus, hiding the tab, or missing the 250 ms control heartbeat stops simulated motion. A latched stop must be explicitly reset.

## Get it running

Use **Node.js 22.x** and **npm**.

```bash
git clone https://github.com/Zaidnaz/MAJOR_PROJECT_CODES.git
cd MAJOR_PROJECT_CODES/apps/leena
npm install
npm run dev
```

Open **[localhost:3000](http://localhost:3000)**. Missions and manual driving work without API keys.

<details>
<summary><strong>Enable the optional copilot and voice</strong></summary>

From `apps/leena`, copy the environment template:

```bash
cp .env.example .env.local
```

On PowerShell, use `Copy-Item .env.example .env.local`; use `npm.cmd` if execution policy blocks `npm`. Keep an existing configured `.env.local` rather than overwriting it.

Set the server credentials you want to use:

```dotenv
OPENAI_API_KEY=your_openai_api_key
OPENAI_MODEL=gpt-4.1-mini
SARVAM_API_KEY=your_sarvam_api_key
```

Restart the development server after changing environment variables. Additional voice model options are in [`.env.example`](apps/leena/.env.example).

Keep credentials in `.env.local` or your hosting provider's server environment. Environment files containing credentials are ignored by Git; never expose keys through `NEXT_PUBLIC_` variables.

</details>

### A first mission in five minutes

1. Open **Missions** and choose an environment.
2. Pick a mission template, choose checkpoints, and start.
3. Watch progress in **Live workspace**; try pause, resume, and return to base.
4. Cancel or finish the mission, then enter **driving mode** to explore manually.
5. Switch to **Admin** to monitor the robot and update station names or mission availability. Return to **User** for driving and mission commands. Export the run from **Activity**.

## Under the hood

```mermaid
flowchart LR
    Operator[Operator] --> UI[Next.js mission console]
    UI <--> Store[Zustand workspace state]
    Store <--> Sim[Mission engine and robot simulator]
    Store <--> Local[Validated browser persistence]
    UI --> API[Server API routes]
    API <--> AI[OpenAI mission proposals]
    API <--> Voice[Sarvam speech services]
```

| Layer | Built with |
| :--- | :--- |
| Interface | Next.js 16, React 19, TypeScript, Tailwind CSS 4, Lucide icons |
| State & validation | Zustand, Zod, versioned browser persistence |
| Mission simulation | Deterministic route planning, mission transitions, collision checks, docking, and command expiry |
| Optional AI & speech | OpenAI Responses API and Sarvam transcription/synthesis through server routes |
| Verification | Node test runner with `tsx`, Playwright, ESLint, TypeScript |
| Typography | Self-hosted Inter and Space Grotesk; font licenses included |

```text
MAJOR_PROJECT_CODES/
├── apps/leena/
│   ├── src/app/           # Pages, styles, and server API routes
│   ├── src/components/    # Console, map, driving controls, and scene preview
│   ├── src/lib/           # Mission engine, robot adapter, state, and persistence
│   ├── public/fonts/      # Local fonts and their licenses
│   ├── tests/             # Unit and browser tests
│   ├── .env.example       # Optional provider configuration
│   └── README.md          # Detailed operating and deployment notes
├── apps/leena-jobsite/    # Construction simulator, project site and Netlify functions
├── docs/assets/           # README artwork
└── Tracked_Robotic_Platform_Project_Report.pdf
```

No database is required. Workspace data stays in that browser's local storage. Copilot requests send recent conversation and mission context to OpenAI; requested voice transcription sends the recording to Sarvam.

## From the report to the console

Our dissertation studies a **safety-arbitrated tracked robotic platform**: mechanical design and static analysis, skid-steer motion, state estimation, ROS 2 Humble, SLAM Toolbox, Nav2, and bounded vision-language assistance. Its central principle is that proposed motion must pass deterministic guards before reaching the drivetrain.

The console explores that operator workflow through explicit mission states, validated AI proposals, exclusive manual control, fault handling, and expiring drive commands. The ROS 2 and CAD work is documented in the report; this checkout contains the web implementation.

Recorded static-analysis and simulator results in the dissertation apply to those specific configurations. Physical braking, the proposed 100 kg payload, and full-scale field performance remain to be verified. The browser demo does not establish physical robot performance.

**[Read the full dissertation →](Tracked_Robotic_Platform_Project_Report.pdf)**

## Checks & production build

Run from `apps/leena`. The production build serves Jobsite at `/` and the original mission console at `/console`.

```bash
npm run typecheck
npm run lint
npm test
npx playwright install chromium
npm run test:browser
npm ci --prefix ../leena-jobsite --omit=dev
npm run build
npm start
```

Unit tests exercise mission completion, fault handling, manual motion, docking, proposal validation, and persistence. Browser tests cover responsive layouts, driving controls, mission recovery, and mocked provider failures. Real provider responses and microphone playback need separate checks with configured credentials and a supported browser.

The Next.js app in `apps/leena` currently has no lockfile. `npm install` generates one; review and commit it when establishing a reproducible dependency baseline.

## Put it on Vercel

Import this repository and use:

| Setting | Value |
| :--- | :--- |
| Root directory | `apps/leena` |
| Framework | Next.js |
| Node.js | `22.x` |
| Install command | Use `apps/leena/vercel.json` |
| Include files outside the root directory | Enabled |
| Build command | `npm run build` |

Add the optional provider variables in the deployment's server environment. Before public use, configure shared rate limits and provider spend limits. User/Admin switching is a demo control; production access needs authentication and authorization.

See the [app documentation](apps/leena/README.md) for deployment details, provider behavior, and operating limits.

---

<p align="center">
  <strong>Built by Aditya, Akhil, Zaid &amp; Mrutyunjaya.</strong><br />
  Atria Institute of Technology · Bengaluru · 2026–2027<br /><br />
  <sub>LEENA — A quieter kind of intelligence.</sub>
</p>
