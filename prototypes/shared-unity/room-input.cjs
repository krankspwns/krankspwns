// Only a view with an active editor can accept a text action. Keep the old
// numeric protocol for navigation, polling and every other game.
module.exports=function parse(line,view){
 if(line.length>8192)throw Error('Oversize action');
 if(line.startsWith('{')){
   const {index,text,editor}=JSON.parse(line);
   if(!view?.editor||view.editor!==editor||!Number.isSafeInteger(index)||index<0||
      index>=view.options.length||index+1!==view.submitPlusOne||
      typeof text!=='string'||Array.from(text).length>view.textLimit||
      /[\uD800-\uDFFF]/u.test(text))throw Error('Invalid room message');
   return {index,text,editor};
 }
 if(!/^-?\d+$/.test(line))throw Error('Invalid action');
 const index=Number(line);
 if(index===-4&&!(view?.activityKey&&["climb","balance"].includes(view.roomActivity)))throw Error("No active room challenge");
 if(!Number.isSafeInteger(index)||index>=0&&view?.submitPlusOne===index+1)throw Error('Invalid action');
 return {index};
};
