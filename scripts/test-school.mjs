import { preview } from 'vite';
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
if (!process.env.TEST_SETUP) throw Error('Run backend/verify_school.py');
const server = await preview({ preview: { host: '127.0.0.1', port: 0, strictPort: false } });
const origin = 'http://127.0.0.1:' + server.httpServer.address().port;
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const errors = [];
let page;
async function open() {
  page = await browser.newPage({ viewport: { width: 1360, height: 870 } });
  page.setDefaultTimeout(5500);
  page.on('pageerror', (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  await page.goto(origin);
  return page;
}
const click = (name) => page.getByRole('button', { name, exact: true }).first().click();
const link = (name) => page.getByRole('link', { name, exact: true }).first().click();
const fill = (name, text) => page.locator('[name="' + name + '"]').fill(text);
async function auth(name) {
  await fill('email', name + '@example.com');
  await fill('password', 'test-password-123');
}
try {
  const root = await open();
  await fill('code', process.env.TEST_SETUP);
  await fill('name', 'Lab Admin');
  await auth('admin');
  await click('Create account');
  await link('People');
  await click('New account');
  await fill('name', 'Professor');
  await auth('teacher');
  await page.locator('select[name=role]').selectOption('teacher');
  await click('Create account');
  await page.getByRole('dialog').waitFor({ state: 'hidden' });
  assert.equal(await page.getByText('Professor', { exact: true }).count(), 0);
  await page.getByLabel('Search people').fill('prof');
  await page.getByText('Professor', { exact: true }).waitFor();
  const student = await open();
  await click('Student or teacher? Create an account');
  await fill('name', 'Student One');
  await fill('registration', 'ECE1001');
  await auth('student');
  await click('Create account');
  await page.getByText('Your courses will appear here').waitFor();
  await click('Edit profile');
  assert.equal(await page.locator('.palette-options input').count(), 10);
  for (const key of ['iris','lagoon','forest','plum','ruby','copper','slate','jade','violet']) {
    await page.locator('.palette-options input[value='+key+']').check();
    await page.locator('html[data-palette='+key+']').waitFor();
  }
  await page.getByLabel('Ruby', {exact:true}).check();
  await page.keyboard.press('Escape');
  await page.locator('html[data-palette=violet]').waitFor();
  await click('Edit profile');
  await page.getByLabel('Ocean', {exact:true}).check();
  await page.screenshot({path:'../tmp/profile-palette.png'});
  await click('Save profile');
  await page.getByRole('dialog').waitFor({state:'hidden'});
  await page.reload();
  await page.locator('html[data-palette=ocean]').waitFor();
  const teacher = await open();
  await auth('teacher');
  await click('Sign in');
  await link('Classrooms');
  await click('New classroom');
  await fill('name', 'ECE A');
  await click('Create classroom');
  await click('Add student');
  await page.getByRole('dialog').getByLabel('Search people').fill('ECE1001');
  await page.getByRole('dialog').getByText('Student One', { exact: true }).click();
  await click('Enroll student');
  await page.getByRole('dialog').waitFor({ state: 'hidden' });
  await page.getByText('Student One').waitFor();
  await page.getByText(/Class ID CL-/).waitFor();
  await link('My courses');
  await click('New course');
  await fill('name', 'Electronic Devices Lab');
  await page.getByRole('dialog').getByText('Create course', { exact: true }).click();
  await link('Manage access');
  await click('Assign classroom');
  await page.locator('[name=room]').selectOption({ index: 1 });
  await click('Grant access');
  await page.getByText('Revoke').waitFor();
  await page.locator('.sl-back').click();
  await click('New experiment');
  await fill('title', 'Charging a capacitor in an RC circuit');
  await click('Create draft');
  await page.locator('.tiptap').fill('Measure the voltage across the diode.');
  await page.getByLabel('Section heading').fill('Aim');
  async function dragHandle(handle, dx, dy) {
    await handle.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(250);
    const box = await handle.boundingBox();
    const x = box.x + box.width / 2,
      y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 6 });
    await page.mouse.up();
    await page.waitForTimeout(150);
  }
  const boardWidth = (await page.locator('.board').boundingBox()).width;
  await dragHandle(page.getByLabel('Resize right edge'), -boardWidth / 2, 40);
  assert.equal(await page.locator('.tile').evaluate((el) => el.style.gridColumnEnd), 'span 6');
  await dragHandle(page.getByLabel('Move section'), boardWidth / 2, 0);
  assert.equal(await page.locator('.tile').evaluate((el) => el.style.gridColumnStart), '7');

  const tile = page.locator('.tile');
  await dragHandle(page.getByLabel('Resize left edge'), -boardWidth / 6, 0);
  assert.equal(await tile.evaluate((el) => el.style.gridColumnStart), '5');
  const before = (await tile.boundingBox()).height;
  await dragHandle(page.getByLabel('Resize bottom edge'), 0, 80);
  assert((await tile.boundingBox()).height > before + 65);
  await dragHandle(page.getByLabel('Resize top edge'), 0, 32);
  assert((await tile.boundingBox()).height < before + 60);
  await click('Add section');
  await page.waitForFunction(() => document.activeElement === [...document.querySelectorAll('.tiptap')].at(-1));
  await page.getByLabel('Section heading').last().fill('Procedure');
  await page.locator('.tiptap').last().fill('Connect the voltmeter.');
  await page.getByLabel('Font size').last().selectOption('20');
  await page.getByTitle('Move up', { exact: true }).last().click();
  await page.getByLabel('Box color').selectOption('#edf9f2');
  await page.getByLabel('Text color').selectOption('#145943');
  if (process.env.TEST_CIRCUIT) {
    await click('Insert');
    await page.getByLabel('Upload circuit image', { exact: true }).setInputFiles(process.env.TEST_CIRCUIT);
    await page.getByRole('button', { name: 'Review circuit', exact: true }).waitFor({ timeout: 90000 });
    await click('Review circuit');
    const review = page.locator('.review-dialog[open]');
    await review.locator('.review-canvas').waitFor();
    await page.waitForTimeout(400);
    await page.screenshot({ path: '../tmp/course-review.png' });
    await review.getByText('Pins & wiring', { exact: true }).waitFor();
    await review.getByText('Submit and save', { exact: true }).click();

    await review.waitFor({ state: 'hidden', timeout: 10000 });
    await page.getByRole('button', { name: 'Interact', exact: true }).waitFor();
    await page.reload();
    await click('Review circuit');
    await review.locator('.review-canvas').waitFor();
    await click('Close review');

    await click('Home');
  }
  const saved = page.waitForResponse(r => r.request().method() === 'PUT' && r.url().includes('/school/experiments/'));
  await click('Save draft');
  assert((await saved).ok());
  await page.reload();
  await page.getByLabel('Section heading').first().waitFor();
  assert.equal(await page.getByLabel('Section heading').first().inputValue(), 'Procedure');
  assert.equal(await page.getByLabel('Box color').inputValue(), '#edf9f2');
  assert.equal(await page.getByLabel('Text color').inputValue(), '#145943');
  await page.screenshot({ path: '../tmp/manual-builder.png', fullPage: true });
  await student.reload();
  await student.getByText('Your courses will appear here').waitFor();
  teacher.on('dialog', (d) => d.accept());
  await click('Publish');
  await page.getByText('Published', { exact: true }).waitFor();
  await link('Dashboard');
  await page.locator('.sl-card').waitFor();
  assert.equal(await page.locator('.sl-stats a').count(), 4);
  const divider = page.getByRole('separator', { name: 'Resize sidebar' });
  const sidebarWidth = async () => Math.round((await page.locator('.sl-side').boundingBox()).width);
  const initial = await sidebarWidth();
  assert.equal(await divider.evaluate(el => getComputedStyle(el,'::before').opacity), '0');
  await divider.hover();
  await page.waitForFunction(() => getComputedStyle(document.querySelector('.sidebar-divider'),'::before').opacity === '0.88');
  await dragHandle(divider, 66, 0);
  assert.equal(await sidebarWidth(), initial + 66);
  await divider.press('ArrowLeft');
  assert.equal(await sidebarWidth(), initial + 58);
  await click('Collapse sidebar');
  assert(await divider.isHidden());
  await click('Expand sidebar');
  assert.equal(await sidebarWidth(), initial + 58);
  await page.reload();
  await divider.waitFor();
  assert.equal(await sidebarWidth(), initial + 58);
  await page.screenshot({ path: '../tmp/teacher-home.png' });
  await divider.dblclick();
  assert.equal(await sidebarWidth(), initial);
  await page.setViewportSize({ width: 390, height: 844 });
  assert(await divider.isHidden());
  await page.setViewportSize({ width: 1360, height: 870 });
  assert(
    await page
      .locator('.sl-welcome .signal-flow')
      .first()
      .evaluate((el) => el.getAnimations().length > 0),
  );
  await page.emulateMedia({ reducedMotion: 'reduce' });
  assert(
    await page
      .locator('.sl-welcome .signal-flow')
      .first()
      .evaluate((el) => el.getAnimations().length === 0),
  );
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await click('Switch to dark mode');
  await page.reload();
  await page.locator('.sl-card').waitFor();
  assert.equal(
    await page.locator('.sl-app').evaluate((el) => getComputedStyle(el).backgroundColor),
    'rgb(0, 0, 0)',
  );
  await page.screenshot({ path: '../tmp/dark-dashboard.png' });
  await click('Switch to light mode');

  await link('PDF library');
  await page.getByLabel('Import lessons').selectOption('none');
  await page.getByLabel('Upload PDF', { exact: true }).setInputFiles('../experiment pdfs/Expt_7.pdf');
  await page.getByText('Add to course', { exact: true }).waitFor({ timeout: 25000 });
  await link('Add to course');
  await click('Electronic Devices Lab');
  await page.getByText('Open original PDF').waitFor();
  page = student;
  await page.reload();
  await page.locator('.sl-card').click();
  await page.locator('.sl-grow').first().click();
  await page.getByText('Measure the voltage across the diode.').waitFor();
  assert.equal(await page.getByRole('button', { name: 'Review circuit' }).count(), 0);
  if (process.env.TEST_CIRCUIT) await page.getByRole('button', { name: 'Interact', exact: true }).waitFor();
  assert.equal(
    await page
      .locator('.block-body')
      .first()
      .evaluate((el) => getComputedStyle(el).backgroundColor),
    'rgb(237, 249, 242)',
  );
  assert.equal(
    await page
      .locator('.block-body .tiptap p')
      .first()
      .evaluate((el) => getComputedStyle(el).color),
    'rgb(20, 89, 67)',
  );
  assert.equal(await page.locator('.tiptap').first().getAttribute('contenteditable'), 'false');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: '../tmp/student-reader.png' });
  assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
  const baseNet = {
    version: 1,
    name: 'RC response',
    parts: [
      { id: 'V1', k: 'V', x: 190, y: 150, value: 5, rotation: 0 },
      { id: 'R1', k: 'R', x: 330, y: 80, value: 1000, rotation: 0 },
      { id: 'C1', k: 'C', x: 470, y: 150, value: 1e-6, rotation: 0 },
      { id: 'G1', k: 'G', x: 330, y: 230, value: 0, rotation: 0 },
    ],
    wires: [
      ['V1.a', 'R1.a'],
      ['R1.b', 'C1.a'],
      ['C1.b', 'G1.a'],
      ['V1.b', 'G1.a'],
    ],
    probe: 'C1.a',
    duration: 0.005,
  };

  const fixture = (route) =>
    route.fulfill({
      json: {
        title: 'Charging a capacitor in an RC circuit',
        content: {
          text: [
            'How quickly does a capacitor charge?',
            'A resistor limits the current that flows into the capacitor. The voltage rises as charge builds up.',
            'Run the simulation. Double the resistance and compare both voltage curves.',
            'Read the time it takes the voltage to reach 63% of its final value.',
            'The time constant is the product of resistance and capacitance.',
            'What happens if you double the capacitance instead?',
            'RC circuits can control timing in a camera flash.',
          ].join('\n\n'),
        },
        figures: [{ id: 'f1', kind: 'circuit', page: 1, image_url: '/figure', netlist: baseNet }],
      },
    });
  const studentUrl = page.url();
  page = teacher;
  await page.route('**/api/school/experiments/*', fixture);
  await page.goto(studentUrl);
  await page.reload();
  await page.locator('.tabpanel svg').first().waitFor();
  const geometry = async () =>
    page.locator('.block-body').evaluateAll((items) =>
      items.map((el) => {
        const r = el.getBoundingClientRect(),
          parent = el.closest('.board').getBoundingClientRect();
        return [r.x - parent.x, r.y - parent.y, r.width, r.height];
      }),
    );
  await page.waitForTimeout(300);
  const layout = await geometry();
  assert(
    await page
      .locator('.study-intro')
      .evaluate(
        (el) =>
          el.querySelector('.tiptap').clientWidth >=
          el.clientWidth - 2 * parseFloat(getComputedStyle(el).paddingLeft) - 2,
      ),
  );
  await click('Switch to dark mode');
  await page.waitForTimeout(300);
  for (const target of ['.diagram', '.tabpanel']) {
    assert.equal(
      await page
        .locator(target)
        .first()
        .evaluate((el) => getComputedStyle(el).backgroundColor),
      'rgb(8, 12, 17)',
    );
  }
  await page.screenshot({ path: '../tmp/dark-editor.png' });
  async function aligned() {
    const controls = await page
      .locator('.ribbon-row button:visible,.ribbon-row input:visible,.ribbon-row select:visible')
      .evaluateAll((els) =>
        els.map((el) => {
          const r = el.getBoundingClientRect();
          return [r.y, r.height];
        }),
      );
    assert(
      controls.every(([y, h]) => y === controls[0][0] && h === 36),
      JSON.stringify(controls),
    );
  }
  await aligned();
  await click('Switch to light mode');
  await click('Insert');
  await aligned();
  await page.screenshot({ path: '../tmp/insert-editor.png' });
  await click('Home');

  await page.screenshot({ path: '../tmp/lesson-ribbon.png' });
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  assert(Math.abs((await page.locator('.lesson-ribbon').boundingBox()).y) < 2);
  await click('Minimize ribbon');
  assert.equal(await page.locator('.ribbon-row').count(), 0);
  await click('Expand ribbon');
  await click('Student preview');
  await page.waitForTimeout(250);
  assert.deepEqual(await geometry(), layout);
  page = student;
  await page.route('**/api/school/experiments/*', fixture);
  await page.reload();
  await page.locator('.study-intro').waitFor();
  await page.getByText('Try it', { exact: true }).waitFor();
  assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.locator('.tabpanel svg').first().waitFor();
  await page.waitForTimeout(200);
  assert(
    await page.locator('.block-body').evaluateAll((items) => {
      const boxes = items.map((item) => item.getBoundingClientRect());
      return boxes.every((a, i) =>
        boxes
          .slice(i + 1)
          .every((b) => a.bottom <= b.top || b.bottom <= a.top || a.right <= b.left || b.right <= a.left),
      );
    }),
  );
  await page.screenshot({ path: '../tmp/lesson-study.png', fullPage: true });
  await click('Interact');
  const frame = page.locator('.sl-simulation iframe');
  await frame.waitFor();
  const bounds = await frame.boundingBox();
  assert(bounds.width >= 1438 && bounds.height > 880, JSON.stringify(bounds));
  async function checkWorkbench(role) {
    const bench = page.frameLocator('iframe');
    await bench.getByText('Workbench', { exact: true }).waitFor();
    assert.equal(await bench.locator('.workspace-role').count(), 0);
    assert.equal(await page.locator('.sl-bar small').count(), 0);
    assert.equal(await page.locator('.profile-name small').textContent(), role);
    await bench.getByRole('button', { name: 'Full screen', exact: true }).click();
    await bench.getByRole('button', { name: 'Exit full screen' }).waitFor();
    await page.waitForFunction(
      () =>
        document.fullscreenElement === document.querySelector('iframe') ||
        document.querySelector('iframe[data-expanded]'),
    );
    await bench.getByRole('button', { name: 'Exit full screen' }).click();
    await bench.getByRole('button', { name: 'Full screen', exact: true }).waitFor();
  }
  await checkWorkbench('student');
  await click('Return to lesson');
  await page.setViewportSize({ width: 390, height: 844 });
  await click('Open menu');
  await link('Circuit Image');
  await page.getByText('Upload circuit images').waitFor();
  await click('Open menu');
  await link('Simulator');
  await checkWorkbench('student');
  await page.setViewportSize({ width: 1600, height: 1100 });
  await click('Switch to dark mode');
  const workbench = page.frameLocator('iframe');
  await workbench.locator('html[data-theme=dark]').waitFor();
  assert.equal(await workbench.locator('html').evaluate(el=>el.style.getPropertyValue('--brand')), '#1375ba');
  await workbench.locator('.chart').waitFor();
  assert.equal(await workbench.locator('.panelhead h2').first().evaluate(el => getComputedStyle(el).color), 'rgb(139, 202, 255)');
  await page.waitForTimeout(500);
  for (const selector of ['.canvas', '.chart', '.toolstrip']) {
    const color = await workbench
      .locator(selector)
      .first()
      .evaluate((el) => getComputedStyle(el).backgroundColor);
    assert(parseInt(color.split('(')[1]) < 50, color);
  }
  await page.screenshot({ path: '../tmp/workbench-dark.png' });
  await workbench.getByRole('button', { name: 'Full screen', exact: true }).click();
  await workbench.getByRole('button', { name: 'Exit full screen' }).waitFor();
  await page.waitForTimeout(300);
  await page.screenshot({ path: '../tmp/workbench-full.png' });
  await workbench.getByRole('button', { name: 'Exit full screen' }).click();
  for (const [user, role] of [
    [root, 'admin'],
    [teacher, 'teacher'],
  ]) {
    page = user;
    await link('Simulator');
    await checkWorkbench(role);
  }
  assert.deepEqual(errors, []);
  console.log(
    'All three roles, enrollment, sharing, draft isolation, publishing, worksheet upload, mobile lesson and existing tools passed.',
  );
} catch (e) {
  console.log(page.url(), (await page.locator('body').innerText()).slice(0, 850));
  throw e;
} finally {
  await browser.close();
  server.httpServer.close();
}
