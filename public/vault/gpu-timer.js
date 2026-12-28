// Query asynchronously. Never force a GPU sync or wait for a result in-frame.
export function gpuTimer(gl){
  const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
  if(!ext||!gl.getQuery(ext.TIME_ELAPSED_EXT,ext.QUERY_COUNTER_BITS_EXT))return null;
  const queue=[],free=[];
  function collect(){
    const disjoint=gl.getParameter(ext.GPU_DISJOINT_EXT);
    while(queue.length){
      const {q,sample}=queue[0];
      if(!disjoint&&!gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE))break;
      queue.shift();
      if(disjoint){gl.deleteQuery(q);continue}
      const ns=gl.getQueryParameter(q,gl.QUERY_RESULT);
      if(ns>0)sample.gpu=ns/1e6;
      free.push(q);
    }
    return queue.length;
  }
  return {
    collect,
    measure(sample,draw){
      collect();
      if(queue.length>=8)return draw();
      const q=free.pop()||gl.createQuery();
      if(!q)return draw();
      gl.beginQuery(ext.TIME_ELAPSED_EXT,q);
      try{return draw()}
      finally{gl.endQuery(ext.TIME_ELAPSED_EXT);queue.push({q,sample})}
    },
    dispose(){
      for(const {q} of queue)gl.deleteQuery(q);
      for(const q of free)gl.deleteQuery(q);
    }
  };
}
