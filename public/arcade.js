(() => {
  const mobileGames = window.Platform?.mobileGames;
  if (mobileGames) {
    document.body.classList.add('app-catalog');
    for (const card of document.querySelectorAll('.game-card')) {
      if (!mobileGames.some(game => card.pathname === '/' + game + '.html')) card.remove();
      else card.querySelector('img').loading = 'eager';
    }
  }
  // Let each entrance play when the title reaches the screen, even in a long list.
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) entry.target.classList.toggle('offscreen', !entry.isIntersecting);
    });
    for (const title of document.querySelectorAll('.game-card .turn-name')) {
      title.classList.add('offscreen');
      observer.observe(title);
    }
  }
  const controls=document.querySelector('.arcade-header .header-tools');
  if(controls)controls.append(GameAudio.soundMenu(),GameI18n.menu());
  const query=new URLSearchParams(location.search);
  if(query.has('games'))return;
  if(query.has('room')){location.replace('/reckoning.html'+location.search);return;}
  const read=key=>{try{const seat=JSON.parse(localStorage.getItem(key)||sessionStorage.getItem(key)||'null');return seat?.tok?seat:null;}catch{return null;}};
  let last;try{last=localStorage.getItem('arcade-last-game');}catch{}
  const games=[['vault','vr-seat','/vault.html'],['grand-heist','gh-seat','/grand-heist.html'],['reckoning','sct','/reckoning.html'],['grand-con','gc-seat','/grand-con.html'],['last-train','lt-seat','/last-train.html'],['bridge','br-seat','/bridge.html'],['hot-joker','hj-seat','/hot-joker.html']];
  const seats=games.filter(([game,key])=>(!mobileGames || mobileGames.includes(game)) && read(key));
  const selected=seats.find(([game])=>game===last)||seats.at(-1);
  if(selected)location.replace(selected[2]);
})();
