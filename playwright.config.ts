import { defineConfig, devices } from '@playwright/test';

const production = process.env.CELLY_TEST_PRODUCTION === '1';
const baseURL = production ? 'http://127.0.0.1:4183' : 'http://localhost:5173';

/**
 * Smoke + screenshot harness.
 * Chromium is launched with a fake camera so the tracking pipeline initialises
 * without a physical webcam. Gesture states are driven through `window.__celly`.
 */
export default defineConfig({
  testDir: './tests/e2e',
  // These specs drive the real pipeline: they aim a synthetic hand at a projected organelle,
  // which only resolves once a rendered frame has been produced. On a host with no hardware
  // GL the scene renders in software at ~1.3 fps, so a single aiming cycle costs a second of
  // wall clock. 90 s was too tight for that and made the organelle-selection test flaky; the
  // budget below is what the slowest host actually needs.
  timeout: 180_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL,
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure'
  },
  projects: [
    {
      name: 'chromium',
      testIgnore: ['**/mobileLayout.spec.ts'],
      use: {
        ...devices['Desktop Chrome'],
        // The device preset carries its own 1280x720 viewport; the docs and the specs both
        // assume a roomy 1440x900 desktop, so it has to be set after the spread.
        viewport: { width: 1440, height: 900 },
        launchOptions: {
          args: [
            '--use-fake-device-for-media-stream',
            '--use-fake-ui-for-media-stream',
            '--autoplay-policy=no-user-gesture-required',
            '--enable-unsafe-swiftshader'
          ]
        }
      }
    },
    {
      name: 'phone',
      testMatch: ['**/mobileLayout.spec.ts', '**/pointerControl.spec.ts'],
      use: {
        ...devices['iPhone 13'],
        defaultBrowserType: 'chromium',
        browserName: 'chromium',
        launchOptions: {
          args: [
            '--use-fake-device-for-media-stream',
            '--use-fake-ui-for-media-stream',
            '--autoplay-policy=no-user-gesture-required',
            '--enable-unsafe-swiftshader'
          ]
        }
      }
    },
    {
      name: 'smallPhone',
      testMatch: ['**/mobileLayout.spec.ts'],
      use: {
        ...devices['iPhone SE'],
        defaultBrowserType: 'chromium',
        browserName: 'chromium',
        viewport: { width: 320, height: 568 },
        hasTouch: true,
        isMobile: true,
        launchOptions: {
          args: [
            '--use-fake-device-for-media-stream',
            '--use-fake-ui-for-media-stream',
            '--autoplay-policy=no-user-gesture-required',
            '--enable-unsafe-swiftshader'
          ]
        }
      }
    }
  ],
  webServer: {
    command: production ? 'node scripts/serve-local.mjs' : 'npm run dev',
    env: production ? { CELLY_PORT: '4183' } : {},
    url: baseURL,
    reuseExistingServer: !production,
    timeout: 120_000
  }
});
