(function(B){'use strict';B.poste=B.poste||{};
  // Tableau de bord de monoplace : z = largeur, x négatif côté pilote.
  const NOM='tableau-bord-e', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const q=v=>Math.round(v*1e10)/1e10;
  const CY=.105, TOP=.198, ROLL=.005;
  const holes=[[-.108,.0275],[0,.055],[.108,.0275]];
  const screws=[[-.239,.091],[-.194,.047],[-.064,.163],[.064,.163],[.194,.047],[.239,.091],[-.079,.039],[.079,.039]];
  const switches=[[-.164,.083],[.164,.083]];
  const top=z=>TOP-.069*Math.pow(Math.abs(z)/.275,1.65);
  const bottom=z=>.016*Math.pow(Math.abs(z)/.275,1.3);
  const xFace=(z,y)=>-.016-.020*(z/.275)**2+.024*y/TOP+.005*(y/TOP)**2;
  const P=(z,y,depth=0)=>[xFace(z,y)+depth,y,z];
  const N=(z,y)=>unit([-1,.024/TOP+.010*y/(TOP*TOP),-.040*z/(.275*.275)]);
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g!=='string')return 46;let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
  function hash(x,y,s){let h=Math.imul(x^s,0x45d9f3b)^Math.imul(y,0x9e3779b1);h=Math.imul(h^(h>>>16),0x7feb352d);h=Math.imul(h^(h>>>15),0x846ca68b);return ((h^(h>>>16))>>>0)/4294967296;}
  function tri(p,a,b,c,na,nb,nc){const f=unit(cross(sub(b,a),sub(c,a)));const n=v=>v&&dot(v,f)>1e-5?v:f;
    p.tri.push([a,b,c,n(na),n(nb),n(nc)]);}
  function quad(p,a,b,c,d,na,nb,nc,nd){tri(p,a,b,c,na,nb,nc);tri(p,a,c,d,na,nc,nd);}
  // Revolutions fermées. L'axe est orienté du pied vers le pilote.
  function tourne(p,base,axe,profil,n,phase=0){const w=unit(axe),u=unit(cross(Math.abs(w[1])<.9?[0,1,0]:[0,0,1],w)),v=cross(w,u);
    const dirs=Array.from({length:n},(_,i)=>add(mul(u,Math.cos(phase+i*TAU/n)),mul(v,Math.sin(phase+i*TAU/n))));
    const rings=profil.map(([h,r])=>dirs.map(d=>add(add(base,mul(w,h)),mul(d,r))));
    for(let k=0;k<rings.length-1;k++){const a=rings[k],b=rings[k+1],dr=profil[k+1][1]-profil[k][1],dh=profil[k+1][0]-profil[k][0];
      const ns=dirs.map(d=>unit(add(mul(d,dh),mul(w,-dr))));
      for(let i=0;i<n;i++){const j=(i+1)%n;quad(p,a[i],a[j],b[j],b[i],ns[i],ns[j],ns[j],ns[i]);}}
    const a=rings[0],b=rings[rings.length-1];for(let i=1;i<n-1;i++){tri(p,a[0],a[i+1],a[i],mul(w,-1),mul(w,-1),mul(w,-1));tri(p,b[0],b[i],b[i+1],w,w,w);}}
  function losange(p,base,axe,r,h){const w=unit(axe),u=unit(cross([0,0,1],w)),v=cross(w,u);
    const a=add(base,mul(w,-.0004)),b=add(base,mul(w,h)),ring=[u,v,mul(u,-1),mul(v,-1)].map(d=>add(base,mul(d,r)));
    for(let i=0;i<4;i++){const j=(i+1)%4;tri(p,a,ring[j],ring[i]);tri(p,b,ring[i],ring[j],w,w,w);}}
  B.poste[NOM]={placement:{recul:[0,0],pas:.55,souplesse:0,rayon:.28,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},low=o.niveau===1,s=seed(o.graine),pieces=[];
    const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
    const body=piece('coque-craquelee',7.375,[.022,.020,.018]);
    const fast=piece('huit-vis-brunies',1.125,[.060,.052,.045]);
    const bezel=piece('embases-interrupteurs',1.125,[.100,.085,.072]);
    const lever=piece('deux-bascules',7,[.038,.036,.034]);
    const face=[];
    const edgeZ=[-.275,-.068,.068,.275], m=low?1:3, n=8*m;
    for(let k=0;k<3;k++){
      const [zc,r]=holes[k],l=edgeZ[k],h=edgeZ[k+1];
      const outline=[[h,CY],[h,top(h)],[zc,top(zc)],[l,top(l)],[l,CY],[l,bottom(l)],[zc,bottom(zc)],[h,bottom(h)]];
      const front=[],rear=[],mid=[],inner=[],back=[],norm=[],rad=[];
      for(let i=0;i<n;i++){
        const e=Math.floor(i/m),t=(i%m)/m;let [z,y]=mix(outline[e],outline[(e+1)%8],t);
        z=q(z);y=q(e===1||e===2?top(z):e===5||e===6?bottom(z):y);
        // Le bord roulé est une vraie tranche, non un liseré peint.
        const isEnd=Math.abs(z)>.27499, atTop=Math.abs(y-top(z))<1e-8,atBottom=Math.abs(y-bottom(z))<1e-8;
        if(isEnd){const f=Math.abs(y-CY)/(y>CY?top(z)-CY:CY-bottom(z));z=q(z-Math.sign(z)*.018*f*f);if(atTop)y=q(top(z));if(atBottom)y=q(bottom(z));}
        let zi=isEnd?z-Math.sign(z)*ROLL:z,yi=atTop?y-ROLL:atBottom?y+ROLL:y;
        zi=q(zi);yi=q(yi);
        front.push(P(zi,yi));rear.push(P(zi,yi,.012));mid.push(P(z,y,.004));norm.push(N(zi,yi));
        const a=i*TAU/n,zz=q(zc+r*Math.cos(a)),yy=q(CY+r*Math.sin(a));
        inner.push(P(zz,yy));back.push(P(zz,yy,.012));rad.push([0,-Math.sin(a),-Math.cos(a)]);
      }
      for(let i=0;i<n;i++){
        const j=(i+1)%n,e=Math.floor(i/m),A=inner[i],B=front[i],C=front[j],D=inner[j];
        const na=N(A[2],A[1]),nd=N(D[2],D[1]);
        if(low&&k===1){
          // 16 côtés au compte-tours même de loin, sans subdiviser le carénage.
          const a=(i+.5)*TAU/n,z=q(zc+r*Math.cos(a)),y=q(CY+r*Math.sin(a));
          const M=P(z,y),MB=P(z,y,.012),nm=N(z,y),rm=[0,-Math.sin(a),-Math.cos(a)];
          const faces=[[A,B,M,na,norm[i],nm],[B,C,M,norm[i],norm[j],nm],[C,D,M,norm[j],nd,nm]];
          for(const [a,b,c,u,v,w] of faces){tri(body,a,b,c,u,v,w);face.push([a,b,c]);}
          const rev=v=>mul(v,-1);
          tri(body,back[i],MB,rear[i],rev(na),rev(nm),rev(norm[i]));
          tri(body,rear[i],MB,rear[j],rev(norm[i]),rev(nm),rev(norm[j]));
          tri(body,rear[j],MB,back[j],rev(norm[j]),rev(nm),rev(nd));
          quad(body,A,M,MB,back[i],rad[i],rm,rm,rad[i]);
          quad(body,M,D,back[j],MB,rm,rad[j],rad[j],rm);
        }else{
          quad(body,A,B,C,D,na,norm[i],norm[j],nd);face.push([A,B,C],[A,C,D]);
          quad(body,back[i],back[j],rear[j],rear[i],mul(na,-1),mul(nd,-1),mul(norm[j],-1),mul(norm[i],-1));
          quad(body,inner[i],inner[j],back[j],back[i],rad[i],rad[j],rad[j],rad[i]);
        }
        if((e===0||e===7)&&k!==2||(e===3||e===4)&&k!==0)continue;
        const a=front[i],b=front[j],c=mid[j],d=mid[i];
        const outward=unit([0,-(c[2]-d[2]),c[1]-d[1]]);
        quad(body,b,a,d,c,norm[j],norm[i],unit(add(outward,mul(norm[i],.18))),unit(add(outward,mul(norm[j],.18))));
        quad(body,c,d,rear[i],rear[j],outward,outward,mul(norm[i],-1),mul(norm[j],-1));
      }
    }
    // Projection exacte sur les triangles de la face avant, y compris au LOD.
    function surface(z,y){for(const [a,b,c] of face){const v=b[2]-a[2],w=c[2]-a[2],r=b[1]-a[1],t=c[1]-a[1],d=v*t-w*r;
      const u=((z-a[2])*t-(y-a[1])*w)/d,j=(v*(y-a[1])-r*(z-a[2]))/d;
      if(u>=-1e-8&&j>=-1e-8&&u+j<=1+1e-8)return a[0]+u*(b[0]-a[0])+j*(c[0]-a[0]);}return null;}
    function mount(z,y){const x=surface(z,y);return [x===null?xFace(z,y):x,y,z];}
    const slot=low?null:piece('fentes-vis',7,[.010,.009,.008]);
    screws.forEach(([z,y],i)=>{const b=mount(z,y),w=N(z,y),a=hash(i,31,s)*Math.PI;
      if(low){losange(fast,b,w,.0047,.0018);return;}
      tourne(fast,add(b,mul(w,-.0005)),w,[[0,.0048],[.0014,.0048],[.0023,.0036]],8,a);
      const u=unit(cross([0,0,1],w)),v=cross(w,u),d=add(mul(u,Math.cos(a)),mul(v,Math.sin(a))),t=cross(w,d),c=add(b,mul(w,.0019));
      const A=add(add(c,mul(d,-.0028)),mul(t,-.00048)),B=add(add(c,mul(d,.0028)),mul(t,-.00048)),C=add(add(c,mul(d,.0028)),mul(t,.00048)),D=add(add(c,mul(d,-.0028)),mul(t,.00048));quad(slot,A,B,C,D,w,w,w,w);
    });
    switches.forEach(([z,y],i)=>{const b=mount(z,y),w=N(z,y),d=unit(add(w,[0,i?-.55:.55,0]));
      if(low){losange(bezel,b,w,.009,.002);tourne(lever,add(b,mul(w,.001)),d,[[0,.0036],[.019,.0027]],4);}
      else{tourne(bezel,add(b,mul(w,-.0006)),w,[[0,.009],[.002,.009],[.0035,.0067]],8);tourne(lever,add(b,mul(w,.002)),d,[[0,.0044],[.012,.0031],[.019,.0041],[.023,.0031]],8);}
    });
    if(!low){
      const crack=piece('microcraquelures',7,[.015,.0135,.012]);
      // Réseau hexagonal irrégulier, localement interrompu comme un vieux vinyle.
      // Quelques dixièmes de mm de largeur ; aucune texture ni dépendance.
      const radius=.0108,seen=new Set();
      const clear=(z,y)=>holes.every(([c,r])=>Math.hypot(z-c,y-CY)>r+.0025)&&screws.every(([c,d])=>Math.hypot(z-c,y-d)>.007)&&switches.every(([c,d])=>Math.hypot(z-c,y-d)>.013);
      function point(z,y){const i=Math.round(z/radius*100),j=Math.round(y/radius*100);
        return [q(z+(hash(i,j,s)-.5)*radius*.62),q(y+(hash(i,j,s^0x12ab)-.5)*radius*.62)];}
      function stripe(a,b){const dz=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dz,dy),half=.00015;
        if(len<.002||crack.tri.length>=1048)return;const d=[-dy/len*half,dz/len*half],pts=[add(a,mul(d,-1)),add(b,mul(d,-1)),add(b,d),add(a,d)];
        if(!pts.every(p=>clear(...p)))return;const xs=pts.map(p=>surface(...p));if(xs.some(x=>x===null))return;
        const v=pts.map(([z,y],i)=>[xs[i]-.00016,y,z]);quad(crack,...v,...pts.map(p=>N(...p)));}
      for(let i=-19;i<=19;i++)for(let j=-1;j<=13;j++){
        const z=radius*Math.sqrt(3)*(i+(j%2? .5:0)),y=radius*1.5*j;
        const hex=Array.from({length:6},(_,k)=>point(z+radius*Math.cos(Math.PI/6+k*TAU/6),y+radius*Math.sin(Math.PI/6+k*TAU/6)));
        for(let k=0;k<6;k++){const a=hex[k],b=hex[(k+1)%6],key=[a.join(','),b.join(',')].sort().join(':');if(seen.has(key))continue;seen.add(key);
          if(hash(Math.round(a[0]*1e5),Math.round(b[1]*1e5),s)<.72)stripe(a,b);}
      }
    }
    return pieces.filter(p=>p.tri.length);
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
