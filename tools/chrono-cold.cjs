const root=process.argv[2]+'/src/';
for(const f of ['carene','circuit','decor']) require(root+f);
const B=global.BITUME;for(const [g,t,n] of [[11,'foret',4200],[29,'cote',3600],[47,'montagne',5200],[73,'cimes',9700]]){
 const start=performance.now(),c=B.circuit.creer(g,{theme:t,longueur:n}),end=performance.now(),gen=B.decor.construireEtapes(c),steps={};
 let time=end,r;while(!(r=gen.next()).done){const now=performance.now();steps[r.value]=+(now-time).toFixed(2);time=now;}
 console.log(JSON.stringify({theme:t,circuit:end-start,decor:performance.now()-end,steps}));
}
