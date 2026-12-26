import { chromium } from 'playwright-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'

const server = await preview({ preview: { host: '127.0.0.1', port: 5198 } })
let browser
try {
  browser = await chromium.launch({ channel: 'chrome' })
  const page = await browser.newPage({ reducedMotion: 'reduce', viewport: { width: 1280, height: 800 } })
  page.setDefaultTimeout(6000)
  const errors = []
  page.on('pageerror', e => {
    errors.push(e.message)
    console.log(e.message)
  })
  let user = null
  await page.route('**/api/**', route =>
    route.fulfill({
      json: route.request().url().endsWith('/auth/me')
        ? { user, setup: false }
        : { courses: [], rooms: [], manuals: [], grants: [], models: {} }
    })
  )
  const click = name => page.getByRole('button', { name, exact: true }).click()
  const open = () => page.getByRole('button', { name: /How it works/ }).click()
  const shot = async name => {
    if (process.env.TOUR_SHOTS) await page.screenshot({ path: '../tmp/' + name + '.png' })
  }

  await page.goto('http://127.0.0.1:5198/#about')
  const email = page.locator('input[type=email]').first()
  await email.fill('test@example.org')
  await open()
  await page.getByRole('button', { name: 'Drop sample PDF' }).waitFor()
  await click('Advanced')
  await click('Full screen')
  await page.getByLabel('Exit full screen').waitFor()
  await page.waitForSelector('.tour-hidden')
  await page.mouse.move(630, 790)
  await page.waitForSelector('.tour-wide:not(.tour-hidden)')
  await page.mouse.move(600, 350)
  await page.waitForSelector('.tour-hidden')
  await page.mouse.move(630, 790)
  await page.waitForSelector('.tour-wide:not(.tour-hidden)')
  await shot('intro')
  await click('Exit full screen')
  await click('Play')
  await page.waitForTimeout(250)
  await click('Pause')
  assert.ok(+await page.getByLabel('Scene timeline').inputValue() > 0)

  // Step through all 9 pipeline stages (Scene 1..9)
  const range = page.getByLabel('Scene timeline')
  const setTimeline = async val => {
    await range.evaluate((el, value) => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, value)
      el.dispatchEvent(new Event('input', { bubbles: true }))
    }, val)
  }

  // Scrub Scene 1 into the Flowchart Split view
  await setTimeline(3.8)
  await page.getByText('SPLIT', { exact: true }).waitFor()
  await shot('step0-flowchart')

  for (let i = 1; i <= 8; i++) {
    await click('Next scene')
    await page.getByText(`Scene ${i + 1} of 9`, { exact: true }).waitFor()
    if (i === 1) {
      await setTimeline(11)
      await shot('step1-clean')
      await click('2. Contrast')
      await click('4. Deskew')
      await shot('step1-deskew')
    }
    if (i === 2) {
      await setTimeline(20)
      assert.equal(await page.locator('.story-picture .ocr-box').count(), 4)
      await shot('step2-ocr')
    }
    if (i === 3) {
      await setTimeline(26.5)
      assert.equal(await page.locator('.story-picture .yolo-box').count(), 4)
      await shot('step3-yolo')
    }
    if (i === 4) {
      await setTimeline(34)
      await page.getByText('ORIENTATIONNET V3 · 4 CROPPED COMPONENTS').waitFor()
      await shot('step4-orientation')
    }
    if (i === 5) {
      await setTimeline(41.5)
      assert.equal(await page.locator('.story-picture .pin-anchor').count(), 7)
      await click('Join wires at dot')
      await page.getByText('Junction Dot → 1 Merged Node').waitFor()
      await click('Switch to bridge (unjoined)')
      await page.getByText('Bridge Hop → 2 Separate Nodes').waitFor()
      await shot('step5-wiring')
    }
    if (i === 6) {
      await click('Highlight wires')
      await shot('step6-netlist')
    }
    if (i === 7) {
      await setTimeline(63.5)
      await page.getByText('CONTEXT PIPE (FROM STEP 1)').waitFor()
      await shot('step7-converge')
    }
  }

  const reading = page.locator('.tour-readout strong')
  await reading.waitFor()
  assert.equal(await reading.textContent(), '4.356 mA')
  await shot('live')
  await page.getByLabel('Supply voltage').press('Home')
  assert.equal(await reading.textContent(), '0.000 mA')
  await page.getByLabel('Supply voltage').press('End')
  await page.getByLabel('Resistance').press('End')
  assert.match(await reading.textContent(), /^1\.46/)
  await click('Reset values')
  assert.equal(await reading.textContent(), '4.356 mA')

  await page.setViewportSize({ width: 375, height: 740 })
  await shot('phone')
  assert.ok(await page.locator('.tour-frame').evaluate(n => n.scrollWidth <= n.clientWidth))
  await click('Close walkthrough')
  assert.equal(await email.inputValue(), 'test@example.org')

  await page.route('**/simulation.worker-*.js', route => route.abort(), { times: 1 })
  await open()
  await page.getByRole('tab', { name: /Live Lab/ }).click()
  await click('Solver unavailable · Retry')
  assert.equal(await reading.textContent(), '4.356 mA')
  await click('Close walkthrough')

  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.setViewportSize({ width: 1280, height: 800 })
  for (const [i, palette] of ['violet', 'ocean', 'jade', 'iris', 'lagoon', 'forest', 'plum', 'ruby', 'copper', 'slate'].entries()) {
    user = { id: 1, name: 'Sample', email: 'test@example.org', role: ['student', 'teacher', 'admin'][i % 3], palette }
    await page.evaluate(theme => localStorage.setItem('sl.theme', theme), i % 2 ? 'dark' : 'light')
    await page.reload()
    await page.getByRole('button', { name: /How it works/ }).waitFor()
    if (i === 0) await shot('about-hero-light')
    if (i === 1) await shot('about-hero')
    await open()
    await page.getByRole('button', { name: 'Drop sample PDF' }).waitFor()
    if (i === 1) await shot('upload')
    await page.locator('.drop-source-pdf').dragTo(page.locator('.drop-intake-box'))
    await click('Pause')
    await page.getByRole('tab', { name: /Wire Trace/ }).click()
    await click('Join wires at dot')
    await click('Advanced')
    if (i === 1) await shot('wiring')
    assert.ok(await page.locator('.tour-main').evaluate(n => n.scrollWidth <= n.clientWidth))
    await click('Close walkthrough')
  }
  assert.deepEqual(errors, [])
  console.log('Tour checks passed')
} finally {
  await browser?.close()
  server.httpServer.close()
}
