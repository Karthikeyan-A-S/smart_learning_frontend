# Circuit Lab student frontend

Open http://127.0.0.1:5175. The top navigation switches between a PDF lesson workspace and standalone PNG/JPEG tracing.

## Start locally

Use the sibling smart-backend service on port 8001. For a fresh backend terminal:

```powershell
cd D:\smart_learning\smart-backend
.\.venv\Scripts\python.exe -B -m uvicorn main:app --host 127.0.0.1 --port 8001
```

The backend reads its own .env for Groq lesson generation. The image endpoint runs without an API key. In a second terminal:

```powershell
cd D:\smart_learning\smart-frontend
npm ci
npm run dev
```

For a production build, use `npm run build` and `npm run preview`. The dev and preview servers proxy /api to the backend. Set BACKEND_URL in .env.local to override the destination. If hosting dist elsewhere, configure this same reverse proxy and preserve the /simulator path. Build preparation copies the existing sibling simulator source into .generated and builds it into public/simulator. All generated frontend files stay inside this project.

## Using the workspace

PDF uploads return a job ID. The page polls the backend and opens the first lesson when ready. The sidebar remembers filenames, job IDs and experiment titles in this browser's local storage. It reloads the lesson and source images from the backend. Clearing browser storage clears the sidebar history.

A ready circuit uses the extracted netlist for its schematic, simulation and Interact handoff. The lesson preview runs the simulator's ngspice transient analysis and shows probe voltage versus time. A matching voltage/time graph caption selects Simulation first. Generic captions, multiple circuits or other quantities select the PDF graph first. Graph selectors allow comparison without assuming that a graph is electrically linked to a particular circuit. Review cases use the PDF figure and graph. Explicit, unambiguous resistor or capacitor assignments such as R1 = 4.7 kΩ in a single-circuit experiment can supply starting values. Unlabelled equipment ratings are not component assignments.

Circuit Image sends the original file to POST /circuits/netlist and displays the source image next to the component table. Interact opens a ready netlist in the bundled simulator. Return to experiment or circuit preview restores the previous view. The uploaded image preview lasts for the current page session.

## Browser verification

With the backend running, build the frontend and run the following. Supply the ID of a completed review-case PDF job with a graph and source circuit (the Expt_1.pdf fixture). Chrome must be installed.

```powershell
npm run build
node scripts/verify.mjs YOUR_COMPLETED_JOB_ID
```

The check reads the saved job and actual PNG artifacts, substitutes the PDF submission response, exercises the ready-circuit graph and simulator with an RC fixture, sends the real vd.png image to the backend, and checks the mobile sidebar.
