(()=>{
 const rd=GPUAdapter.prototype.requestDevice,ctx=new Map();window.lines=[];window.collect=false;
 GPUAdapter.prototype.requestDevice=async function(desc={}) {
  const has=this.features.has('timestamp-query');
  const device=await rd.call(this,has?{...desc,requiredFeatures:[...new Set([...(desc.requiredFeatures||[]),'timestamp-query'])]}:desc);
  const c={has,id:ctx.size,device};ctx.set(device,c); if(!has)return device;
  c.q=device.createQuerySet({type:'timestamp',count:128});
  c.temp=device.createBuffer({size:1024,usage:GPUBufferUsage.QUERY_RESOLVE|GPUBufferUsage.COPY_SRC});
  c.read=device.createBuffer({size:1024,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});return device;
 };
 const mk=GPUDevice.prototype.createCommandEncoder;
 GPUDevice.prototype.createCommandEncoder=function(...args){
  const en=mk.apply(this,args); if(!window.collect||args[0]?.label!=='FERRO frame')return en;
  const c=ctx.get(this);if(!c||!c.has||c.busy)return en;
  let index=0,stages=[];
  for(const name of ['beginRenderPass','beginComputePass']){
   const fn=en[name];
   en[name]=function(d={}){
    if(d.timestampWrites||index>=128||c.busy)return fn.call(this,d);
    const pass=fn.call(this,{...d,timestampWrites:{querySet:c.q,beginningOfPassWriteIndex:index++,endOfPassWriteIndex:index++}});
    const lab=d.label||d.colorAttachments?.[0]?.view?.label||d.depthStencilAttachment?.view?.label||name;
    const info={lab,draws:0,tri:0};stages.push(info);
    for(const n of ['draw','drawIndexed','drawIndirect','drawIndexedIndirect'])if(pass[n]){const f=pass[n];pass[n]=function(...p){info.draws++; if(typeof p[0]==='number')info.tri+=p[0]*(p[1]??1)/3;return f.apply(this,p)}}
    return pass;
   }
  }
  const done=en.finish;
  en.finish=function(...ar){
   if(!index||c.busy)return done.apply(this,ar);
   en.resolveQuerySet(c.q,0,index,c.temp,0);en.copyBufferToBuffer(c.temp,0,c.read,0,8*index);
   const v=done.apply(this,ar);c.busy=true;
   setTimeout(async()=>{
    await c.read.mapAsync(GPUMapMode.READ);const a=new BigUint64Array(c.read.getMappedRange());stages.forEach((v,i)=>{v.ms=Number(a[2*i+1]-a[2*i])/1e6});
    window.lines.push({dev:c.id,stages});c.read.unmap();c.busy=false;
   },0);
   return v;
  };return en;
 };
})();
