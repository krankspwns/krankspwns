// Complete the guest prompt opened by a room, invitation, code or Quick Join.
async function guestName(page, name) {
  const prompt = page.locator('.rd-name-prompt');
  await prompt.getByLabel('Your name', {exact:true}).fill(name);
  const original = await prompt.elementHandle();
  await prompt.getByRole('button', {name:'Continue',exact:true}).click();
  await page.waitForFunction(d => !d.isConnected || !!d.querySelector('[aria-invalid=true]'), original);
}
module.exports = { guestName };
