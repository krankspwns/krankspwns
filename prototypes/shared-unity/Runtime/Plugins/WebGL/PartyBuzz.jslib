// Android browsers can vibrate. iPhone browsers cannot, so the setting stays hidden there.
mergeInto(LibraryManager.library,{
  PartyBuzzHas:function(){return navigator.vibrate&&navigator.maxTouchPoints>0?1:0;},
  PartyBuzzPlay:function(ms){try{navigator.vibrate(ms);}catch(e){}}
});
