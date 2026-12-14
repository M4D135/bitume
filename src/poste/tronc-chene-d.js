(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='tronc-chene-d', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(v){
    if(typeof v==='number'&&Number.isFinite(v))return v>>>0;
    if(typeof v!=='string')return 548;
    let h=2166136261;for(let i=0;i<v.length;i++)h=Math.imul(h^v.charCodeAt(i),16777619);return h>>>0;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Surfaces fermees, orientation par volume signe (meme pour un anneau concave).
  // Lissage angulaire; aux cassures rentrantes, la normale est bornee au demi-espace de la face.
  function mesh(piece,p,f){
    let vol=0;const origin=p[0];
    for(const [a,b,c] of f)vol+=dot(sub(p[a],origin),cross(sub(p[b],origin),sub(p[c],origin)));
    if(vol<0)for(const t of f)[t[1],t[2]]=[t[2],t[1]];
    const n=p.map(()=>[0,0,0]), faces=[];
    for(const t of f){
      const normal=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));faces.push(normal);
      for(let j=0;j<3;j++){
        const a=t[j],u=sub(p[t[(j+1)%3]],p[a]),v=sub(p[t[(j+2)%3]],p[a]);
        n[a]=add(n[a],mul(normal,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));
      }
    }
    const smooth=n.map(a=>Math.hypot(...a)>1e-10?unit(a):null);
    f.forEach((t,i)=>{const a=faces[i];piece.tri.push([...t.map(j=>p[j]),...t.map(j=>{
      const b=smooth[j];return !b?a:dot(a,b)>.08?b:unit(add(b,mul(a,.12-dot(a,b))));
    })]);});
  }
  function tube(piece,rings){
    const k=rings[0].length,h=rings.length,p=rings.flat(),f=[];
    for(let i=0;i<h-1;i++)for(let j=0;j<k;j++){
      const a=i*k+j,b=i*k+(j+1)%k;f.push([a,b,b+k],[a,b+k,a+k]);
    }
    const center=r=>mul(r.reduce(add,[0,0,0]),1/k);
    const first=p.length;p.push(center(rings[0]),center(rings[h-1]));
    for(let j=0;j<k;j++){
      const b=(j+1)%k,off=(h-1)*k;f.push([first,b,j],[first+1,off+j,off+b]);
    }
    mesh(piece,p,f);
  }
  B.poste[NOM]={placement:{recul:[1.2,5],pas:4.5,souplesse:0,rayon:.98,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), low=o.niveau===1;
      const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
      const moss={printemps:[.041,.057,.024],ete:[.040,.044,.023],automne:[.032,.043,.020],hiver:[.028,.034,.021]}[saison];
      const palette={fond:[.030,.021,.015],brun:[.050,.036,.026],ombre:[.038,.027,.019],gris:[.068,.052,.040],rousse:[.062,.039,.025],poussiere:[.084,.069,.052],mousse:moss};
      if(low)palette.fond=palette.fond.map((v,i)=>v+.10*(moss[i]-[.032,.043,.020][i]));
      const pieces=[], by=Object.create(null);
      const piece=nom=>by[nom]||(pieces.push(by[nom]={nom:'poste-'+NOM+'-'+nom,tri:[],mat:nom==='mousse'?27:26,couleur:palette[nom].slice(),groupe:NOM}),by[nom]);
      const random=(fam,i)=>rng(s^Math.imul(fam,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
      const r=random(1,0), phase=r()*TAU, lean=(r()-.5)*.045, leanZ=(r()-.5)*.035;
      const center=y=>[lean*y/5+.017*Math.sin(y*1.1+phase)*Math.sin(y*.6),y,leanZ*y/5+.014*Math.sin(y*1.4-phase)*Math.sin(y*.6)];
      const radius=y=>.282+.060*Math.exp(-y/.38)-.010*y/5+.010*Math.sin(y*1.35+phase)*Math.sin(Math.PI*y/5);
      const pos=(a,y,rad)=>add(center(y),[Math.cos(a)*rad,0,Math.sin(a)*rad]);
      // Coeur sombre au fond des crevasses, sous les plaques, sans coupe claire.
      const sides=low?10:22, layers=low?3:9;
      tube(piece('fond'),Array.from({length:layers},(_,i)=>{
        const y=5*Math.pow(i/(layers-1),1.45);
        return Array.from({length:sides},(_,j)=>{const a=phase+j*TAU/sides;return pos(a,y,radius(y)+.010*Math.sin(5*a+y*.8)+.004*Math.sin(9*a-y*2));});
      }));
      const teintes=['brun','ombre','gris','rousse','brun','brun','ombre'];
      // Quinze bandes de rhytidome, chacune interrompue en quatre ecailles decalees.
      // Les ecailles s'enfoncent dans le coeur; aucun panneau flottant.
      for(let i=0;i<15;i++){
        const q=random(2,i), az=phase+i*TAU/15+(q()-.5)*.055;
        const width=.140+.055*q(), drift=(q()-.5)*.24, bulge=.048+.022*q(), p=q()*TAU;
        const breaks=[0,.63+1.01*q(),2.02+.83*q(),3.42+.91*q(),5];
        const skin=teintes[Math.floor(q()*teintes.length)];
        const count=low?1:4;
        for(let seg=0;seg<count;seg++){
          const t=random(3,i*4+seg), start=low?0:breaks[seg]+(seg?.012:0), end=low?5:breaks[seg+1]-(seg<3?.014:0);
          const tint=seg===1&&i%5===0?'gris':skin, pp=piece(tint), before=pp.tri.length;
          const rings=Array.from({length:3},(_,j)=>{
            const f=j/2, y=start+(end-start)*f;
            const a=az+drift*y/5+.061*Math.sin(y*1.85+p)+.034*Math.sin(y*3.3-p);
            const w=width*(.71+.46*t())*(j===0||j===2? .78:1.12);
            const base=radius(y), relief=bulge*(.68+.37*t())*(.87+.13*Math.sin(y*2+p));
            // Profil angulaire asymetrique: face ancienne, crete arrondie, tranche ebréchee.
            const profile=low?[[-1,-.068],[-.66,relief],[.60,relief*.80],[1,-.068]]:
              [[-1,-.068],[-1,.006],[-.67,relief*.84],[-.12,relief*.52],[.26,relief],[1,.012],[1,-.068]];
            return profile.map(([u,dr],k)=>{
              const yy=(!low&&y>0&&y<5)?Math.max(0,Math.min(5,y+(.052*Math.sin(3*u+p)+.042*u)*Math.sin(Math.PI*y/5))):y;
              return pos(a+u*w,yy,base+dr+(k>0&&k<profile.length-1?.008*(t()-.5):0));
            });
          });
          tube(pp,rings);
          if(!low&&i%3!==1&&seg!==3){
            // Petites pellicules d'usure en relief, ancrees dans une vraie face exterieure.
            const idx=before+14+2*(2+((i+seg)%2)), tri=pp.tri[idx];
            const [a,b,c]=tri, n=unit(cross(sub(b,a),sub(c,a))), m=mul(add(add(a,b),c),1/3);
            const pts=[mix(m,a,.49),mix(m,b,.37),mix(m,c,.53)].map(v=>add(v,mul(n,.0017)));
            pts.push(add(m,mul(n,-.004)));
            mesh(piece(seg===0&&i%3===0?'mousse':'poussiere'),pts,[[0,1,2],[0,3,1],[1,3,2],[2,3,0]]);
          }
        }
      }
      // Contreforts radiculaires irreguliers, a demi enfouis (tangence y=0).
      for(let i=0;i<7;i++){
        const q=random(4,i), a=phase+i*TAU/7+(q()-.5)*.32;
        const length=(i%3===2?.48:.63)+.25*q(), height=.26+.33*q(), width=.084+.071*q(), curl=(q()-.5)*.92;
        const stations=low?[0,.48,1]:[0,.25,.58,1];
        const n=low?4:8, rings=stations.map(t=>{
          const rad=.17+(length-.17)*t, ang=a+curl*t*t, h=.017+height*Math.pow(1-t,1.85);
          const w=.012+width*Math.pow(1-t,.76), cx=Math.cos(ang)*rad, cz=Math.sin(ang)*rad;
          return Array.from({length:n},(_,j)=>{
            const f=j*TAU/n, side=Math.cos(f)*w*(1+.14*Math.sin(f+a)), yy=h*(1+Math.sin(f))/2;
            return [cx-Math.sin(ang)*side,yy,cz+Math.cos(ang)*side];
          });
        });
        tube(piece(i%3===0?'ombre':'brun'),rings);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
