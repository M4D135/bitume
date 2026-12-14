(function(B){'use strict';B.poste=B.poste||{};
  const nom='canopee-voute-e', tau=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,k)=>a.map(v=>v*k), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function seed(g){if(Number.isFinite(g))return g>>>0;if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 651;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  function frame(w){const u=unit(cross(Math.abs(w[1])<.9?[0,1,0]:[1,0,0],w));return [u,cross(w,u)];}
  function curve(p,t){const a=mix(p[0],p[1],t),b=mix(p[1],p[2],t),c=mix(p[2],p[3],t);return mix(mix(a,b,t),mix(b,c,t),t);}
  // Les tubes sont fermés, leurs anneaux orientés selon la tangente locale.
  // Les normales des flancs sont lissées par angle, les bouchons restent nets.
  function mesh(piece,p,f){
    const ns=p.map(()=>[0,0,0]), normals=[];
    for(const ids of f){const [a,b,c]=ids.map(i=>p[i]),n=unit(cross(sub(b,a),sub(c,a)));normals.push(n);
      for(let j=0;j<3;j++){const i=ids[j],u=sub(p[ids[(j+1)%3]],p[i]),v=sub(p[ids[(j+2)%3]],p[i]);ns[i]=add(ns[i],mul(n,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));}}
    const smooth=ns.map(unit);
    for(let i=0;i<f.length;i++){const ids=f[i],n=normals[i];piece.tri.push([...ids.map(j=>p[j]),...ids.map(j=>dot(smooth[j],n)>1e-6?smooth[j]:n)]);}
  }
  function tube(piece,path,r0,r1,sides,rings,phase){
    const p=[],f=[];let u0;
    for(let k=0;k<rings;k++){const t=k/(rings-1),c=curve(path,t),w=unit(sub(curve(path,Math.min(1,t+.005)),curve(path,Math.max(0,t-.005))));
      const u=u0?unit(sub(u0,mul(w,dot(u0,w)))):frame(w)[0],v=cross(w,u);u0=u;
      for(let j=0;j<sides;j++){const a=phase+j*tau/sides,r=(r0+(r1-r0)*t)*(1+.07*Math.sin(j*2.7+phase));p.push(add(c,add(mul(u,r*Math.cos(a)),mul(v,r*Math.sin(a)))));}}
    for(let k=0;k<rings-1;k++)for(let j=0;j<sides;j++){const a=k*sides+j,b=k*sides+(j+1)%sides,c=b+sides,d=a+sides;f.push([a,b,d],[b,c,d]);}
    const end=(rings-1)*sides;for(let j=1;j<sides-1;j++)f.push([0,j+1,j],[end,end+j,end+j+1]);mesh(piece,p,f);
  }
  // Limbe fermé, six triangles : une nervure bombée, deux bords asymétriques.
  function leaf(piece,a,d,length,width,roll){
    const w=unit(d),[u0,v0]=frame(w),u=add(mul(u0,Math.cos(roll)),mul(v0,Math.sin(roll))),v=cross(w,u);
    const c=add(a,mul(w,length*.46)),b=add(a,add(mul(w,length),mul(v,length*.08)));
    const p=[a,b,add(c,mul(u,width*.55)),add(c,mul(u,-width*.45)),add(c,mul(v,length*.065))];
    const f=[[0,2,4],[0,4,3],[0,3,2],[1,4,2],[1,3,4],[1,2,3]];
    const centre=mul(p.reduce(add,[0,0,0]),.2);for(const q of f)if(dot(cross(sub(p[q[1]],p[q[0]]),sub(p[q[2]],p[q[0]])),sub(p[q[0]],centre))<0)[q[1],q[2]]=[q[2],q[1]];
    mesh(piece,p,f);
  }
  const palettes={printemps:[[.032,.065,.013],[.072,.125,.024],[.155,.205,.048],[.25,.31,.076]],ete:[[.018,.034,.006],[.038,.073,.013],[.078,.13,.024],[.15,.22,.038]],automne:[[.022,.031,.007],[.150,.096,.016],[.30,.155,.026],[.62,.36,.06]],hiver:[[.046,.028,.012],[.095,.055,.022],[.145,.080,.028],[.215,.13,.05]]};
  B.poste[nom]={placement:{recul:[0,0],pas:7,souplesse:.20,rayon:6.11,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,g=seed(o.graine),saison=Object.hasOwn(palettes,o.saison)?o.saison:'automne',vent=clamp(Number.isFinite(o.vent)?o.vent:0,-1,1);
    const pieces=[],by=new Map();function piece(k,mat,couleur){if(!by.has(k)){const p={nom:'poste-'+nom+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:nom};by.set(k,p);pieces.push(p);}return by.get(k);}
    const bois=piece('branches',26,[.050,.036,.026]),rameau=piece('rameaux',26,[.038,.027,.018]);
    const r=(fam,i)=>rng(g^Math.imul(fam,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
    // Trois charpentières de chaque côté, décalées en profondeur et hauteur.
    // La fente de ciel serpente, sans trou rond ni arche parfaitement symétrique.
    for(let i=0;i<6;i++){
      const R=r(1,i),side=i<3?-1:1,row=i%3,x=-2.72+row*2.72+(R()-.5)*.36+(side>0?.16:0);
      const path=[[x,5.24+.16*R(),side*4.77],[x+.42*(R()-.5),6.04+.48*R(),side*3.86],[x+1.20*(R()-.5),8.22+.60*R(),side*2.05],[clamp(x+1.45*(R()-.5),-3.1,3.1),7.75+.70*R(),side*([.94,-.24,1.30,1.58,.35,-.18][i]+.30*R())]];
      tube(bois,path,.17+.06*R(),.047,loin?3:5,loin?3:4,R()*tau);
      for(let j=0;j<2;j++){
        const Q=r(2,i*2+j),a=curve(path,.28+j*.35),sign=j?1:-1;
        const end=[clamp(a[0]+sign*(.86+.68*Q()),-2.95,2.95),clamp(a[1]+.55+.50*Q(),6.2,8.35),side*clamp(side*a[2]+(j?-1.35:.65)-.35*Q(),-.18,4.3)];
        const fork=[a,mix(a,end,.3),add(mix(a,end,.68),[0,.25,0]),end];
        tube(rameau,fork,.09,.019,loin?3:4,loin?2:3,Q()*tau);
        for(let k=0;k<2;k++){
          const T=r(3,i*4+j*2+k),a2=curve(fork,.48+k*.42);
          const b2=[clamp(a2[0]+(k?1:-1)*(.38+.45*T()),-3.04,3.04),clamp(a2[1]+.14+.38*T(),6.0,8.36),side*clamp(side*a2[2]+(T()-.43)*2.0,-.25,4.48)];
          const twig=[a2,mix(a2,b2,.33),mix(a2,b2,.67),b2];
          if(!loin)tube(rameau,twig,.029,.006,4,2,T()*tau);
          const count=loin?(i===5&&(j===1||k===1)?1:2):(k?15:16);
          for(let l=0;l<count;l++){
            const L=r(4,(i*4+j*2+k)*16+l),t=.14+.82*L(),c=(!loin&&l<5)?curve(path,.26+.60*t):(!loin&&l<9)?curve(fork,t):curve(twig,t),az=l*2.39996323+T()*0.5;
            if(saison==='hiver'&&L()>.10)continue;
            const p=add(c,[(.20+.28*L())*Math.cos(az),.40*(L()-.5),(.20+.28*L())*Math.sin(az)]);
            let d=[Math.cos(az),.28*(L()-.53),Math.sin(az)];
            // La lumière reste libre près de la médiane; les bouquets s'ouvrent vers les bords.
            if(Math.abs(p[2])<.5&&i%3!==1)d[2]=side*Math.abs(d[2]);
            const length=(loin?.93:.61)*( .76+.48*L()),width=length*(loin?.72:.72);
            p[0]=clamp(p[0]+vent*.12,-3.5+length,3.5-length);p[1]=clamp(p[1],5.35,8.82-length*.4);p[2]=clamp(p[2],-5+length,5-length);
            const teinte=Math.min(3,Math.floor(L()*3.75));leaf(piece('feuilles-'+teinte,27,palettes[saison][teinte]),p,d,length,width,(L()-.5)*1.85);
          }
        }
      }
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
