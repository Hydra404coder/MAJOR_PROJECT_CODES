# LEENA

A responsive robotics mission workspace, with user/admin demo views, three environments, six mission templates, a deterministic simulator, browser persistence, and optional OpenAI/Sarvam integrations.

## Run locally

Requires Node.js 22 and npm.

```sh
cd apps/leena
npm install
cp .env.example .env.local
npm run dev
```

On PowerShell use `npm.cmd` if script execution is restricted, and `Copy-Item .env.example .env.local` to copy the template. Do not overwrite an existing configured `.env.local`.

Open http://localhost:3000. Manual missions work without any credentials. Add keys to `.env.local` and restart to enable the copilot and voice. Never put keys in browser storage or `NEXT_PUBLIC_` variables. This workspace's relevant existing credentials were copied into an ignored `.env.local`; the original root environment file was preserved.

## Demo flows

- Start an inspection, delivery, inventory observation, patrol, exploration, or research mission. Select checkpoints, follow progress, pause, resume, cancel, or return to base.
- **Enter driving mode** opens the two-hand landscape controller: left stick controls forward/reverse and right stick controls turning. Both pointers work independently. Portrait phone layouts rotate sideways; the fullscreen action requests native landscape locking where the browser supports it. Desktop controls work anywhere inside driving mode: W/S or up/down for throttle, A/D or left/right for steering, Space to brake, and Escape to exit. Precision/cruise caps the speed. Release, blur, hidden tabs, orientation changes, stop faults, and exit clear the command; exiting also releases manual control.
- Live workspace includes a touch/keyboard joystick, generated first-person scene preview, local position, health readouts, battery status, and docking controls. Manual control is exclusive: finish or cancel the current mission before enabling it. Release, pointer cancellation, blur, navigation away, or an expired 250 ms heartbeat stops driving.
- Automatic charging returns the robot to its dock at 20% charge, pauses a running mission, aligns, and starts charging. Undock in User mode before resuming. Robot position and charge persist, while movement is stopped on reload.
- **User mode** uses the green operations workspace for mission commands, driving, docking, and activity reports. **Admin mode** uses an amber oversight workspace: view camera/telemetry, mission progress, and safety status; update environments, station names, and mission availability. Admin has no mission launch/control, driving, docking, fault injection/reset, battery override, copilot dispatch, or demo-reset actions. Store action guards also enforce these restrictions. Switching to Admin releases manual motion; an already-running mission continues for monitoring. The header selector opens the corresponding workspace; the persistent banner and dedicated mobile navigation identify the active role. These are local demo roles, not authenticated server permissions.
- Switch environments from Missions. Switch to admin using the sidebar profile control (on mobile, open the top-left menu).
- Page, role, and environment changes open at the top of the workspace; mission launch also resets the page after its dialog closes. Phone layouts use a compact role banner, readable mission cards, touch-sized controls, and safe-area spacing above the bottom navigation.
- Admin: rename stations and enable/disable templates. Safety monitoring is read only. In User mode, a stop latches until explicitly reset; reset the fault, then resume in Live workspace.
- Activity contains observations, timestamped events, and JSON/CSV downloads. Records are capped at 100 missions.
- Settings provides English/Hindi/Kannada voice selection, spoken replies, provider configuration status, and confirmed data clearing. Only `leena:workspace:v1` is removed.
- Reloading restores an interrupted running mission paused. Corrupt or unavailable localStorage falls back to a usable session with a notice.

## Vercel

1. Use the [project repository](https://github.com/Zaidnaz/MAJOR_PROJECT_CODES). The root [README](../../README.md) introduces the project and credits the team.
2. Import the repository into Vercel. Set **Root Directory** to **apps/leena**, framework to **Next.js**, and Node.js to **22.x**.
3. Add `OPENAI_API_KEY`, `OPENAI_MODEL`, and `SARVAM_API_KEY` as server environment variables. Optional Sarvam overrides are listed in `.env.example`.
4. Keep the install and build commands from `vercel.json`. Include source files outside the root directory so the build can read `../leena-jobsite`. The production homepage serves the construction site. Open `/console` to use the original mission console.
5. Before sharing publicly, configure Vercel Firewall rate limiting for `/api/*`, plus provider spend limits. The app has origin checks, input limits, timeouts, and a best-effort per-instance limiter; that limiter does not coordinate across serverless instances. Demo role switching is not authentication.

No database is needed. Browser data is device-specific. AI requests send recent conversation and mission context to OpenAI; recordings go to Sarvam only when you request transcription. Raw recordings are not saved by the app.

## Architecture and evidence

`src/lib/engine.ts` owns pathfinding, state transitions, observations, and derived telemetry. `src/lib/store.ts` owns persisted state and exposes a `RobotAdapter` implementation for the simulator. `src/lib/persistence.ts` validates saved records before hydration. `src/lib/robot.ts` owns continuous manual motion, collision checks, command expiry, docking, and charge state. The camera is a ray-cast scene preview derived from that same position and heading; it is not a real camera stream. A later live adapter can implement the same mission controls against a separately hosted ROS bridge; no live adapter or physical emergency stop is implemented here.

The copilot uses the OpenAI Responses API with a constrained JSON schema and application validation of template/station IDs. It proposes missions; the Start action dispatches them. Sarvam handles editable push-to-talk transcription (29-second client limit) and optional speech playback. Provider failures leave manual missions usable. Provider status indicates that a server credential exists, not that its quota or validity has been verified.

Robot activity and observations are generated demo content, identified by a small environment indicator. The admin evidence panel separately quotes the supplied report's simulation results and pending hardware qualification. Generated demo runs do not establish physical robotics performance. The UI uses self-hosted Inter for interface text and Space Grotesk for headings (licenses in `public/fonts`), avoiding runtime font downloads.

## Checks

```sh
npm run typecheck
npm run lint
npm test
npx playwright install chromium
npm run test:browser
npm ci --prefix ../leena-jobsite --omit=dev
npm run build
```

Browser tests cover responsive overflow, mission recovery and stop handling, Admin monitoring/configuration restrictions, User demo reset, provider errors, and local persistence. External paid provider success and real microphone playback need an enabled network, valid provider accounts, and a microphone-capable browser. They are not covered by mocked browser checks.

Sandbox note: registry networking was restricted during implementation. Local verification used compatible dependencies from the existing machine cache; no lockfile was fabricated. Run `npm install` in a network-enabled environment to generate the normal project lockfile before freezing a release.
