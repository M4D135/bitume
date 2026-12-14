(function(B){'use strict';B.poste=B.poste||{};
  const NOM='tronc-hetre-e', T=Math.PI*2;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const l=Math.hypot(...a);return a.map(v=>v/l);};
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  function creer(options){
    const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1;
    const r=rng(seed(o.graine)), phase=T*r(), pente=(r()-.5)*.065;
    const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
    const pieces=[], palette={ecorce:[26,[.171,.160,.145]],gris:[26,[.151,.145,.134]],clair:[26,[.185,.177,.163]],
      cicatrice:[26,[.087,.078,.068]],levre:[26,[.185,.174,.153]],coeur:[26,[.102,.090,.079]],
      mousse:[27,[.039,.056,.018]],mousseClaire:[27,[.054,.073,.025]]};
    if(saison==='hiver'){palette.mousse[1]=[.031,.043,.018];palette.mousseClaire[1]=[.044,.056,.024];}
    if(saison==='printemps'){palette.mousse[1]=[.045,.069,.021];palette.mousseClaire[1]=[.064,.092,.032];}
    if(saison==='ete'){palette.mousse[1]=[.037,.050,.017];palette.mousseClaire[1]=[.051,.065,.023];}
    const groups=new Map();function piece(k){if(!groups.has(k)){const [mat,couleur]=palette[k],p={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur,groupe:NOM};groups.set(k,p);pieces.push(p);}return groups.get(k);}
    const n=loin?10:20, ys=loin?[0,.16,.48,1.3,2.5,3.7,5]:[0,.07,.17,.32,.52,.78,1.12,1.43,1.66,1.81,2.12,2.46,2.72,3.05,3.36,3.77,4.28,5];
    const scars=[{a:phase+.60,y:1.75,w:.52,h:.052},{a:phase+2.60,y:2.72,w:.57,h:.058},{a:phase+4.62,y:3.58,w:.44,h:.045}];
    const ang=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
    function position(a,y){
      const base=.275-.035*y/5, flare=Math.exp(-y/.25)*(.040+.069*Math.pow(.5+.5*Math.cos(4*a+phase),2));
      let rad=base+flare+.009*Math.sin(3*a+phase+.36*y)+.005*Math.sin(7*a-1.6*y+phase);
      rad+=.0028*Math.sin(13*y+1.4*Math.sin(a+phase))*Math.sin(2*a+phase);
      for(const s of scars){const dy=y-s.y,da=ang(a,s.a);rad+=.009*Math.exp(-da*da/.28)*Math.exp(-dy*dy/.055)*Math.cos(dy*38);}
      return [pente*y+.014*Math.sin(y*.9)*Math.sin(phase)+rad*Math.cos(a),y,.017*Math.sin(y*.76)*Math.cos(phase)+rad*Math.sin(a)];
    }
    const rings=ys.map(y=>Array.from({length:n},(_,i)=>position(i*T/n,y)));
    // Normales latérales par différences centrées, bouchons à arête franche.
    const normals=rings.map((row,j)=>row.map((p,i)=>unit(cross(sub(rings[Math.min(j+1,ys.length-1)][i],rings[Math.max(j-1,0)][i]),sub(row[(i+1)%n],row[(i+n-1)%n])))));
    const trunk=piece('ecorce').tri;
    for(let j=0;j<ys.length-1;j++)for(let i=0;i<n;i++){
      const k=(i+1)%n,a=rings[j][i],b=rings[j+1][i],c=rings[j+1][k],d=rings[j][k],na=normals[j][i],nb=normals[j+1][i],nc=normals[j+1][k],nd=normals[j][k];
      trunk.push([a,b,c,na,nb,nc],[a,c,d,na,nc,nd]);
    }
    for(let i=0;i<n;i++){
      const k=(i+1)%n,top=rings.at(-1),up=[0,1,0],dn=[0,-1,0],c0=[0,0,0],c1=[pente*5+.014*Math.sin(4.5)*Math.sin(phase),5,.017*Math.sin(3.8)*Math.cos(phase)];
      trunk.push([c0,rings[0][i],rings[0][k],dn,dn,dn],[c1,top[k],top[i],up,up,up]);
    }
    // Projection barycentrique sur les véritables triangles, y compris au LOD.
    function surface(a,y,d){
      const u=((a%T+T)%T)*n/T,i=Math.floor(u)%n,k=(i+1)%n,f=u-Math.floor(u);
      let j=0;while(j<ys.length-2&&y>ys[j+1])j++;
      const v=(y-ys[j])/(ys[j+1]-ys[j]);
      const [A,B,C,D]=[rings[j][i],rings[j+1][i],rings[j+1][k],rings[j][k]];
      const p=v>=f?A.map((x,t)=>x*(1-v)+B[t]*(v-f)+C[t]*f):A.map((x,t)=>x*(1-f)+C[t]*v+D[t]*(f-v));
      // Déplacement radial depuis la surface exacte : aucune texture ni décalcomanie.
      p[0]+=d*Math.cos(a);p[2]+=d*Math.sin(a);return p;
    }
    // Îlot fermé très mince, contour irrégulier. Les deux peaux ont leurs propres normales.
    function ilot(k,a,y,w,h,nb,relief,irreg=.15){
      const edge=[], out=[], inside=[], turn=r()*T;
      for(let i=0;i<nb;i++){
        const t=i*T/nb,rr=1+irreg*Math.sin(3*t+turn)+irreg*.5*Math.sin(5*t-turn);
        const aa=a+w*Math.cos(t)*rr,yy=y+h*Math.sin(t)*rr;
        edge.push(surface(aa,yy,relief*.70));
        out.push([Math.cos(aa),0,Math.sin(aa)]);inside.push(out[i].map(v=>-v));
      }
      const front=surface(a,y,relief),back=surface(a,y,-.022),on=[Math.cos(a),0,Math.sin(a)],inn=on.map(v=>-v),tri=piece(k).tri;
      // Dans le plan angle/hauteur, le sens trigo pointe radialement vers l'intérieur.
      for(let i=0;i<nb;i++){const j=(i+1)%nb;tri.push([front,edge[j],edge[i],on,out[j],out[i]],[back,edge[i],edge[j],inn,inside[i],inside[j]]);}
    }
    for(let i=0;i<(loin?1:scars.length);i++){
      const {a,y,w,h}=scars[i];
      ilot('levre',a,y,w,h,loin?6:10,.010,.12);
      if(!loin){ilot('cicatrice',a,y-.003,w*.75,h*.62,8,.014,.12);ilot('coeur',a+.018,y+.004,w*.50,h*.24,6,.018,.13);}
    }
    if(!loin)for(let i=0;i<12;i++){
      const a=T*r(),y=.48+4.1*r(),w=.10+.22*r(),h=.035+.09*r();
      ilot(i%3?'gris':'clair',a,y,w,h,6,.0065,.16);
    }
    if(!loin)for(const {a,y,w,h} of scars)for(const s of [-1,1])
      ilot('gris',a+s*.07,y+s*h*1.35,w*.82,h*.24,6,.009,.09);
    // Nord conventionnel -z ; mousse en taches basses asymétriques, jamais en anneau.
    for(let i=0;i<(loin?3:12);i++){
      const a=-Math.PI/2+(r()-.5)*1.55,y=.065+.28*r(),w=.13+.13*r(),h=Math.min(y*.63,.038+.062*r());
      ilot(i%3?'mousse':'mousseClaire',a,y,w,h,6,.008+.005*r(),.12);
    }
    return pieces;
  }
  B.poste[NOM]={placement:{recul:[2,8],pas:4,souplesse:0,rayon:.46,raccord:0},creer};
})(globalThis.BITUME=globalThis.BITUME||{});
