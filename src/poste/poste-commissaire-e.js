(function(B){'use strict';B.poste=B.poste||{};
  const NOM='poste-commissaire-e';
  const palette={
    gris:[26,[.166,.158,.145]], clair:[26,[.205,.198,.181]],
    moyen:[26,[.139,.132,.121]], sombre:[26,[.102,.095,.086]],
    bout:[26,[.245,.213,.174]], fente:[26,[.068,.063,.056]],
    toit:[7,[.073,.076,.073]], joint:[7,[.097,.099,.094]],
    zinc:[1.125,[.25,.25,.23]], pierre:[23,[.116,.114,.103]]
  };
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  B.poste[NOM]={placement:{recul:[1.4,3.8],pas:35,souplesse:0,rayon:Math.SQRT2,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1;
    let h=seed(o.graine);
    function r(){h=(h+0x6d2b79f5)>>>0;let t=Math.imul(h^(h>>>15),1|h);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;}
    const pieces=[], registre=Object.create(null);
    function piece(k){if(!registre[k]){const [mat,c]=palette[k];registre[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:c.slice(),groupe:NOM};pieces.push(registre[k]);}return registre[k];}
    function bois(){const t=r();return t<.24?'clair':t<.58?'gris':t<.94?'moyen':'sombre';}
    // Prismes convexes : arêtes franches sur les coupes, chanfreins lissés sur les montants.
    function volume(k,p,faces,lisse){
      const c=mul(p.reduce(add,[0,0,0]),1/p.length), tri=piece(k).tri;
      const ns=p.map(()=>[0,0,0]);
      const fs=faces.map(f=>{let ids=f.slice(),n=unit(cross(sub(p[ids[1]],p[ids[0]]),sub(p[ids[2]],p[ids[0]])));
        if(dot(n,sub(p[ids[0]],c))<0){ids.reverse();n=mul(n,-1);}
        if(lisse&&f.length===4)for(const i of ids)ns[i]=add(ns[i],n);
        return [ids,n];});
      for(const [ids,n] of fs){const normal=i=>lisse&&ids.length===4&&dot(ns[i],n)>0?unit(ns[i]):n;
        for(let i=1;i<ids.length-1;i++){const a=ids[0],b=ids[i],d=ids[i+1];tri.push([p[a],p[b],p[d],normal(a),normal(b),normal(d)]);}}
    }
    function prisme(k,a,b,u,v,w,d,ch=0){
      const q=ch? [[-w+ch,-d],[w-ch,-d],[w,-d+ch],[w,d-ch],[w-ch,d],[-w+ch,d],[-w,d-ch],[-w,-d+ch]]:[[-w,-d],[w,-d],[w,d],[-w,d]];
      const n=q.length,p=[],f=[];
      for(const c of [a,b])for(const [x,y] of q)p.push(add(c,add(mul(u,x),mul(v,y))));
      f.push(q.map((_,i)=>i),q.map((_,i)=>n+i));
      for(let i=0;i<n;i++){const j=(i+1)%n;f.push([i,j,j+n,i+n]);}
      // Les caps octogonaux restent plats ; les côtés lissent seulement le chanfrein.
      volume(k,p,f,ch>0);
    }
    function box(k,x0,y0,z0,x1,y1,z1,pente=0){
      const p=[];for(const x of [x0,x1])for(const y of [y0,y1])for(const z of [z0,z1])p.push([x,y+pente*x,z]);
      volume(k,p,[[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]],false);
    }
    function gerce(k,c,u,v,n,w,l){
      const p=[add(c,mul(n,-.002)),add(c,mul(n,.001)),add(c,mul(v,-l*.42)),add(c,mul(u,w)),add(c,mul(v,l*.58)),add(c,mul(u,-w))];
      volume(k,p,[[0,2,3],[0,3,4],[0,4,5],[0,5,2],[1,3,2],[1,4,3],[1,5,4],[1,2,5]],false);
    }
    function beam(k,a,b,w,d,ch=0){const t=unit(sub(b,a)),u=unit(cross(t,Math.abs(t[2])<.95?[0,0,1]:[0,1,0]));prisme(k,a,b,u,cross(t,u),w/2,d/2,ch);}
    const pente=.20, dessous=x=>2.432+pente*x;
    // Emprise totale, escalier compris : x et z dans [-1,1].
    // Quatre pieds ancrés, plateforme à 56 cm, montants continus jusqu'au toit.
    for(const x of [-.84,.29])for(const z of [-.81,.81]){
      if(!loin)box('pierre',x-.065,0,z-.065,x+.065,.064,z+.065);
      prisme('gris',[x,loin?0:.062,z],[x,dessous(x),z],[1,0,0],[0,0,1],.047,.047,loin?0:.006);
    }
    if(loin)box('gris',-.93,.465,-.90,.38,.56,.90);
    else{box('sombre',-.93,.465,-.90,.38,.52,.90);for(let j=0;j<12;j++){const z=-.90+j*.15;box(bois(),-.93,.52,z+.002,.38,.56,z+.148);}}
    // Fond coupe-vent, deux côtés à mi-hauteur, visibilité libre en direction de la piste.
    if(loin){box('moyen',-.89,.56,-.80,-.855,2.18,-.003);box('gris',-.89,.56,.003,-.855,2.18,.80);for(const s of [-1,1])box(bois(),-.83,.56,s*.81-.018,.29,1.31,s*.81+.018);}
    else{
      for(let j=0;j<13;j++){const z=-.80+j*1.6/13;box(bois(),-.89,.56,z+.002,-.852,2.18,z+1.6/13-.002);}
      for(const s of [-1,1])for(let j=0;j<9;j++){const x=-.83+j*1.12/9;box(bois(),x+.002,.56,s*.81-.019,x+1.12/9-.002,1.30,s*.81+.019);}
      for(const s of [-1,1])box('sombre',-.84,.66,s*.77-.025,.29,.73,s*.77+.025);
      for(const x of [-.84,.29])beam('sombre',[x,.16,-.76],[x,.47,.74],.055,.052);
      for(const z of [-.81,.81])beam('sombre',[-.84,.15,z],[.29,.465,z],.05,.05);
    }
    // Rambarde frontale divisée par le passage de 68 cm ; lisses latérales.
    for(const s of [-1,1]){
      const z=s*.36, ext=s*.81;
      box('gris',.25,.56,z-.035,.32,1.45,z+.035);
      box('clair',.235,1.37,Math.min(z,ext)-.02,.325,1.45,Math.max(z,ext)+.02);
      box('moyen',.26,.91,Math.min(z,ext),.30,.98,Math.max(z,ext));
      box('clair',-.89,1.31,ext-.044,.34,1.38,ext+.044);
      if(!loin){beam('gris',[.29,1.99,ext],[-.02,2.38,ext],.055,.052);beam('gris',[-.84,1.87,ext],[-.52,2.285,ext],.055,.052);}
    }
    // Quatre marches (14 cm) et limons inclinés, sans faux bloc plein.
    for(let i=0;i<4;i++){const x=.98-i*.155,y=.14*(i+1);box(loin?'gris':bois(),x-.155,y-.045,-.345,x+.020,y,.345);}
    for(const s of [-1,1]){
      const z=s*.30;beam('sombre',[.927,.045,z],[.365,.475,z],.085,.065);
      box('gris',.90,.10,s*.35-.028,.956,.94,s*.35+.028);
      beam('clair',[.93,.94,s*.35],[.285,1.44,s*.35],.065,.070,loin?0:.005);
    }
    // Toit monopente en zinc patiné, bandeau, plis debout peu coûteux.
    if(!loin)for(const z of [-.81,.81])box('gris',-.89,2.36,z-.043,.34,2.43,z+.043,pente);
    box('toit',-1,2.432,-1,.58,2.484,1,pente);
    if(loin)box('sombre',-.995,2.363,-.982,.575,2.431,.982,pente);
    else{
      for(const z of [-.957,.957])box('sombre',-.995,2.363,z-.025,.575,2.431,z+.025,pente);
      for(const x of [-.968,.548])box('sombre',x-.025,2.363,-.931,x+.025,2.431,.931,pente);
      box('zinc',-.999,2.421,-.985,-.982,2.482,.985,pente);
      box('zinc',.558,2.420,-.985,.579,2.483,.985,pente);
    }
    if(!loin){
      for(let j=1;j<8;j++){const z=-1+j*.25;box('joint',-.997,2.484,z-.008,.535,2.493,z+.008,pente);}
      // Pas de sommet au-dessus des 2,60 m : la rive haute termine à x=.58.
      for(const s of [-1,1])box('zinc',-.999,2.428,s*.985-.013,.579,2.483,s*.985+.013,pente);
      for(let j=0;j<4;j++){const z=-.75+j*.5;box('bout',-.96,2.33,z-.037,.53,2.36,z+.037,pente);}
      // Gerces longitudinales étroites, en surface, jamais une texture plaquée.
      for(let j=0;j<13;j++){
        const z=-.80+(j+.50)*1.6/13+(r()-.5)*.045, y=.69+r()*.63;
        gerce('fente',[-.89,y+.17,z],[0,0,1],[0,1,0],[-1,0,0],.0018,.16+r()*.46);
        gerce(j%3?'moyen':'fente',[-.852,y+.23,z+.019],[0,0,1],[0,1,0],[1,0,0],.0025,.13+r()*.38);
        if(j%3===0)gerce('sombre',[-.852,1.63+r()*.30,z],[0,0,1],[0,1,0],[1,0,0],.008,.031);
        for(const y of [.64,2.12])gerce('zinc',[-.89,y,z],[0,0,1],[0,1,0],[-1,0,0],.0035,.007);
      }
      for(const s of [-1,1])for(let j=0;j<9;j++){
        const x=-.83+(j+.5)*1.12/9+(r()-.5)*.035,y=.63+r()*.18,z=s*.831;
        gerce('fente',[x,y+.14,s*.829],[1,0,0],[0,1,0],[0,0,s],.0018,.18+r()*.25);
        if(j%3===0)gerce('sombre',[x+.02,1.1,s*.829],[1,0,0],[0,1,0],[0,0,s],.007,.034);
      }
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
