# Smart Learning

Smart Learning turns electronics lab manuals into interactive lessons. Teachers review extracted circuits and edit the lesson before students open a working simulation.

[Try the standalone simulator](https://karthikeyan-a-s.github.io/fluxbench/) · [See how diagram recognition works](https://github.com/Karthikeyan-A-S/smart_learning_backend#how-a-diagram-becomes-a-circuit)

## Inside the classroom

These screenshots use sample accounts and a sample lesson on charging a capacitor.

**1. Organize the lab.** Teachers can open the PDF library, manage classrooms and choose a course for an experiment.

![Teacher dashboard with courses, classroom counts and a PDF library shortcut](docs/screenshots/dashboard.png)

**2. Prepare an experiment.** The teacher can edit the question, place the circuit beside instructions and preview the lesson before publishing.

![Lesson editor with the RC circuit, observation prompts and publishing controls](docs/screenshots/editor.png)

**3. Make a prediction.** Students read the prompt and choose **Interact** to test what happens when they double the resistance.

![Student lesson showing the schematic alongside instructions and a prediction prompt](docs/screenshots/student.png)

**4. Check the result.** The graph shows the capacitor reaching 4.97 V after 5 ms. Change R1 from 1 to 2 kΩ in the Inspector and compare the curve at the same time.

![Smart Learning workbench with the resistor selected and the simulated charging curve below](docs/screenshots/simulation.png)

## Local setup

Open http://127.0.0.1:5175. See the [backend setup guide](https://github.com/Karthikeyan-A-S/smart_learning_backend#classroom-application) for first admin setup. For the bundled app run `npm.cmd run build` in frontend, then `.\.venv\Scripts\python.exe serve.py` in backend. Use the split development commands below when editing the UI.

## Classroom flow

1. Admins create a teacher account in People. Students register on the sign-in page. They can use Circuit Image and Simulator without course enrollment.
2. Teachers create a classroom and add students by exact email or register number. Verify the identity with the student before granting access. Email ownership is not verified by the local app.
3. Create a course. Add a manual experiment, or upload to PDF library, review the source circuits and choose Add to course. Import PDF in the course imports all processed sections as drafts.
4. Edit each draft. The editor supports headings, tables, lists, equations and a lab template. Model generation sends course evidence to the selected external provider. Use Student preview before publishing. The optional original PDF setting exposes every page only to full course recipients. Individual experiment grants expose published lessons and selected figures.
5. Under Manage access assign a course or experiment to a classroom or individual. Removing membership leaves independent grants intact. Students interact with copies of published circuits.
6. Verify with `node scripts/test-manual.mjs`, `node scripts/test-crossing.mjs`, `npm.cmd run test:sim` and the backend verify_school.py browser suite.

## Start locally

Use the sibling backend service on port 8015. For a fresh backend terminal:

```powershell
cd D:\smart_learning\backend
.\.venv\Scripts\python.exe -B -m uvicorn main:app --host 127.0.0.1 --port 8015
```

The backend reads its own .env for Gemini or Groq lesson generation. The image endpoint runs without an API key. In a second terminal:

```powershell
cd D:\smart_learning\frontend
npm ci
npm run dev
```

For a production build, use `npm run build` and `npm run preview`. The dev and preview servers proxy /api to the backend. Set BACKEND_URL in .env.local to override the destination. If hosting dist elsewhere, configure this same reverse proxy and preserve the /simulator path. Build preparation copies the existing sibling simulator source into .generated and builds it into public/simulator. All generated frontend files stay inside this project.

## Using the workspace

PDF uploads return a job ID. The page polls the backend and opens the first lesson when ready. The sidebar remembers filenames, job IDs and experiment titles in this browser's local storage. It reloads the lesson and source images from the backend. Clearing browser storage clears the sidebar history.

A ready circuit uses the extracted netlist for its schematic, simulation and Interact handoff. The lesson preview runs the simulator's ngspice transient analysis and shows probe voltage versus time. A matching voltage/time graph caption selects Simulation first. Generic captions, multiple circuits or other quantities select the PDF graph first. Graph selectors allow comparison without assuming that a graph is electrically linked to a particular circuit. Review cases use the PDF figure and graph. Explicit, unambiguous resistor or capacitor assignments such as R1 = 4.7 kΩ in a single-circuit experiment can supply starting values. Unlabelled equipment ratings are not component assignments.

Circuit Image sends the original file to POST /circuits/netlist and displays the source image next to the component table. Interact opens a ready netlist in the bundled simulator. Return to experiment or circuit preview restores the previous view. The uploaded image preview lasts for the current page session.

## Visual review

Choose Review circuit on an image or PDF figure. Select a symbol in the diagram or the component list. Use the inspector to change values, simulator rotation and terminal roles. Reverse terminals or mirror a three-pin device to change its electrical assignments. Rotation alone changes the drawing. Choose Add pin or Move, then click the diagram. Pins on the same numbered net are connected. Moving a marker leaves the net assignment intact. Choose New net to disconnect it. Switch to Edited connections to see the revised wiring. Set the initial component values and select Submit and save. The server runs a transient simulation. If it fails, fix the indicated problem and submit again. On success, Saved circuits lists the new version. Use Edit circuit to change the schematic directly and Save circuit to run the check again. Netlist downloads the saved JSON.

## Diagram workspace

Select a diagram thumbnail or the arrows under the PDF name. Choose Gemini or Groq to generate or replace that section's lesson. Delete lesson clears only the selected lesson. Delete all PDF lessons retains the source document, diagrams and saved circuits. Delete circuit removes all revisions of the selected save after confirmation.

To draw a new wire, click **Connect pins** and select two terminal dots. The editor joins their electrical nets and keeps existing branches. Click the first dot again to deselect it, press Escape to cancel, or use Undo to remove the last change.
