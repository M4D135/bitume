(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = Math.PI * 2;
  const add = (a,b) => a.map((v,i)=>v+b[i]);
  const sub = (a,b) => a.map((v,i)=>v-b[i]);
  const mul = (a,s) => a.map(v=>v*s);
  const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a,1/Math.hypot(...a));
  const mix = (a,b,t) => add(a,mul(sub(b,a),t));
  function seed(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g>>>0;
    if (typeof g !== 'string') return 8;
    let n=2166136261;
    for (let i=0;i<g.length;i++) n=Math.imul(n^g.charCodeAt(i),16777619);
    return n>>>0;
  }
  function rng(s) {
    return ()=>{s=(s+0x6d2b79f5)>>>0; let t=Math.imul(s^(s>>>15),1|s); t^=t+Math.imul(t^(t>>>7),61|t); return ((t^(t>>>14))>>>0)/4294967296;};
  }
  const bois = [[26,[.083,.049,.028]],[26,[.122,.079,.045]],[26,[.049,.030,.018]],
    [26,[.51,.326,.151]],[26,[.32,.192,.081]]];
  const feuilles = {
    printemps:[[.103,.224,.036],[.153,.295,.050],[.071,.156,.025]],
    ete:[[.051,.119,.021],[.079,.176,.027],[.032,.081,.017]],
    automne:[[.31,.132,.025],[.47,.238,.035],[.135,.088,.024]],
    hiver:[[.115,.060,.024],[.18,.096,.035],[.082,.041,.016]]
  };
  const noms = ['ecorce','cretes','sillons','bois-vif','fibres','feuilles-0','feuilles-1','feuilles-2'];
  // Surfaces orientées par construction. Normales pondérées par angle, séparées
  // au bord de la cassure : écorce et bois exposé n'ont pas la même tangente.
  function mesh(p,f,emettre) {
    const n=p.map(()=>[0,0,0]);
    const faces=f.map(([a,b,c,m,pli])=>{
      const ids=[a,b,c], norm=unit(cross(sub(p[b],p[a]),sub(p[c],p[a])));
      if (!pli) for(let j=0;j<3;j++) {
        const u=sub(p[ids[(j+1)%3]],p[ids[j]]),v=sub(p[ids[(j+2)%3]],p[ids[j]]);
        n[ids[j]]=add(n[ids[j]],mul(norm,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));
      }
      return {ids,norm,m,pli};
    });
    for(const {ids,norm,m,pli} of faces) {
      const ns=ids.map(i=>{
        if(pli || Math.hypot(...n[i])<1e-12) return norm;
        const l=unit(n[i]);
        return dot(l,norm)>.06?l:unit(add(l,mul(norm,1.05)));
      });
      emettre(m,[...ids.map(i=>p[i]),...ns]);
    }
  }
  // Tube effilé, section elliptique irrégulière; le repère suit la tangente.
  // La première couronne est dentelée dans le sens des fibres, pas sciée.
  function tube(points,radii,n,r,fracture,emettre) {
    const p=[],f=[], relief=Array.from({length:n},(_,j)=>(j%2?.91:1.04)*(.91+.18*r()));
    const phase=r()*TAU;
    for(let k=0;k<points.length;k++) {
      const w=unit(sub(points[Math.min(k+1,points.length-1)],points[Math.max(0,k-1)]));
      const v=unit(cross(w,Math.abs(w[1])<.94?[0,1,0]:[0,0,1])),u=cross(v,w);
      for(let j=0;j<n;j++) {
        const a=phase+j*TAU/n,rad=radii[k]*relief[j]*(.94+.12*r());
        const dent=k===0&&fracture?radii[0]*(.25-1.10*r()):0;
        p.push(add(points[k],add(mul(w,dent),add(mul(u,Math.cos(a)*rad),mul(v,Math.sin(a)*rad*.87)))));
      }
    }
    for(let k=0;k<points.length-1;k++) for(let j=0;j<n;j++) {
      const a=k*n+j,b=k*n+(j+1)%n,c=b+n,d=a+n;
      const m=n>4?(j%5===1?1:j%5===3?2:(k+j*3)%11===0?2:0):0;
      f.push([a,b,c,m],[a,c,d,m]);
    }
    const debut=p.length; p.push(add(points[0],mul(unit(sub(points[1],points[0])),fracture?radii[0]*.15:0)));
    const fin=p.length; p.push(points[points.length-1]);
    const last=(points.length-1)*n;
    for(let j=0;j<n;j++) {
      const l=(j+1)%n;
      f.push([debut,l,j,fracture?(j%4===2?4:3):0,true],[fin,last+j,last+l,0,true]);
    }
    mesh(p,f,emettre);
    return p.slice(0,n);
  }
  function feuille(a,b,largeur,angle,mat,loin,emettre) {
    const w=unit(sub(b,a)), h=unit(cross(w,Math.abs(w[1])<.92?[0,1,0]:[1,0,0])),v=cross(w,h);
    const u=add(mul(h,Math.cos(angle)),mul(v,Math.sin(angle))), haut=cross(w,u);
    const c=mix(a,b,.46), ep=largeur*.16;
    const p=[a,b,add(c,mul(u,largeur)),add(c,mul(u,-largeur)),add(c,mul(haut,ep))];
    if (loin) {
      // Tétrahèdre mince, quatre faces, silhouette pointue à distance.
      mesh([a,b,p[2],add(c,add(mul(u,-largeur),mul(haut,ep)))],
        [[0,2,1,mat],[0,1,3,mat],[0,3,2,mat],[1,2,3,mat]],emettre);
      return;
    }
    // Limbe lancéolé, deux paires d'épaules et nervure centrale arquée.
    p.push(add(c,mul(haut,-ep*.35)),add(mix(a,b,.22),mul(u,largeur*.72)),
      add(mix(a,b,.22),mul(u,-largeur*.72)),add(mix(a,b,.72),mul(u,largeur*.63)),
      add(mix(a,b,.72),mul(u,-largeur*.63)));
    const ring=[0,6,2,8,1,9,3,7],f=[];
    for(let j=0;j<ring.length;j++) {
      const x=ring[j],y=ring[(j+1)%ring.length];
      f.push([4,y,x,mat],[5,x,y,mat]);
    }
    mesh(p,f,emettre);
  }
  // Éclats triangulaires en relief, prolongeant les fibres du bois rompu.
  function eclat(a,b,c,fin,m,emettre) {
    let f=[[0,1,2,m],[0,3,1,m],[1,3,2,m],[2,3,0,m]];
    if(dot(cross(sub(b,a),sub(c,a)),sub(fin,a))>0) f=f.map(([i,j,k,t])=>[i,k,j,t]);
    mesh([a,b,c,fin],f,emettre);
  }
  B.poste['branches-cassees'] = {
    placement:{recul:[2.2,5],pas:9,souplesse:.12,rayon:2.1,raccord:0},
    creer(options) {
      const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), loin=o.niveau===1;
      const saison=typeof o.saison==='string'&&Object.prototype.hasOwnProperty.call(feuilles,o.saison)?o.saison:'automne';
      const vent=Number.isFinite(o.vent)?Math.max(0,Math.min(1,o.vent)):0;
      const palette=bois.concat(feuilles[saison].map(c=>[27,c]));
      const pieces=palette.map(([mat,couleur],i)=>({nom:'poste-branches-cassees-'+noms[i],mat,couleur:couleur.slice(),groupe:'branches-cassees',tri:[]}));
      // Longue, moyenne et petite : trois silhouettes indépendantes, couchées.
      const tailles=[[3,-1.47,-.54,.15],[1.5,-.88,.53,-.42],[.6,.59,.79,.63]];
      tailles.forEach(([L,x,z,az],index)=>{
        const r=rng(s^Math.imul(index+1,0x9e3779b1)), local=[];
        const emettre=(m,t)=>local.push([m,t]);
        const angle=az+(r()-.5)*.24, co=Math.cos(angle),si=Math.sin(angle);
        const R=L*.030, n=loin?6:12, k=loin?4:8;
        const phase=r()*TAU;
        const axe=t=>[L*t,R*(1.18+.45*Math.sin(t*7+phase)*t)+L*.057*Math.sin(Math.PI*t),
          L*(.065*Math.sin(t*5+phase)*t+.061*Math.sin(t*10+phase*.4)*t+.022*Math.sin(t*19)*t)];
        const ts=Array.from({length:k},(_,i)=>i/(k-1));
        const centers=ts.map(axe);
        const base=tube(centers,ts.map(t=>R*(1-.91*t)),n,r,true,emettre);
        if(!loin) for(let j=0;j<n;j+=2) {
          const a=mix(base[j],axe(0),.06),b=mix(base[(j+1)%n],axe(0),.06),c=mix(a,axe(0),.40);
          const fin=add(mix(a,b,.45),[-R*(.55+1.25*r()),R*(r()-.5)*.24,R*(r()-.5)*.34]);
          eclat(a,b,c,fin,j%4?4:3,emettre);
        }
        const forks=[7,5,3][index], choix=loin?[[0,3,6],[1,4],[1]][index]:Array.from({length:forks},(_,i)=>i);
        for(const j of choix) {
          const r=rng(s^Math.imul(index+1,0x85ebca6b)^Math.imul(j+1,0x9e3779b1));
          const t=.20+.69*(j+.8*r())/forks, i=Math.min(k-2,Math.floor(t*(k-1)));
          const a=mix(centers[i],centers[i+1],t*(k-1)-i), signe=j%2?1:-1;
          const reach=L*(.13+.14*r())*(1-.38*t), up=L*(.012+.073*r());
          const b=add(a,[reach*(.15+.4*r()),up*.75,signe*reach*.55]);
          const c=add(a,[reach*(.48+.65*r()),up,signe*reach]);
          const d=add(b,[reach*(.38+.35*r()),up*(.18+.45*r()),-signe*reach*.22]);
          const rr=R*(.15+.09*r())*(1-.50*t);
          tube([a,b,c],[rr,rr*.53,rr*.13],loin?3:5,r,false,emettre);
          if(!loin) tube([b,d],[rr*.40,rr*.075],3,r,false,emettre);
          const count=loin?(saison==='hiver'?1:4):saison==='hiver'?3:saison==='printemps'?[7,6,4][index]:[9,7,5][index];
          for(let l=0;l<count;l++) {
            const f=.18+.80*(l+.55*r())/count;
            const rac=!loin&&l%3===0?mix(b,d,.23+.69*r()):f<.5?mix(a,b,f*2):mix(b,c,f*2-1);
            const side=l%2?1:-1, len=(.065+.075*r())*(.70+.30*Math.sqrt(L/3))*(saison==='printemps'?.76:saison==='hiver'?.85:1);
            const dir=unit([.4+.5*r(),.05+.47*r(),side*(.6+.5*r())+signe*.20+vent*.16]);
            const bout=add(rac,mul(dir,len)), mat=5+Math.floor(r()*3);
            feuille(rac,bout,len*(.26+.13*r()),(r()-.5)*2.1,mat,loin,emettre);
          }
        }
        // Pose exacte sur le sol, rotation indépendante pour chaque branche.
        const sommets=local.flatMap(([,t])=>t.slice(0,3));
        const bas=Math.min(...sommets.map(p=>p[1])), debut=Math.min(...sommets.map(p=>p[0]));
        const echelle=L/(Math.max(...sommets.map(p=>p[0]))-debut);
        const pos=p=>[x+echelle*(co*(p[0]-debut)-si*p[2]),echelle*(p[1]-bas),z+echelle*(si*(p[0]-debut)+co*p[2])];
        const normal=p=>[co*p[0]-si*p[2],p[1],si*p[0]+co*p[2]];
        for(const [m,t] of local) pieces[m].tri.push([...t.slice(0,3).map(pos),...t.slice(3).map(normal)]);
      });
      return pieces.filter(p=>p.tri.length);
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
