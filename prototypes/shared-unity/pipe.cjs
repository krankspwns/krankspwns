const readline=require('node:readline');
module.exports=async function serve(table){
  let view;
  const stream=readline.createInterface({input:process.stdin});
  for await(const line of stream){
    const action=require('./room-input.cjs')(line,view);
    const i=action.index;
    if(!view&&i===-1)view=await table();
    else if(view&&((i===-4&&view.roomActivity)||(i===-3&&view.arcade)||(i===-2&&view.poll)||
      (Number.isInteger(i)&&i>=0&&i<view.options.length)))view=await table(action.editor?action:i);
    else throw Error('Invalid action');
    process.stdout.write(JSON.stringify(view)+'\n');
  }
  if(view?.arcade&&view.poll)await table(-3);
};
