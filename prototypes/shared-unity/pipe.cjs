const readline=require('node:readline');
module.exports=function serve(table){
 let next;
 readline.createInterface({input:process.stdin}).on('line',line=>{
   const index=Number(line);
   if((index===-3&&next?.arcade)||(index===-2&&next?.poll))next=table(-2);
   else
   if(!next&&index===-1)next=table();
   else if(next&&Number.isInteger(index)&&index>=0&&index<next.options.length)next=table(index);
   else throw Error('Invalid action');
   process.stdout.write(JSON.stringify(next)+'\n');
 });
};
