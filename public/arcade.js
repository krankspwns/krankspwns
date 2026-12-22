(() => {
  const mobileGames = window.Platform?.mobileGames;
  if (mobileGames) {
    document.body.classList.add('app-catalog');
    for (const card of document.querySelectorAll('.game-card')) {
      if (!mobileGames.some(game => card.pathname === '/' + game + '.html')) card.remove();
      else card.querySelector('img').loading = 'eager';
    }
  }
  const controls=document.querySelector('.arcade-header .header-tools');
  if(controls)controls.append(GameAudio.soundMenu(),GameI18n.menu());
  const query=new URLSearchParams(location.search);
  if(query.has('games'))return;
  if(query.has('room')){location.replace('/reckoning.html'+location.search);return;}
  const read=key=>{try{const seat=JSON.parse(localStorage.getItem(key)||sessionStorage.getItem(key)||'null');return seat?.tok?seat:null;}catch{return null;}};
  let last;try{last=localStorage.getItem('arcade-last-game');}catch{}
  const games=[['grand-heist','gh-seat','/grand-heist.html'],['reckoning','sct','/reckoning.html'],['grand-con','gc-seat','/grand-con.html'],['last-train','lt-seat','/last-train.html'],['bridge','br-seat','/bridge.html'],['hot-joker','hj-seat','/hot-joker.html']];
  const seats=games.filter(([game,key])=>(!mobileGames || mobileGames.includes(game)) && read(key));
  const selected=seats.find(([game])=>game===last)||seats.at(-1);
  if(selected)location.replace(selected[2]);
})();
