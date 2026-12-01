import { expect, test } from '@playwright/test';

test.skip(process.env.CELLY_TEST_PRODUCTION !== '1', 'Requires the built loopback server.');
test.use({ viewport: { width: 800, height: 600 }, trace: 'off' });

test('cold-starts local inference and renders the aligned hologram without external requests', async ({
  page, context, baseURL
}, testInfo) => {
  const origin = new URL(baseURL!).origin;
  const remote: string[] = [];
  const errors: string[] = [];
  const assets = new Set<string>();
  await context.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.origin === origin) return route.continue();
    remote.push(url.href);
    return route.abort();
  });
  context.on('response', (response) => {
    if (response.ok()) assets.add(new URL(response.url()).pathname);
  });
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error' && /shader|webglprogram/i.test(message.text())) errors.push(message.text());
  });

  const response = await page.goto('/?tracker=cpu', { waitUntil: 'domcontentloaded' });
  expect(await response?.headerValue('x-celly-offline')).toBe('1');
  expect(await page.evaluate(() => window.crossOriginIsolated && window.isSecureContext)).toBe(true);
  await page.locator('[data-celly="choose"][data-mode="hands"]').click();
  await page.locator('[data-celly="enable"]').click();
  await expect.poll(async () => {
    const { tracking, inferenceMs, detail } = await page.evaluate(() => window.__celly!.trackingState());
    return tracking === 'cpu' && inferenceMs > 0 ? 'inference ran' : `${tracking}: ${detail}`;
  }, { timeout: 80_000, intervals: [2_300] }).toBe('inference ran');
  await page.locator('[data-celly="next"]').click();
  await page.locator('[data-celly="enter"]').click();
  await page.locator('[data-tour="skip"]').click();
  await expect(page.locator('.page-lab')).toBeVisible();

  expect(assets.has('/models/hand_landmarker.task')).toBe(true);
  expect([...assets].some((path) => /^\/mediapipe-wasm\/.*\.wasm$/.test(path))).toBe(true);

  // The fake camera gives the worker real video, but may contain no hand. Drive the same 3D
  // output through the replay hook to verify it stays registered over multiple large moves.
  for (const [x, y] of [[410, 335], [480, 310], [460, 255]]) {
    const frame = await page.evaluate(([x, y]) => {
      const app = window.__celly!;
      app.injectHand('right', x, y, 0.1);
      return app.renderedFrames;
    }, [x, y]);
    await page.waitForFunction((frame) => window.__celly!.renderedFrames > frame, frame, { polling: 100 });
    const hand = await page.evaluate(() => window.__celly!.debugHand('right'));
    expect(hand.present).toBe(true);
    expect(hand.skeletonIndexOffsetPx).not.toBeNull();
    expect(Number(hand.skeletonIndexOffsetPx)).toBeLessThan(2);
  }
  await page.screenshot({ path: testInfo.outputPath('celly-offline-hologram.png') });
  await page.evaluate(() => window.__celly!.clearInjectedHands());
  const knowledgeTab = page.getByRole('button', { name: 'Knowledge', exact: true });
  await knowledgeTab.click();
  await expect(knowledgeTab).toHaveAttribute('aria-current', 'page');
  expect(remote).toEqual([]);
  expect(errors).toEqual([]);
});
