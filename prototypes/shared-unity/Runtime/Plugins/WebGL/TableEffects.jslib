mergeInto(LibraryManager.library, {
  PartyEffect: function(ptr) {
    try {
      var key = UTF8ToString(ptr), snd = window.SND;
      if (document.hidden) return 1;
      if (snd && snd.state() === 'running') {
        var p = key.split(':'), fn = {charge:'windUp', cast:'cast', voice:'voice', aftermath:'aftermath'}[p[0]];
        if (fn && p.length >= 3) snd[fn](p[1], Number(p[2]), Number(p[3]));
        else if (snd.names.indexOf(key) !== -1) snd.play(key);
        else return 0;
        return 1;
      }
      if (window.GameAudio && /^(tap|deal|play)$/.test(key)) {
        window.GameAudio.sfx(key);
        return 1;
      }
    } catch (_) {}
    return 0;
  },
  PartyAudible: function(on) {
    if (window.SND && window.SND.mode !== on) window.SND.setMode(on);
  }
});
