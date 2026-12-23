// These component tests exercise the narrow layout that remains mounted behind
// the rotation prompt. The real game entry points are covered by landscape-only.spec.js.
async function narrowLayout(target) {
  await target.route('**/landscape-only.js', route => route.fulfill({contentType:'application/javascript', body:''}));
}
async function narrowContext(browser, options) {
  const context = await browser.newContext(options);
  // Some rooms start wide and rotate a randomly assigned seat later.
  await narrowLayout(context);
  return context;
}
module.exports = { narrowLayout, narrowContext };
