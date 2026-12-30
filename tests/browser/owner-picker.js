// Show the complete picker in tests that inspect private game titles.
// Only the catalog response is mocked. Gameplay uses the local test server.
module.exports = async function ownerPicker(page) {
  await page.route('**/api/platform',async route=>{
    const req=route.request();
    if(req.method()!=='GET'||!req.headers().referer?.includes('/?games=1'))return route.continue();
    const response=await route.fetch(),data=await response.json();
    data.account={...require('../../lib/catalog').emptyWallet(100),id:'test-owner',gameMaster:true,nick:'Owner'};
    await route.fulfill({response,json:data});
  });
};
