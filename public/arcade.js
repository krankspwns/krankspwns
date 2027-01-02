(() => {
  const mobileGames = window.Platform?.mobileGames;
  if (mobileGames) document.body.classList.add('app-catalog');
  const cards = [...document.querySelectorAll('.game-card')];
  const filters = document.querySelector('.categories');
  let filter = 'all';
  function renderCards() {
    for (const card of cards) {
      const game = card.pathname.slice(1,-5);
      const allowed = ['reckoning','last-train','vault','vault-prototype'].includes(game) || Platform.account()?.gameMaster === true;
      if (!allowed) { card.remove(); continue; }
      if (!card.isConnected) document.querySelector('.game-grid').append(card);
      card.hidden = filter !== 'all' && filter !== card.dataset.kind;
      if (!card.hidden) card.querySelector('img').loading = 'eager';
    }
    for (const button of filters.children) button.setAttribute('aria-pressed',String(button.dataset.filter===filter));
  }
  filters.addEventListener('click',e=>{
    const button=e.target.closest('[data-filter]');
    if(button){filter=button.dataset.filter;renderCards();}
  });
  window.addEventListener('platform-account-change',renderCards);
  renderCards();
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
  function resume(){
    const seats=games.filter(([game,key])=>(!mobileGames || mobileGames.includes(game) || Platform.account()?.gameMaster) && Platform.canPlay(game) && read(key));
    const selected=seats.find(([game])=>game===last)||seats.at(-1);
    if(selected)location.replace(selected[2]);
  }
  if(!Platform.accountReady() && games.some(([game,key])=>!Platform.canPlay(game)&&read(key)))
    window.addEventListener('platform-account-change',resume,{once:true});
  else resume();
})();
