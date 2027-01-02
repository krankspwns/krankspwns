mergeInto(LibraryManager.library,{
  // The list of games, as the website's own link does.
  VaultLeavePage: function() { location.href="/?games=1"; },
  VaultOpen: function(url) {
    var sockets=Module.vaultSockets || (Module.vaultSockets={});
    var id=Module.vaultNext=(Module.vaultNext||0)+1;
    var socket=new WebSocket(UTF8ToString(url)), queue=[];
    sockets[id]={socket:socket,queue:queue};
    socket.onmessage=function(event){
      if(typeof event.data!=='string'||event.data.length>524288||queue.length>=128){
        socket.close();return;
      }
      queue.push(event.data);
    };
    return id;
  },
  VaultState: function(id){var e=Module.vaultSockets[id];return e?e.socket.readyState:3;},
  VaultWrite: function(id,data){
    var e=Module.vaultSockets[id];
    if(!e||e.socket.readyState!==1||e.socket.bufferedAmount>524288)return 0;
    e.socket.send(UTF8ToString(data));return 1;
  },
  VaultRead: function(id){
    var e=Module.vaultSockets[id];
    if(!e||!e.queue.length)return 0;
    var text=e.queue.shift(), size=lengthBytesUTF8(text)+1, ptr=_malloc(size);
    stringToUTF8(text,ptr,size);return ptr;
  },
  VaultClose: function(id){
    var e=Module.vaultSockets[id];
    if(e){e.socket.onmessage=null;e.socket.close();delete Module.vaultSockets[id];}
  }
});

mergeInto(LibraryManager.library,{
  VaultBootStep:function(stage){
    var loader=document.getElementById('unity-loading-bar');
    if(!loader)return;
    var canvas=document.getElementById('unity-canvas');
    if(stage===3){
      if(canvas){canvas.style.opacity='';canvas.style.pointerEvents='';}
      loader.style.display='none';return;
    }
    if(canvas){canvas.style.opacity='0';canvas.style.pointerEvents='none';}
    var bar=document.getElementById('unity-progress-bar-full');
    if(bar)bar.style.width=stage===1?'85%':'95%';
  }
});
