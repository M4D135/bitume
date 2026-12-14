(function(B){'use strict';
B.poste=B.poste||{};
// Rorbu nordique : bois debout, peinture à l'ocre érodée, poisson séché.
// x = avant, y = haut, z = droite. Le toit mesure exactement six mètres.
const N='cabane-peche', TAU=2*Math.PI;
const P={pieux:[26,[.125,.105,.079]],chambranles:[26,[.43,.405,.337]],rouge:[18.125,[.27,.063,.041]],passe:[18.125,[.315,.082,.054]],ombre:[18.125,[.235,.051,.035]],toit:[7,[.047,.052,.054]],toitClair:[7,[.058,.061,.061]],vitre:[17,[.042,.083,.101]],fer:[7,[.049,.043,.036]],poisson:[18.125,[.53,.39,.22]],poissonGris:[18.125,[.32,.32,.26]],cordage:[29.125,[.26,.205,.135]],boisNu:[26,[.245,.194,.139]],lichen:[18.125,[.13,.16,.099]]};
const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,s)=>a.map(v=>v*s),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>mul(a,1/Math.hypot(...a)),mix=(a,b,t)=>add(a,mul(sub(b,a),t));
function rng(g){let s=46;if(typeof g==='number'&&Number.isFinite(g))s=g>>>0;else if(typeof g==='string'){s=2166136261;for(let i=0;i<g.length;i++)s=Math.imul(s^g.charCodeAt(i),16777619);}return()=>{s=(s+0x6d2b79f5)|0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return((t^(t>>>14))>>>0)/4294967296;};}
// Convexes fermés. Plis francs de menuiserie, interpolation des surfaces rondes.
function mesh(p,v,f,lisse=false){const c=mul(v.reduce(add,[0,0,0]),1/v.length),ns=v.map(()=>[0,0,0]);const ff=f.map(([a,b,d])=>{let n=cross(sub(v[b],v[a]),sub(v[d],v[a]));if(dot(n,sub(v[a],c))<0){[b,d]=[d,b];n=mul(n,-1);}const u=unit(n);if(lisse)for(const i of [a,b,d])ns[i]=add(ns[i],u);return[a,b,d,u];});for(const [a,b,d,n] of ff){const norm=i=>{if(!lisse)return n;const u=unit(ns[i]);return dot(u,n)>.04?u:n;};p.tri.push([v[a],v[b],v[d],norm(a),norm(b),norm(d)]);}}
const X=[1,0,0],Y=[0,1,0],Z=[0,0,1];
function prism(p,c,poly,u,v,w,ep){const a=poly.map(([x,y])=>add(c,add(mul(u,x),mul(v,y))));const pts=[...a.map(q=>add(q,mul(w,-ep/2))),...a.map(q=>add(q,mul(w,ep/2)))],f=[],n=a.length;for(let i=1;i<n-1;i++)f.push([0,i,i+1],[n,n+i,n+i+1]);for(let i=0;i<n;i++){const j=(i+1)%n;f.push([i,j,j+n],[i,j+n,i+n]);}mesh(p,pts,f);}
function box(p,c,d,u=X,v=Y,w=Z){const [a,b,h]=d.map(t=>t/2);prism(p,c,[[-a,-b],[a,-b],[a,b],[-a,b]],u,v,w,h*2);}
function beam(p,a,b,large,ep=large){const w=unit(sub(b,a)),u=unit(cross(Math.abs(w[1])>.9?X:Y,w)),v=cross(w,u);box(p,mix(a,b,.5),[large,ep,Math.hypot(...sub(b,a))],u,v,w);}
function rond(p,a,b,prof,n,angle=0){const w=unit(sub(b,a)),u=unit(cross(Math.abs(w[1])>.9?X:Y,w)),v=cross(w,u),pts=[],f=[];for(const [t,r,s] of prof)for(let i=0;i<n;i++){const q=angle+TAU*i/n;pts.push(add(mix(a,b,t),add(mul(u,r*Math.cos(q)),mul(v,s*Math.sin(q)))));}const k=prof.length-1;for(let j=0;j<k;j++)for(let i=0;i<n;i++){const a=j*n+i,b=j*n+(i+1)%n;f.push([a,b,b+n],[a,b+n,a+n]);}for(let i=1;i<n-1;i++)f.push([0,i,i+1],[k*n,k*n+i,k*n+i+1]);mesh(p,pts,f,true);}
B.poste[N]={placement:{recul:[7,22],pas:18,souplesse:0,rayon:5.5,raccord:0},creer(options){
const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(o.graine),pieces=[],par={};
const p=k=>par[k]||(pieces.push(par[k]={nom:'poste-'+N+'-'+k,tri:[],mat:P[k][0],couleur:P[k][1].slice(),groupe:N}),par[k]);
const b=(k,c,d,...axes)=>box(p(k),c,d,...axes),t=(k,a,b,w,h)=>beam(p(k),a,b,w,h),pick=()=>{const q=r();return q<.17?'ombre':q<.48?'passe':'rouge';};
const floor=1.08,eave=3.55,ridge=4.75,L=2.72,W=1.64;
// Huit pilotis, dont deux sous l'appontement, contreventements et solives.
for(const x of [-2.32,0,2.32,3.55])for(const z of [-1.34,1.34]){const a=[x+(loin?0:(r()-.5)*.045),0,z],q=[a[0],.99,z];if(loin)b('pieux',[x,.495,z],[.25,.99,.25]);else rond(p('pieux'),a,q,[[0,.155,.137],[.22,.145,.133],[1,.126,.118]],7,r()*TAU);}
for(const z of [-1.38,1.38]){b('pieux',[.59,.94,z],[6.5,.20,.20]);for(const x of [-2.32,2.32])t('pieux',[x,.19,z],[x+(x<0?1:-1)*.86,.88,z],.12);}
if(!loin)for(const x of [-2.4,-1.2,0,1.2,2.4,3.53])b('pieux',[x,1.01,0],[.15,.16,3.8]);
if(loin)b('boisNu',[.55,1.075,0],[6.62,.11,3.85]);else for(let i=0;i<20;i++){const z=-1.92+(i+.5)*.192;b(i%5===0?'pieux':'boisNu',[.55,1.075,z],[6.62,.11,.187]);}
// Escalier d'accès en trois marches, deux limons ; nez usés.
for(let i=0;i<3;i++){const x=3.94+i*.26,y=.83-i*.27;b('boisNu',[x,y,0],[.27,.09,1.03]);}for(const z of [-.43,.43])t('pieux',[4.59,.05,z],[3.77,.99,z],.115);
// Les ouvertures sont évidées entre les vraies lames au niveau proche.
const murs=[{end:true,s:1,ouv:[[-.54,.48,1.13,3.12]]},{end:true,s:-1,ouv:[]},{end:false,s:1,ouv:[[-1.88,-.75,2.12,3.06],[.68,1.81,2.12,3.06]]},{end:false,s:-1,ouv:[[-1.82,-.69,2.12,3.06]]}];
let usures=0;
for(const m of murs){const h=m.end?W:L,base=m.end?[m.s*L,0,0]:[0,0,m.s*W],u=m.end?Z:X,w=m.end?X:Z;const top=q=>m.end?eave+(ridge-eave)*(1-Math.abs(q)/W):eave;
const face=(k,q0,q1,y0,y1,y2=y1,ep=.075,decal=0)=>{if(q1-q0<.0005||Math.min(y1,y2)-y0<.001)return;prism(p(k),add(base,mul(w,m.s*decal)),[[q0,y0],[q1,y0],[q1,y2],[q0,y1]],u,Y,w,ep);};
if(loin){face('rouge',-h,h,floor,eave);if(m.end)prism(p('rouge'),base,[[-h,eave],[h,eave],[0,ridge]],u,Y,w,.075);}else{const n=Math.ceil(h*2/.185);for(let i=0;i<n;i++){const a=-h+i*2*h/n+.0025,d=-h+(i+1)*2*h/n-.0025;const cuts=[a,d,0,...m.ouv.flatMap(q=>q.slice(0,2))].filter(q=>q>=a&&q<=d).sort((a,b)=>a-b);for(let j=1;j<cuts.length;j++){const q=cuts[j-1],s=cuts[j],mid=(q+s)/2;if(s-q<.001)continue;const op=m.ouv.find(z=>mid>z[0]&&mid<z[1]);const k=pick(),delta=(r()-.5)*.009;if(op){face(k,q,s,floor,op[2],op[2],.075,delta);face(k,q,s,op[3],top(q),top(s),.075,delta);}else face(k,q,s,floor,top(q),top(s),.075,delta);
// Petites traces de bois délavé au pied, jamais devant une ouverture.
if(!op&&r()<.55&&usures<52){usures++;const y=floor+.015+r()*.36,hh=.04+r()*.23;face('boisNu',mid-.004,mid+.004,y,y+hh,y+hh*.75,.003,.040+delta);} }}}
// Encadrements, vitrage opaque avec meneau ; porte à lames et ferrures.
const surf=(q,y,d)=>add(add(base,mul(u,q)),add(mul(Y,y),mul(w,m.s*d)));
for(const [a,d,y0,y1] of m.ouv){const mid=(a+d)/2,cy=(y0+y1)/2,door=y0<1.2,ww=d-a,hh=y1-y0;const plat=(k,q,y,dims,dec)=>b(k,surf(q,y,dec),dims,u,Y,w);
plat(door?'ombre':'vitre',mid,cy,[ww-.015,hh-.015,.065],.036);
for(const q of [a-.025,d+.025])plat('chambranles',q,cy,[.095,hh+.14,.085],.080);
for(const y of [y0-.027,y1+.035])plat('chambranles',mid,y,[ww+.13,.085,.12],.095);
if(!door){plat('chambranles',mid,cy,[.052,hh,.066],.091);if(!loin){plat('chambranles',mid,cy,[ww,.048,.065],.099);plat('boisNu',mid,y0-.077,[ww+.20,.063,.17],.12);}}else if(!loin){for(let j=1;j<7;j++)plat('passe',a+j*ww/7,cy,[.018,hh-.05,.018],.078);for(const y of [y0+.29,y1-.31])plat('fer',a+.13,y,[.21,.048,.03],.087);plat('fer',d-.15,cy,[.035,.13,.06],.096);}
}}
if(!loin){b('fer',[L+.046,3.98,0],[.026,.22,.46]);for(let i=0;i<3;i++)b('boisNu',[L+.069,3.91+i*.073,0],[.042,.035,.43]);}
for(const x of [-L,L])for(const z of [-W,W])b('chambranles',[x,(floor+eave)/2,z],[.13,eave-floor+.05,.13]);
// Deux versants goudronnés, recouvrements et couvre-faîtage.
const run=1.94,rise=(ridge-eave)*run/W,len=Math.hypot(run,rise);
for(const s of [-1,1]){const v=[0,-rise/len,s*run/len],w=[0,run/len,s*rise/len],at=(x,q,h)=>add([x,ridge+.042,0],add(mul(v,q),mul(w,h)));b('toit',at(0,len/2,0),[6,len,.11],X,v,w);
if(!loin){for(let i=0;i<6;i++)for(let j=0;j<(i%2?11:10);j++){const a=Math.max(-3,-3+j*.6-(i%2?.3:0)),d=Math.min(3,-2.4+j*.6-(i%2?.3:0)),x=(a+d)/2,q=(i+.5)*len/6;b(r()<.20?'toitClair':'toit',at(x,q,.062+i*.001),[d-a-.008,len/6+.014,.022],X,v,w);}for(const x of [-2.96,2.96])b('boisNu',at(x,len/2,-.073),[.075,len+.05,.13],X,v,w);b('boisNu',at(0,len-.035,-.09),[5.92,.09,.13],X,v,w);}}
b('toitClair',[0,ridge+.095,0],[6,.10,.18]);
// Séchoir en chevalets, traverses et poissons suspendus par la queue.
const rz=3.03;for(const x of [-1.78,1.78]){for(const s of [-1,1])t('pieux',[x,.014,rz+s*.57],[x,2.68,rz+s*.07],.13);b('boisNu',[x,1.55,rz],[.105,.10,.92]);}
for(const s of [-1,1])b('boisNu',[0,2.65,rz+s*.12],[3.87,.11,.12]);
if(!loin)t('pieux',[-1.78,.76,rz-.48],[1.78,2.35,rz-.18],.085);
const nf=loin?6:15;for(let i=0;i<nf;i++){const x=-1.64+3.28*(i+.5)/nf+(r()-.5)*.055,z=rz+(i%2?.21:-.21),y=2.53-r()*.19,h=.64+r()*.22,dx=(r()-.5)*.09;const a=[x+dx,y-h,z],q=[x,y-.10,z],k=i%3?'poisson':'poissonGris',s=.82+r()*.28; if(loin){rond(p(k),a,q,[[0,.027,.035],[.45,.082*s,.046],[1,.021,.018]],3,r()*.2);rond(p('cordage'),q,[x,2.66,rz+(i%2?.12:-.12)],[[0,.013,.013],[1,.013,.013]],3);}else{rond(p(k),a,q,[[0,.025,.025],[.12,.043,.073*s],[.39,.038,.093*s],[.74,.024,.044*s],[1,.016,.018]],6,r()*.25);for(const sign of [-1,1]){prism(p('poissonGris'),q,[[0,-.013],[sign*.078,.10],[sign*.019,.07]],X,Y,Z,.013);prism(p(k),mix(a,q,.34),[[0,-.05],[sign*.106,.035],[0,.045]],X,Y,Z,.012);}for(const sign of [-1,1]){const e=add(mix(a,q,.105),[.012,.013,sign*.044]);mesh(p('fer'),[add(e,[-.010,-.009,0]),add(e,[.010,-.009,0]),add(e,[0,.012,0]),add(e,[0,0,sign*.009])],[[0,1,2],[0,3,1],[1,3,2],[2,3,0]]);}t('cordage',[x,y-.02,z],[x,2.70,rz+(i%2?.12:-.12)],.012);}}
// Détails à portée de caméra : caisse, cordage lové et lichens sur les pieds.
if(!loin){b('boisNu',[3.19,1.32,-1.12],[.54,.37,.45]);for(const x of [2.95,3.43])b('pieux',[x,1.34,-1.12],[.055,.43,.49]);for(let i=0;i<18;i++){const a=i*TAU/18,c=(i+1)*TAU/18;t('cordage',[3.13+.19*Math.cos(a),1.146+i*.001,-.70+.14*Math.sin(a)],[3.13+.19*Math.cos(c),1.146+(i+1)*.001,-.70+.14*Math.sin(c)],.025);}for(let i=0;i<18;i++){const x=[-2.32,0,2.32][i%3],z=i%2?1.34:-1.34,y=.08+r()*.48;b('lichen',[x+.142,y,z+(r()-.5)*.17],[.012,.045+r()*.055,.045]);}}
return pieces;}};
})(globalThis.BITUME=globalThis.BITUME||{});
