(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='about-glissiere-d';
  const P={acier:[1.125,[.34,.29,.25]],support:[1.125,[.235,.209,.179]],
    fixation:[1.125,[.39,.35,.30]],usure:[1.125,[.46,.42,.36]],
    poussiere:[18.125,[.255,.217,.177]],oxyde:[18.125,[.185,.151,.117]],
    fond:[7.375,[.058,.050,.042]],reflechissant:[17,[.53,.39,.19]]};
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const clamp=t=>Math.max(0,Math.min(1,t)), doux=t=>{t=clamp(t);return t*t*(3-2*t);};
  const TAU=2*Math.PI;
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 569;
  }
  function alea(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Normales par angle de coin, sans rabattre les lèvres de tôle sur les faces.
  // Les indices sont orientés par construction, y compris les replis concaves.
  function mesh(p,v,f,dur){
    const n=v.map(()=>[0,0,0]);
    const face=f.map(t=>unit(cross(sub(v[t[1]],v[t[0]]),sub(v[t[2]],v[t[0]]))));
    for(let i=0;i<f.length;i++)for(let j=0;j<3;j++){
      const t=f[i],k=t[j],a=sub(v[t[(j+1)%3]],v[k]),b=sub(v[t[(j+2)%3]],v[k]);
      n[k]=add(n[k],mul(face[i],Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));
    }
    const nn=n.map(a=>Math.hypot(...a)>1e-12?unit(a):[0,1,0]);
    for(let i=0;i<f.length;i++){
      const t=f[i],d=face[i];
      p.tri.push(t.map(j=>v[j]).concat(t.map(j=>!dur&&dot(nn[j],d)>.14?nn[j]:d)));
    }
  }
  const quad=(f,a,b,c,d)=>f.push([a,b,c],[a,c,d]);
  // Balayage d'un profil fermé orienté : les anneaux du nez tournent vers l'arrière.
  function loft(p,rings,cap,dur){
    const v=rings.flat(), m=rings[0].length,f=[];
    for(let i=0;i<rings.length-1;i++)for(let j=0;j<m;j++){
      const a=i*m+j,b=i*m+(j+1)%m;quad(f,a,b,b+m,a+m);
    }
    const last=v.length-m;
    for(const [a,b,c] of cap){f.push([c,b,a],[a+last,b+last,c+last]);}
    mesh(p,v,f,dur);
  }
  function boite(p,x0,x1,y0,y1,z0,z1){
    const ring=x=>[[x,y0,z0],[x,y1,z0],[x,y1,z1],[x,y0,z1]];
    loft(p,[ring(x0),ring(x1)],[[0,1,2],[0,2,3]],true);
  }
  function cyl(p,x,y,z0,z1,r,n,phase){
    const v=[],f=[];
    for(const z of [z0,z1])for(let i=0;i<n;i++){
      const a=phase+TAU*i/n;v.push([x+r*Math.cos(a),y+r*Math.sin(a),z]);
    }
    for(let i=0;i<n;i++){const j=(i+1)%n;quad(f,i,j,j+n,i+n);}
    for(let i=1;i<n-1;i++)f.push([0,i+1,i],[n,n+i,n+i+1]);
    mesh(p,v,f);
  }
  const PROF=[[0,.025],[.07,.014],[.17,-.045],[.25,-.062],[.34,-.048],[.44,.010],
    [.50,.025],[.56,.010],[.66,-.048],[.75,-.062],[.83,-.045],[.93,.014],[1,.025]];
  const X0=1.78,R=.17;
  // Lisse W de 310 mm : abaissement à 0, puis retour roulé en plan.
  const base=x=>.43*(1-doux((x+1.92)/(X0+1.92)));
  const hauteur=x=>.31*(1-.62*doux((x-.72)/(X0-.72)));
  B.poste[NOM]={placement:{recul:[.55,1.10],pas:4.2,souplesse:0,rayon:2.08,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,g=seed(o.graine),r=alea(g);
      const pieces=[],table=Object.create(null);
      function piece(nom){if(!table[nom]){const [mat,couleur]=P[nom];table[nom]={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(table[nom]);}return table[nom];}
      const phase=r()*TAU,dentX=-.65+.65*r(),dentAmp=.004+.005*r();
      const profil=loin?[0,2,3,6,8,9,10,12]:PROF.map((_,i)=>i),k=profil.length;
      function relief(x,f,z){
        const d=dentAmp*Math.exp(-((x-dentX)*(x-dentX))/.075)*Math.sin(f*Math.PI);
        return z*(.50+.50*hauteur(x)/.31)+d+.0011*Math.sin(x*11+phase)*Math.sin(f*Math.PI);
      }
      function point(x,a,id,arriere){
        const [f,z]=PROF[id],h=hauteur(x)*(1-.18*a/(Math.PI*.78));
        const q=relief(x,f,z)+(arriere?.006:0);
        return [x+R*Math.sin(a)-q*Math.sin(a),base(x)+h*f,R*(1-Math.cos(a))+q*Math.cos(a)];
      }
      function ring(x,a){return profil.map(i=>point(x,a,i,false)).concat(profil.slice().reverse().map(i=>point(x,a,i,true)));}
      const xs=loin?[-2,-1.2,.30,.80,1.05,X0]:[-2,-1.7,-1.45,-1.2,-.95,-.70,-.45,-.20,.05,.30,.55,.80,1.05,1.30,1.55,X0];
      const rings=xs.map(x=>ring(x,0));
      const tours=loin?3:9;
      for(let i=1;i<=tours;i++)rings.push(ring(X0,Math.PI*.78*i/tours));
      const cap=[];for(let j=0;j<k-1;j++)quad(cap,j,j+1,2*k-2-j,2*k-1-j);
      const acier=piece('acier');loft(acier,rings,cap);
      // Recouvrement court au raccord amont, tôle rapportée de 3 mm.
      if(!loin){
        const joint=x=>profil.map(i=>add(point(x,0,i,false),[0,0,-.005])).concat(profil.slice().reverse().map(i=>add(point(x,0,i,false),[0,0,-.002])));
        loft(piece('fixation'),[joint(-2),joint(-1.80)],cap);
      }
      // Montants H et entretoises, derrière la lisse ; aucun socle flottant.
      for(const x of [-1.60,-.36,.91]){
        const h=base(x)+hauteur(x)-.060;
        if(loin)boite(piece('support'),x-.045,x+.045,0,h,.067,.182);
        else{
          boite(piece('support'),x-.060,x+.060,0,h,.068,.078);
          boite(piece('support'),x-.059,x+.059,0,h,.172,.182);
          boite(piece('support'),x-.006,x+.006,0,h,.078,.172);
        }
        const y=base(x)+hauteur(x)*.5;
        if(!loin)boite(piece('support'),x-.061,x+.061,y-.038,y+.038,.029,.067);
      }
      // Position barycentrique sur les triangles réels de la peau avant.
      function peau(x,id){
        let i=0;while(i<xs.length-2&&x>xs[i+1])i++;
        return mix(point(xs[i],0,id,false),point(xs[i+1],0,id,false),(x-xs[i])/(xs[i+1]-xs[i]));
      }
      function boulon(x,id){
        const [px,y,z]=peau(x,id),a=r()*TAU;
        const dec=x< -1.80?.004:0;
        if(!loin)cyl(piece('support'),px,y,z-.007-dec,z+.002-dec,.017,10,a);
        cyl(piece('fixation'),px,y,z-.014-dec,z-.004-dec,.011,loin?5:8,a);
      }
      for(const x of (loin?[-1.60,.91]:[-1.60,-.36,.91]))boulon(x,6);
      if(!loin)for(const x of [-1.94,-1.84])for(const id of [3,9])boulon(x,id);
      // Petite bande ambre pâle, sur le sommet de l'onde haute, sans inscription.
      // Le profil épouse les deux pans de la tôle, au lieu d'une plaque plane.
      function bande(p,x0,x1,offset,ep){
        const ring=x=>{
          const a=[8,9,10].map(i=>peau(x,i));
          a[0]=mix(a[0],a[1],.22);a[2]=mix(a[2],a[1],.22);
          return a.map(v=>add(v,[0,0,-offset-ep])).concat(a.slice().reverse().map(v=>add(v,[0,0,-offset])));
        };
        loft(p,[ring(x0),ring(x1)],[[0,1,4],[0,4,5],[1,2,3],[1,3,4]]);
      }
      if(!loin)bande(piece('fond'),.822,1.028,.002,.003);
      bande(piece('reflechissant'),.832,1.018,loin?.002:.0055,.0018);
      if(!loin){
        // Éraflures et dépôt de poussière très minces, ancrés à leur triangle.
        // Prismes fermés, plus denses près du pied ; pas de mouchetis uniforme.
        function trace(p,t,s){
          const [a,b,c]=t,d=unit(cross(sub(b,a),sub(c,a)));
          const centre=add(add(mul(a,.26),mul(b,.36)),mul(c,.38));
          const pairs=[[a,b],[b,c],[c,a]].sort((u,v)=>Math.abs(v[1][0]-v[0][0])-Math.abs(u[1][0]-u[0][0]));
          const e=mul(sub(pairs[0][1],pairs[0][0]),s*.48),w=mul(unit(cross(d,e)),.0015+.003*s);
          const v=[add(centre,e),add(sub(centre,e),w),sub(sub(centre,e),w)];
          if(dot(cross(sub(v[1],v[0]),sub(v[2],v[0])),d)<0)[v[1],v[2]]=[v[2],v[1]];
          const points=v.map(q=>add(q,mul(d,.00038))).concat(v.map(q=>add(q,mul(d,-.00010))));
          if(points.some(q=>q[1]<.001||q[1]>.739||q[0]<-2||q[0]>2.04))return;
          mesh(p,points,[[0,1,2],[5,4,3],[0,3,4],[0,4,1],[1,4,5],[1,5,2],[2,5,3],[2,3,0]],true);
        }
        const candidats=[];
        for(let i=0;i<rings.length-1;i++)for(let j=0;j<k-1;j++){
          const f=PROF[profil[j]][0],x=rings[i][j][0],poids=(x>.3?1.7:.6)*(f<.32?1.6:.65);
          if(r()<.105*poids)candidats.push((i*2*k+j)*2+(r()<.5?0:1));
        }
        for(const [i,t] of candidats.slice(0,44).entries())trace(piece(i%5===0?'usure':i%4===0?'oxyde':'poussiere'),acier.tri[t],.13+.22*r());
      }
      return pieces.filter(p=>p.tri.length);
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
