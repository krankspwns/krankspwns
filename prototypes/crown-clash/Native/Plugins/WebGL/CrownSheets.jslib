// The large attack sheets, fetched one by one and decoded by the browser itself, off the game's thread.
mergeInto(LibraryManager.library,{
  // Keeps the file; `decode` also opens it, ready to hand over. State: 0 on its way, 1 kept, 2 open, -1 failed.
  CrownSheetAsk:function(name,address,decode){
    var all=Module.crownSheets||(Module.crownSheets={}),key=UTF8ToString(name),url=UTF8ToString(address);
    var s=all[key]||(all[key]={state:-1,decode:false});
    s.decode=s.decode||!!decode;
    function open(){
      if(!s.decode||s.opening||s.picture)return;
      s.opening=true;
      createImageBitmap(s.file,{imageOrientation:'flipY',premultiplyAlpha:'none',colorSpaceConversion:'none'})
        .then(function(b){s.picture=b;s.state=2;},function(){s.state=-1;s.file=null;}).then(function(){s.opening=false;});
    }
    if(s.file){open();return;}
    if(s.state===0)return;
    s.state=0;
    var tries=0;
    (function get(){
      fetch(url).then(function(r){if(!r.ok)throw 0;return r.arrayBuffer();})
        .then(function(b){s.file=new Blob([b],{type:'image/webp'});s.state=1;open();})
        .catch(function(){if(++tries<3)setTimeout(get,700*tries);else s.state=-1;});
    })();
  },
  CrownSheetState:function(name){var s=(Module.crownSheets||{})[UTF8ToString(name)];return s?s.state:-1;},
  CrownSheetGive:function(name,texture){
    var s=(Module.crownSheets||{})[UTF8ToString(name)],g=GLctx;
    if(!s||!s.picture)return 0;
    var old=g.getParameter(g.TEXTURE_BINDING_2D),names=[g.UNPACK_ALIGNMENT,g.UNPACK_ROW_LENGTH,g.UNPACK_SKIP_ROWS,g.UNPACK_SKIP_PIXELS,g.UNPACK_FLIP_Y_WEBGL,g.UNPACK_PREMULTIPLY_ALPHA_WEBGL,g.UNPACK_COLORSPACE_CONVERSION_WEBGL];
    var kept=names.map(function(n){return g.getParameter(n);}),plain=[4,0,0,0,false,false,g.NONE],pad=g.getParameter(g.PIXEL_UNPACK_BUFFER_BINDING);
    names.forEach(function(n,i){g.pixelStorei(n,plain[i]);});g.bindBuffer(g.PIXEL_UNPACK_BUFFER,null);
    g.bindTexture(g.TEXTURE_2D,GL.textures[texture]);
    g.texSubImage2D(g.TEXTURE_2D,0,0,0,g.RGBA,g.UNSIGNED_BYTE,s.picture);
    g.bindTexture(g.TEXTURE_2D,old);g.bindBuffer(g.PIXEL_UNPACK_BUFFER,pad);
    names.forEach(function(n,i){g.pixelStorei(n,kept[i]);});
    s.picture.close();s.picture=null;s.decode=false;s.state=1;
    return 1;
  }
});
