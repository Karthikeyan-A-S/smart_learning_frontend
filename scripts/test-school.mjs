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
  await page.getByText('Professor', { exact: true }).waitFor();
  const student = await open();
  await click('New student? Create an account');
  await fill('name', 'Student One');
  await auth('student');
  await click('Create account');
  await page.getByText('Your courses will appear here').waitFor();
  const teacher = await open();
  await auth('teacher');
  await click('Sign in');
  await link('Classrooms');
  await click('New classroom');
  await fill('name', 'ECE A');
  await click('Create classroom');
  await click('Add student');
  await fill('name', 'student@example.com');
  await click('Enroll student');
  await page.getByText('Student One').waitFor();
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
  await fill('title', 'Zener regulation');
  await click('Create draft');
  await page.locator('.tiptap').fill('Measure the voltage across the diode.');
  await click('Save draft');
  await page.getByText('Draft', { exact: true }).waitFor();
  await student.reload();
  await student.getByText('Your courses will appear here').waitFor();
  teacher.on('dialog', (d) => d.accept());
  await click('Publish');
  await page.getByText('Published', { exact: true }).waitFor();
  await link('Dashboard');
  await page.locator('.sl-card').waitFor();
  await page.screenshot({ path: '../tmp/teacher-home.png' });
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
  assert.equal(await page.locator('.tiptap').getAttribute('contenteditable'), 'false');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: '../tmp/student-reader.png' });
  assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
  await click('Open menu');
  await link('Circuit Image');
  await page.getByText('Upload circuit images').waitFor();
  await click('Open menu');
  await link('Simulator');
  await page.frameLocator('iframe').locator('#root').waitFor();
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
