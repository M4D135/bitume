(function(B){'use strict';
  B.poste=B.poste||{};
  const TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  // Primitives convexes fermées : orientation extérieure et normales pondérées par angle.
  function mesh(p,rings,plat=false){
    const n=rings[0].length,k=rings.length,v=rings.flat(),f=[];
    for(let i=1;i<n-1;i++)f.push([0,i+1,i],[(k-1)*n,(k-1)*n+i,(k-1)*n+i+1]);
    for(let j=0;j<k-1;j++)for(let i=0;i<n;i++){
      const a=j*n+i,b=j*n+(i+1)%n;f.push([a,b,b+n],[a,b+n,a+n]);
    }
    const c=mul(v.reduce(add,[0,0,0]),1/v.length),ns=v.map(()=>[0,0,0]);
    const normals=f.map(t=>{
      let q=cross(sub(v[t[1]],v[t[0]]),sub(v[t[2]],v[t[0]]));
      if(dot(q,sub(v[t[0]],c))<0){[t[1],t[2]]=[t[2],t[1]];q=mul(q,-1);}
      q=unit(q);
      for(let j=0;j<3;j++){
        const a=t[j],u=sub(v[t[(j+1)%3]],v[a]),w=sub(v[t[(j+2)%3]],v[a]);
        ns[a]=add(ns[a],mul(q,Math.atan2(Math.hypot(...cross(u,w)),dot(u,w))));
      }
      return q;
    });
    const smooth=ns.map(unit);
    f.forEach((t,i)=>p.tri.push([...t.map(j=>v[j]),...t.map(j=>!plat&&dot(smooth[j],normals[i])>1e-7?smooth[j]:normals[i])]));
  }
  function box(p,a,b){
    mesh(p,[a[0],b[0]].map(x=>[[x,a[1],a[2]],[x,b[1],a[2]],[x,b[1],b[2]],[x,a[1],b[2]]]),true);
  }
  function round(p,a,b,profile,n,phase=0){
    const w=unit(sub(b,a)),u=unit(cross(w,Math.abs(w[1])<.9?[0,1,0]:[1,0,0])),v=cross(w,u);
    mesh(p,profile.map(([t,r])=>Array.from({length:n},(_,i)=>{
      const q=phase+TAU*i/n;return add(add(a,mul(sub(b,a),t)),add(mul(u,r*Math.cos(q)),mul(v,r*Math.sin(q))));
    })));
  }
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  B.poste['housse-phare']={
    placement:{recul:[0,0],pas:.25,souplesse:0,rayon:.20,raccord:0},
    // Ouverture continue : 0 fermé, 1 relevé à 145 degrés (défaut).
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
      const t=Number.isFinite(o.ouverture)?Math.max(0,Math.min(1,o.ouverture)):1;
      const angle=t*145*Math.PI/180,cs=Math.cos(angle),sn=Math.sin(angle);
      const h=seed(o.graine),patine=((Math.imul(h^0x9e3779b9,0x85ebca6b)>>>0)/4294967296-.5)*.006;
      const pieces=[];
      const piece=(nom,mat,couleur)=>{const p={nom:'poste-housse-phare-'+nom,tri:[],mat,couleur,groupe:'housse-phare'};pieces.push(p);return p;};
      const pivot=[.064,.124,0];
      const rotate=([x,y,z])=>[pivot[0]+x*cs-y*sn,pivot[1]+x*sn+y*cs,z];
      const cap=piece('cache-carbone',7.125,[.022+patine,.024+patine,.026+patine]);
      // Cache 200 x 120 mm : panneau à coins arrondis, chanfreins et peau bombée.
      if(loin){mesh(cap,[-.002,.006].map(x=>[[-.12,-.1],[0,-.1],[0,.1],[-.12,.1]].map(([y,z])=>rotate([x,y,z]))));}
      else{
        const contour=(inset)=>{
          const ry=.06-inset,rz=.1-inset,r=.010-inset*.55,pts=[];
          for(let j=0;j<4;j++){
            const q=j*Math.PI/2,cy=Math.cos(q+Math.PI/4)>0?ry-r:-ry+r,cz=Math.sin(q+Math.PI/4)>0?rz-r:-rz+r;
            for(let i=0;i<3;i++){const a=q+i*Math.PI/4;pts.push([-.06+cy+r*Math.cos(a),cz+r*Math.sin(a)]);}
          }
          return pts;
        };
        mesh(cap,[[-.003,.003],[-.001,0],[.005,0],[.009,.004]].map(([x,s])=>contour(s).map(([y,z])=>rotate([x,y,z]))));
      }
      const base=piece('support',7.375,[.018,.020,.023]);
      box(base,[-.066,0,-.096],[.059,.006,.096]);
      const chrome=piece('cerclage-poli',1.25,[.65,.68,.71]);
      const axeA=[-.044,.063,0],axeB=[.052,.063,0];
      if(loin)round(chrome,axeA,axeB,[[0,.040],[1,.050]],6);
      else{
        const corps=piece('cuvelage',7.375,[.032,.034,.038]);
        round(corps,axeA,[.036,.063,0],[[0,.031],[.62,.043],[1,.049]],12);
        round(chrome,[.030,.063,0],[.055,.063,0],[[0,.048],[.25,.051],[.8,.051],[1,.047]],16);
      }
      // Optique opaque de substitution : aucun matériau transparent dans le contrat.
      const opt=piece('optique',17,[.45,.52,.57]);
      if(loin){
        const ring=Array.from({length:6},(_,i)=>{const a=TAU*i/6;return [.053,.063+.044*Math.cos(a),.044*Math.sin(a)];});
        // Double cône très peu bombé, deux éventails de six triangles.
        const front=[.0595,.063,0],back=[.049,.063,0];
        for(let i=0;i<6;i++){
          const a=ring[i],b=ring[(i+1)%6],na=unit([.8,a[1]-.063,a[2]]),nb=unit([.8,b[1]-.063,b[2]]);
          opt.tri.push([front,a,b,[1,0,0],na,nb],[back,b,a,[-1,0,0],[-1,0,0],[-1,0,0]]);
        }
      }else round(opt,[.051,.063,0],[.0595,.063,0],[[0,.046],[.55,.043],[1,.029]],18);
      const servo=piece('servo',7.375,[.045,.047,.050]);
      box(servo,[-.054,.006,.058],[-.016,.043,.089]);
      const a=[-.027,.039,.074],b=rotate([loin?-.002:-.010,-.032,.074]);
      const metal=piece('tige-verin',1.125,[.39,.42,.45]);
      if(loin)round(metal,a,b,[[0,.005],[1,.004]],3);
      else{
        const tube=piece('corps-verin',7,[.075,.079,.084]);
        const m=add(a,mul(unit(sub(b,a)),.040));
        round(tube,a,m,[[0,.008],[1,.007]],6);
        round(metal,m,b,[[0,.0036],[1,.0036]],6);
        const charniere=piece('charniere',1.125,[.31,.33,.36]);
        // Fourche de liaison collée au dos du cache, sans traverser sa peau.
        mesh(charniere,[-.015,-.002].map(x=>[[-.042,.066],[-.020,.066],[-.020,.082],[-.042,.082]].map(([y,z])=>rotate([x,y,z]))),true);
        const projecteur=piece('projecteur',1.25,[.33,.42,.48]);
        round(projecteur,[.0585,.063,0],[.0604,.063,0],[[0,.019],[1,.014]],10);
        round(charniere,[.062,.124,-.082],[.062,.124,.082],[[0,.0045],[1,.0045]],8);
        const equerres=piece('equerres',1.125,[.085,.092,.10]);
        for(const z of [-.077,.077])round(equerres,[.014,.004,z],[.062,.124,z],[[0,.008],[1,.0055]],4,Math.PI/4);
        const vis=piece('fixations',1.125,[.36,.38,.40]);
        for(const z of [-.077,.077])round(vis,[-.043,.006,z],[-.043,.010,z],[[0,.004],[1,.004]],6);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
