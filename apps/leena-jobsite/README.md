# LEENA construction robotics

Run `npm start` from this directory with Node 22.13 or later. Open http://localhost:3000 on the same computer. The server binds to IPv4 loopback only. Run `npm ci` first on a fresh copy. All frontend files, including fonts and icons, are served locally.

## Presentation walkthrough

1. Use the two hero arrows to switch between the tracked base and LEENA. The hero images are generated construction concepts. Open either prototype in the gallery for the team's design drawings.
2. Open Workspace and select Site control. Try “Deliver bricks to the rebar crew” in AI mission planner. Inspect the proposed job and computed route length before confirming. Use the camera buttons or drag the follow camera. Select Take control during travel to drive with WASD, arrow keys or touch controls. Release to stop. Precision slows both tracks for docking. The arrow shows the next dock relative to the carrier and its straight-line distance. The clearance value measures space outside the turning circle. If the circle turns red, reverse or pivot to leave the obstacle. Space latches the emergency stop. Release and resume are separate actions.
3. Use Load pallet at the store and Offload near the selected zone for manual transfers. The controls enable inside the docking area. Start delivery sends the carrier to the store if empty, or to the selected drop-off if loaded. It returns to the store after unloading. Export a route before resetting or closing the page. The Safety tests tab contains the separate fault-injection demo.
4. Route viewer accepts local CSV logs with columns `t,x,y` for elapsed seconds and planar coordinates in metres. Import a route from Site control and drag the slider to inspect samples. Event logs have a separate format.
5. Under Engineering, inspect the ROS 2 command path, the software model and sensor placement. Open Research to switch between navigation, structure, vision trials and outstanding qualification. Each tab links to the report and exports its table.
6. Team shows the authors, guide and institution from the report. The team page and report include student identifiers. Review them before any public release.
7. Open Ask LEENA on any page. Type a question or allow microphone access, speak and press Stop. Review the transcript and send it. Spoken answers are optional. The Listen control reads any text reply.

## Simulation scope

Each tab runs its own simulation. The browser integrates position and heading in 1/120 second steps and draws on demand. A long frame advances at most 0.1 second. Timings and exported positions follow simulation time. Releasing a control or losing focus clears the drive input. Leaving the tab pauses automatic motion. The controller expires a drive command after 0.3 simulated seconds without renewal.

The guard uses a circular turning envelope against obstacle rectangles with rounded clearance corners. Automatic routing uses a cached visibility graph and Dijkstra search. The planner proposes cargo and a destination. The operator approves each mission before the browser computes and executes motion. Local matching covers common requests if the service is unavailable. The route viewer accepts up to 50,000 samples. Longer sessions are downsampled during capture.

The Three.js scene, site dimensions, synthetic backdrop, virtual roller transfer, speed and movement are illustrative. Telemetry and event timestamps belong to the current simulator session. This demo has no ROS, physical motor or camera connection. It does not reproduce the recorded Isaac Sim results or validate payloads or stopping distances. Use a WebGL 2 browser for 3D. The overhead map is available if graphics initialization fails.

## Configuration

Keep secrets in the ignored `.env.local` beside server.js. Use `.env.example` for variable names. Restart the server after changing settings. Cloud services process recordings for transcription, delivery requests for planning, questions with recent dialogue and selected project excerpts, and reply text for speech. Requests can incur usage costs. The server does not save recordings or conversation history. Common typed questions have a local fallback and spoken replies can fall back to the browser voice.

Run `npm test` with Chrome installed. Tests use a separate loopback server on port 43187 with cloud credentials disabled. They cover phone and desktop navigation, safety stops, return to base, route-file validation, CSV exports and local answers.

Edit page fragments under `views/`, the shared layout in `build.js` and project tables in `data.js`. Run `npm run build` to regenerate all six HTML pages while the server is running. Startup and tests build automatically.

## Hosting on Netlify

Set the Netlify base directory to `apps/leena-jobsite` for a full build from this repository. The included `netlify.toml` selects Node 22, runs npm run build, publishes public/ and bundles netlify/functions/api.mjs. A static upload of public/ alone supports the simulator and basic typed matches. It omits cloud answers, recording transcription and cloud voice.

1. Rotate previously shared credentials and set provider quotas. Add GEMINI_API_KEY and ELEVENLABS_API_KEY in the [Netlify environment settings](https://docs.netlify.com/build/functions/environment-variables/) with access for functions. Keep secrets out of `netlify.toml` and public/. The optional model and voice overrides are listed in .env.example.
2. Deploy a fresh build after changing variables. The function handles same-origin JSON requests to /api/*, with a configured limit of 35 requests per minute per IP and domain. Confirm that the deploy log accepts the rule. A public endpoint still uses provider and hosting quotas.
3. On the HTTPS preview, verify /workspace/ on a phone and laptop. Start a delivery, take control, turn, reverse, try the emergency stop, then release and resume. Check one typed question, a recording, audio playback, and a proposed delivery. The microphone needs permission and HTTPS or localhost.

## Sources

- Adapted from [Start Bootstrap Agency 7.0.12](https://github.com/StartBootstrap/startbootstrap-agency/tree/b2d5d5c6b1396bc5b0e8dd92c693b106cfb7cee1), including its responsive navbar, scrolling behavior, masthead, responsive grid, portfolio and modal structure. Agency and Bootstrap licenses are in public. Custom styling is in public/site.css.
- Local fonts are Anton and Inter. Interface icons are from Lucide. Their licenses are in public.
- Project reference [MAJOR_PROJECT_CODES](https://github.com/Zaidnaz/MAJOR_PROJECT_CODES) at a1d645e. The public report matches the dissertation in the repository root. The drawings and report.json were extracted from it. public/local.js holds the curated answers and knowledge.js builds the project context. Update these together if the report changes.
