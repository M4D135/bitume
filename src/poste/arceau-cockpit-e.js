(function(B){'use strict';B.poste=B.poste||{};
  const NOM='arceau-cockpit-e', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const X=[1,0,0], Y=[0,1,0];
  // Un anneau comporte une normale par sommet, les fonds gardent leur pli.
  function anneaux(p,R,debut,fin){
    const n=R[0].length, m=R.length;
    function face(a,b,c,na,nb,nc){p.tri.push([a,b,c,na,nb,nc]);}
    for(let k=0;k<m-1;k++)for(let j=0;j<n;j++){
      const l=(j+1)%n, [a,na]=R[k][j], [b,nb]=R[k][l];
      const [c,nc]=R[k+1][l], [d,nd]=R[k+1][j];
      face(a,b,c,na,nb,nc);face(a,c,d,na,nc,nd);
    }
    for(let j=1;j<n-1;j++){
      face(R[0][0][0],R[0][j+1][0],R[0][j][0],debut,debut,debut);
      face(R[m-1][0][0],R[m-1][j][0],R[m-1][j+1][0],fin,fin,fin);
    }
  }
  // Balayage à repère analytique : pas de torsion aux coudes, pas de facettes
  // dues aux diagonales. Profil radial avec variation de rayon facultative.
  function tube(p,centres,tangentes,rayons,n,u,phase=0,ondulation=0){
    const R=centres.map((c,k)=>{
      const t=tangentes[k], v=cross(t,u);
      const i=Math.max(0,k-1), j=Math.min(centres.length-1,k+1);
      const pente=(rayons[j]-rayons[i])/Math.hypot(...sub(centres[j],centres[i]));
      return Array.from({length:n},(_,l)=>{
        const a=phase+TAU*l/n, d=add(mul(u,Math.cos(a)),mul(v,Math.sin(a)));
        const r=rayons[k]+(k===1?ondulation*Math.cos(3*a+phase):0);
        return [add(c,mul(d,r)),unit(sub(d,mul(t,pente)))];
      });
    });
    anneaux(p,R,mul(tangentes[0],-1),tangentes.at(-1));
  }
  function barre(p,a,b,r,n){
    const t=unit(sub(b,a)),u=unit(cross(t,Math.abs(t[2])<.9?[0,0,1]:X));
    tube(p,[a,b],[t,t],[r,r],n,u);
    return [t,u];
  }
  // Platines à coins coupés et chant supérieur biseauté, fond à y=0.
  function platine(p,x,z,loin){
    const hx=.041,hz=.030;
    const contour=(a,b,c)=>c?[[a-c,-b],[a,-b+c],[a,b-c],[a-c,b],[-a+c,b],[-a,b-c],[-a,-b+c],[-a+c,-b]]:[[a,-b],[a,b],[-a,b],[-a,-b]];
    // Repère (x,-z), tournant positivement autour de +y.
    const niveaux=loin?[[0,0],[.010,0]]:[[0,0],[.008,0],[.010,.002]];
    const R=niveaux.map(([y,retrait],k)=>{
      const C=contour(hx-retrait,hz-retrait,loin?0:.006);
      return C.map(([a,b],j)=>{
        const prev=C[(j+C.length-1)%C.length],next=C[(j+1)%C.length];
        const n1=unit([b-prev[1],0,a-prev[0]]),n2=unit([next[1]-b,0,next[0]-a]);
        const n=unit(add(add(n1,n2),[0,k===niveaux.length-1&&!loin?.75:0,0]));
        return [[x+a,y,z-b],n];
      });
    });
    anneaux(p,R,[0,-1,0],Y);
  }
  function boulon(p,x,z,phase){
    // Rondelle et tête hexagonale dans un seul profil fermé.
    const c=[[x,.010,z],[x,.012,z],[x,.0128,z],[x,.018,z]];
    tube(p,c,c.map(()=>Y),[.008,.008,.0055,.0055],6,X,phase);
  }
  B.poste[NOM]={
    placement:{recul:[0,0],pas:.65,souplesse:0,rayon:.34,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
      let h=46;
      if(typeof o.graine==='number'&&Number.isFinite(o.graine))h=o.graine>>>0;
      else if(typeof o.graine==='string'){h=2166136261;for(let i=0;i<o.graine.length;i++)h=Math.imul(h^o.graine.charCodeAt(i),16777619)>>>0;}
      const pieces=[];
      function piece(nom,mat,couleur){const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;}
      const chrome=piece('arceau',1.25,[.58,.60,.62]);
      const jambes=piece('jambes',1.25,[.55,.56,.58]);
      const platines=piece('platines',1.125,[.25,.25,.24]);
      const soudures=loin?null:piece('soudures',1.125,[.30,.29,.28]);
      const vis=loin?null:piece('boulons',1.125,[.36,.35,.32]);
      // 42 cm hors tout, tube 40 mm. Montants légèrement rentrants,
      // grand cintre et courte tangente horizontale au sommet.
      const c=[],t=[], r=.155, y=.245, z=.012, pied=.190;
      const angle=Math.atan2(pied-(z+r),y-.008);
      const debut=[0,Math.cos(angle),Math.sin(angle)];
      c.push([0,.008,-pied]);t.push(debut);
      const n=loin?2:7;
      for(let j=0;j<=n;j++){
        const a=angle+(Math.PI/2-angle)*j/n;
        c.push([0,y+r*Math.sin(a),-z-r*Math.cos(a)]);t.push([0,Math.cos(a),Math.sin(a)]);
      }
      for(let j=n;j>=0;j--){
        const a=angle+(Math.PI/2-angle)*j/n;
        c.push([0,y+r*Math.sin(a),z+r*Math.cos(a)]);t.push([0,-Math.cos(a),Math.sin(a)]);
      }
      c.push([0,.008,pied]);t.push([0,-debut[1],debut[2]]);
      tube(chrome,c,t,c.map(()=>.020),loin?6:12,X,loin?Math.PI/12:0);
      for(const s of [-1,1]){
        const a=[-.224,.012,s*.172],b=[-.010,.258,s*.165];
        const [axe,u]=barre(jambes,a,b,.0125,loin?5:10);
        for(const [x,zz] of [[0,s*pied],[a[0],a[2]]]){
          platine(platines,x,zz,loin);
          if(!loin)for(const d of [-1,1]){
            h=(Math.imul(h,1664525)+1013904223)>>>0;
            boulon(vis,x+d*.028,zz,(h/4294967296)*TAU/6);
          }
        }
        if(!loin){
          const q=mix(a,b,.905),cs=[add(q,mul(axe,-.004)),q,add(q,mul(axe,.005))];
          tube(soudures,cs,cs.map(()=>axe),[.0126,.0152,.0126],7,u,0,.0007);
          const d=[0,Math.cos(angle),-s*Math.sin(angle)],p0=[0,.011,s*(pied-.0003)];
          const ws=[p0,add(p0,mul(d,.0025)),add(p0,mul(d,.005))];
          tube(soudures,ws,ws.map(()=>d),[.0225,.023,.0201],7,X,0,.0008);
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
