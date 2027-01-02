// Never trust the client-side picker, a saved seat or a friend invite for access.
const privateGames = ['bridge','hot-joker','grand-heist','grand-con','joker-bomb','museum-hide'];
async function requireAccess(game,req) {
  if (!privateGames.includes(game)) return;
  const platform = require('./platform');
  platform.need(platform.isGameMaster(await platform.identify(req)),403,'This game is private.');
}
module.exports = {privateGames,requireAccess};
