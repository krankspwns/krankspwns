// Starts the HD downloads while the rest of the page is still arriving. Classic players skip it.
import {choice} from './hd-choice.js';
let options={};
try{options=JSON.parse(localStorage.getItem('vr-options'))||{}}catch{}
if(choice(options))import('./hd-files.js').then(files=>files.begin()).catch(()=>{});
