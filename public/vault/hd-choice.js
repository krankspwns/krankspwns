// Classic or HD: each player picks their own look. Both share one floor plan, so they can play together.
const wanted=new URLSearchParams(location.search).get('map');
export const able=typeof DecompressionStream==='function';
export function choice(options){return able&&(wanted?wanted==='hd':options.map==='hd')}
const waiting=[];let state=null;
export function loaded(ok,error){state={ok,error};for(const f of waiting.splice(0))f(state)}
export function whenLoaded(f){state?f(state):waiting.push(f)}
