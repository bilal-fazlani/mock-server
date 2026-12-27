// Regenerates the dashboard screenshots in docs/site/docs/assets/screenshots/.
//
// From the repository root, after `npm run build`:
//
//   node docs/site/screenshots/capture.mjs            # every shot
//   node docs/site/screenshots/capture.mjs logs-list  # only the shots named
//
// It boots the built server on the default ports (3000 for the dashboard, 4001
// for the example system; stop anything else on them first) against a copy of
// catalog/ with catalog-overlay/ laid on top, which adds the tutorial's Wallet
// Balance endpoint. It seeds profiles, a global pick and some traffic through
// the real API and system port, then shoots each page in the light and the dark
// theme and writes <name>-light.webp and <name>-dark.webp.
//
// The home page's shot comes from a second server, started after the first, on
// home-catalog/: the payments example that page shows (port 4101).
//
// Set MONGODB_CONNECTION_STRING to use your own MongoDB (a fresh database is
// used and left behind); otherwise the server starts its embedded one. Needs
// Playwright with Chromium (`npm i --no-save playwright && npx playwright
// install chromium`).
//
// Shots are framed as a browser window by the guide's stylesheet, not here: see
// "Screenshots" in docs/site/DESIGN.md.

import { spawn } from 'node:child_process'
import { cpSync, existsSync, mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const { chromium } = createRequire(import.meta.url)('playwright')

const here = dirname(fileURLToPath(import.meta.url))
const repo = resolve(here, '../../..')
const out = resolve(here, '../docs/assets/screenshots')
const ADMIN = 'http://localhost:3000'
const SYSTEM = 'http://localhost:4001'
const PAYMENTS = 'http://localhost:4101'

// Wide enough for the dashboard's desktop layout, narrow enough that its text
// stays legible once the guide scales the shot down to its content column.
const VIEWPORT = { width: 960, height: 680 }

// ---------------------------------------------------------------- server

function startServer(catalogs) {
  const standalone = join(repo, '.next/standalone')
  cpSync(join(repo, '.next/static'), join(standalone, '.next/static'), { recursive: true })
  cpSync(join(repo, 'public'), join(standalone, 'public'), { recursive: true })

  // The server runs from a scratch directory holding ./catalog, so the
  // Environment page shows the default PORT and CATALOG_PATH a reader would see,
  // under /tmp rather than macOS's long per-user temp directory.
  const workdir = mkdtempSync(join(existsSync('/tmp') ? '/tmp' : tmpdir(), 'mock-server-shots-'))
  const catalog = join(workdir, 'catalog')
  for (const from of catalogs) cpSync(from, catalog, { recursive: true })

  const env = {
    ...process.env,
    MONGODB_DB: `docsScreenshots${Date.now()}`,
    MOCK_ENVIRONMENT_NAME: 'local',
    HELLO_SYSTEM_URL: 'http://localhost:9999',
    PAYMENTS_API_URL: 'http://localhost:9999',
    MOCK_CONSOLE_LOG_LEVEL: 'error',
  }
  delete env.PORT
  delete env.CATALOG_PATH
  const server = spawn(process.execPath, [join(standalone, 'serve.cjs')], {
    cwd: workdir,
    env,
    stdio: ['ignore', 'inherit', 'inherit'],
  })
  return { server, workdir }
}

async function waitForHealth(server) {
  let exited = false
  server.once('exit', () => (exited = true))
  for (let i = 0; i < 120 && !exited; i++) {
    try {
      const res = await fetch(`${ADMIN}/api/health`)
      if (res.ok && (await res.json()).mongo === 'up') return
    } catch {
      // not listening yet
    }
    await new Promise((r) => setTimeout(r, 500))
  }
  throw new Error('server did not become healthy on :3000')
}

// ---------------------------------------------------------------- seed

async function call(method, url, body) {
  const res = await fetch(url, {
    method,
    headers: body === undefined ? {} : { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (url.startsWith(ADMIN) && !res.ok) {
    throw new Error(`${method} ${url} → ${res.status} ${await res.text()}`)
  }
  return res
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function seed() {
  const profiles = [
    ['qa-regression', 'QA regression suite', { hello_world: 'failure' }, false],
    ['customer-107', 'Bronze tier', { customer_status: 'frozen' }, false],
    ['customer-102', 'Silver tier', {}, false],
    ['agent-run-42', undefined, { create_order: 'real' }, '2h'],
    ['ci-checkout-17', 'Checkout pipeline', { hello_world: ['failure', 'default'] }, '1d'],
    ['customer-101', 'Gold tier', { wallet_balance: 'insufficient' }, false],
    [
      'customer-123',
      'Frozen account, flaky greeting',
      {
        customer_status: 'frozen',
        hello_world: ['failure', 'failure', 'default'],
        wallet_balance: 'insufficient',
      },
      false,
    ],
  ]
  for (const [id, displayName, endpointScenarios, ttl] of profiles) {
    await call('PUT', `${ADMIN}/api/profiles/${id}`, { displayName, endpointScenarios, ttl })
    await sleep(40)
  }
  await call('PUT', `${ADMIN}/api/global-mocks/hello-system/account_balance`, { scenario: 'dynamic' })

  const traffic = [
    ['GET', '/customers/customer-456/status'],
    ['POST', '/orders', { customerId: 'customer-123', orderId: 'ord-42' }],
    ['POST', '/accounts/balance', {}],
    ['POST', '/hello/world', { customerId: 'customer-102' }],
    ['GET', '/customers/customer-107/status'],
    ['POST', '/accounts/balance', {}],
    ['POST', '/hello/world', { name: 'no customer id' }],
    ['GET', '/payments/pay-9/refunds'],
    ['POST', '/accounts/balance', {}],
    ['POST', '/wallet/balance', { customerId: 'customer-101' }],
    ['GET', '/customers/customer-123/status'],
    ['POST', '/hello/world', { customerId: 'customer-123' }],
    ['POST', '/hello/world', { customerId: 'customer-123' }],
    ['POST', '/wallet/balance', { customerId: 'customer-123' }],
  ]
  for (const [method, path, body] of traffic) {
    await call(method, `${SYSTEM}${path}`, body)
    await sleep(60)
  }
}

async function seedHome() {
  const profiles = [
    ['customer-789', 'Gateway down', { authorise_card: 'timeout' }],
    ['customer-456', 'Declined card', { authorise_card: 'declined' }],
    ['customer-123', 'Happy path', {}],
  ]
  for (const [id, displayName, endpointScenarios] of profiles) {
    await call('PUT', `${ADMIN}/api/profiles/${id}`, { displayName, endpointScenarios, ttl: false })
  }
  const traffic = [
    ['POST', '/payments/refund', 'customer-123'],
    ['POST', '/payments/authorise', 'customer-456'],
    ['GET', '/payments/pay-9/disputes'],
    ['POST', '/payments/authorise', 'customer-123'],
    ['POST', '/payments/refund', 'customer-456'],
    ['POST', '/payments/authorise', 'customer-789'],
    ['POST', '/payments/authorise', 'customer-456'],
    ['GET', '/customers/customer-456/payments'],
    ['POST', '/payments/authorise', 'customer-123'],
  ]
  for (const [method, path, customerId] of traffic) {
    await call(method, `${PAYMENTS}${path}`, customerId && { customerId })
    await sleep(60)
  }
}

// ---------------------------------------------------------------- shots

// Each shot loads `path`, runs `prepare`, then captures either the viewport
// (`fullPage: true` for the whole page) or, with `clip`, the box around the
// elements it returns, padded by `pad` CSS pixels (`padTop` above, when set).
const shots = [
  {
    name: 'profiles-list',
    path: '/',
  },
  {
    name: 'profile-editor',
    path: '/profiles/customer-123',
    async prepare(page) {
      return [cardFor(page, '/customers/{customerId}/status')]
    },
    pad: 20,
    fromTop: true,
    fullWidth: true,
  },
  {
    name: 'scenario-hover-card',
    path: '/profiles/customer-123',
    async prepare(page) {
      const endpoint = cardFor(page, '/customers/{customerId}/status')
      await centre(endpoint)
      await chipFor(endpoint, 'Frozen').hover()
      const hoverCard = page.locator('[data-slot="hover-card-content"]')
      await hoverCard.getByText('View full response →').waitFor()
      return [endpoint, hoverCard]
    },
    pad: 12,
  },
  {
    name: 'scenario-sequence',
    path: '/profiles/customer-123',
    async prepare(page) {
      const card = cardFor(page, '/hello/world')
      await centre(card)
      return [card]
    },
    pad: 10,
  },
  {
    name: 'create-several',
    path: '/profiles/new',
    async prepare(page) {
      await page.getByRole('button', { name: 'Create several' }).click()
      const ids = page.getByRole('textbox').first()
      await ids.fill('customer-101\ncustomer-102\ncustomer-103\ncustomer-104\ncustomer-103')
      await page.getByRole('radiogroup', { name: 'Existing profiles' }).waitFor()
      return [ids.locator('xpath=ancestor::section[1]')]
    },
    pad: 20,
    fromTop: true,
    fullWidth: true,
  },
  {
    name: 'first-mock-profile',
    path: '/profiles/new',
    async prepare(page) {
      await page.getByRole('textbox').first().fill('customer-123')
      const card = cardFor(page, '/wallet/balance')
      // Picked without the pointer or focus, either of which opens the chip's hover card.
      await chipFor(card, 'Insufficient funds')
        .locator('input')
        .evaluate((input) => input.click())
      await centre(card)
      return [card]
    },
    pad: 10,
  },
  {
    name: 'global-mocks',
    path: '/global-mocks',
  },
  {
    name: 'resolver-hover-card',
    path: '/global-mocks',
    async prepare(page) {
      const endpoint = cardFor(page, '/accounts/balance')
      await centre(endpoint)
      await chipFor(endpoint, /dynamic/i).hover()
      const hoverCard = page.locator('[data-slot="hover-card-content"]')
      await hoverCard.getByText('View resolver code →').waitFor()
      return [endpoint, hoverCard]
    },
    pad: 12,
    padTop: 0,
  },
  {
    name: 'catalog-systems',
    path: '/catalog',
  },
  {
    name: 'catalog-endpoint',
    path: '/catalog/hello-system/hello_world',
  },
  {
    name: 'logs-list',
    path: '/logs',
    async prepare(page) {
      await page.getByText('Wallet Balance').first().waitFor()
    },
  },
  {
    name: 'logs-entry',
    path: '/logs?q=endpoint:wallet_balance profile:customer-123',
    async prepare(page) {
      await page.getByRole('button', { name: 'Open the entry' }).first().click()
      await page.locator('main [data-slot="table-detail"]').first().waitFor()
    },
    fullPage: true,
  },
  {
    name: 'logs-search',
    path: '/logs',
    async prepare(page) {
      const box = page.getByRole('searchbox', { name: 'Search logs' })
      await box.click()
      await box.pressSequentially('endpoint:', { delay: 20 })
      await page.getByRole('option').first().waitFor()
    },
  },
  {
    name: 'environment',
    path: '/environment',
  },
]

const homeShots = [
  {
    name: 'home-logs',
    path: '/logs',
    viewport: { width: 1100, height: 640 },
    async prepare(page) {
      await page.getByText('Authorise card').first().waitFor()
    },
  },
]

// The scenario chip whose label reads `name`, inside `scope` (a page or a card).
function chipFor(scope, name) {
  return scope.locator('label').filter({ hasText: name }).first()
}

// Scrolls an element to the middle of the viewport, clear of the sticky header.
async function centre(locator) {
  await locator.evaluate((el) => el.scrollIntoView({ block: 'center' }))
}

function cardFor(page, path) {
  return page
    .getByText(path, { exact: true })
    .first()
    .locator('xpath=ancestor::*[@data-slot="endpoint-block"][1]')
}

async function union(locators, pad, viewport, { fromTop, fullWidth, padTop } = {}) {
  const boxes = []
  for (const l of locators) {
    const b = await l.boundingBox()
    if (b) boxes.push(b)
  }
  if (!boxes.length) throw new Error('nothing to clip to')
  let x = Math.max(0, Math.min(...boxes.map((b) => b.x)) - pad)
  let y = Math.max(0, Math.min(...boxes.map((b) => b.y)) - (padTop ?? pad))
  let right = Math.min(viewport.width, Math.max(...boxes.map((b) => b.x + b.width)) + pad)
  const bottom = Math.max(...boxes.map((b) => b.y + b.height)) + pad
  if (fromTop) y = 0
  if (fullWidth) {
    x = 0
    right = viewport.width
  }
  return { x, y, width: right - x, height: bottom - y }
}

// The viewport, cut off below the page's content when that ends higher up.
async function trimmed(page, viewport) {
  const bottom = await page.evaluate(() => {
    const main = document.querySelector('main') ?? document.body
    let max = 0
    for (const el of main.querySelectorAll('*')) {
      const r = el.getBoundingClientRect()
      if (r.height > 0 && r.width > 0) max = Math.max(max, r.bottom)
    }
    return max
  })
  return { x: 0, y: 0, width: viewport.width, height: Math.min(viewport.height, Math.ceil(bottom) + 32) }
}

// Chromium encodes WebP itself, so no image library is needed.
async function toWebp(page, png) {
  const dataUrl = await page.evaluate(async (b64) => {
    const img = new Image()
    img.src = `data:image/png;base64,${b64}`
    await img.decode()
    const canvas = document.createElement('canvas')
    canvas.width = img.naturalWidth
    canvas.height = img.naturalHeight
    canvas.getContext('2d').drawImage(img, 0, 0)
    return canvas.toDataURL('image/webp', 0.86)
  }, png.toString('base64'))
  return Buffer.from(dataUrl.split(',')[1], 'base64')
}

async function capture(shots) {
  mkdirSync(out, { recursive: true })
  const browser = await chromium.launch()
  try {
    for (const theme of ['light', 'dark']) {
      const context = await browser.newContext({
        viewport: VIEWPORT,
        deviceScaleFactor: 2,
        colorScheme: theme,
        timezoneId: 'UTC',
        locale: 'en-US',
        reducedMotion: 'reduce',
      })
      const page = await context.newPage()
      const encoder = await context.newPage()
      for (const shot of shots) {
        const viewport = shot.viewport ?? VIEWPORT
        await page.setViewportSize(viewport)
        await page.goto(`${ADMIN}${shot.path}`, { waitUntil: 'networkidle' })
        await page.mouse.move(0, 0)
        const targets = shot.prepare ? await shot.prepare(page) : undefined
        await page.evaluate(() => document.fonts.ready)
        await sleep(400)
        const clip =
          shot.pad !== undefined && targets
            ? await union(targets, shot.pad, viewport, shot)
            : shot.fullPage
              ? undefined
              : await trimmed(page, viewport)
        const png = await page.screenshot({
          clip,
          fullPage: !clip && shot.fullPage,
          animations: 'disabled',
          caret: 'hide',
        })
        const file = join(out, `${shot.name}-${theme}.webp`)
        writeFileSync(file, await toWebp(encoder, png))
        console.log(`wrote ${file}`)
      }
      await context.close()
    }
  } finally {
    await browser.close()
  }
}

// ---------------------------------------------------------------- main

const only = process.argv.slice(2)
const runs = [
  { catalogs: [join(repo, 'catalog'), join(here, 'catalog-overlay')], seed, shots },
  { catalogs: [join(here, 'home-catalog')], seed: seedHome, shots: homeShots },
]
for (const run of runs) {
  const wanted = run.shots.filter((shot) => !only.length || only.includes(shot.name))
  if (!wanted.length) continue
  const { server, workdir } = startServer(run.catalogs)
  const stopped = new Promise((r) => server.once('exit', r))
  try {
    await waitForHealth(server)
    await run.seed()
    await capture(wanted)
  } finally {
    server.kill('SIGTERM')
    await stopped
    rmSync(workdir, { recursive: true, force: true })
  }
}
