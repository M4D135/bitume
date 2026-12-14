(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = 2 * Math.PI, H = .20;
  const sub = (a,b) => a.map((v,i) => v-b[i]);
  const add = (a,b) => a.map((v,i) => v+b[i]);
  const mul = (a,k) => a.map(v => v*k);
  const dot = (a,b) => a.reduce((s,v,i) => s+v*b[i],0);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a,1/Math.hypot(...a));
  const clamp = (x,a,b) => Math.max(a,Math.min(b,x));
  function seed(v) {
    if (typeof v === 'number' && Number.isFinite(v)) return v>>>0;
    if (typeof v === 'string') {
      let h=2166136261;
      for(let i=0;i<v.length;i++) h=Math.imul(h^v.charCodeAt(i),16777619);
      return h>>>0;
    }
    return 46;
  }
  function alea(s) {
    return () => {
      s=(s+0x6d2b79f5)>>>0;
      let t=Math.imul(s^(s>>>15),1|s);
      t^=t+Math.imul(t^(t>>>7),61|t);
      return ((t^(t>>>14))>>>0)/4294967296;
    };
  }
  // Faces orientées par la topologie du tore, non par son centre (creux).
  // Lissage angulaire ; un pli rentrant conserve sa normale de face si nécessaire.
  function mesh(piece,p,f) {
    const n=p.map(()=>[0,0,0]), normals=[];
    for(const t of f) {
      const a=p[t[0]], b=p[t[1]], c=p[t[2]], q=unit(cross(sub(b,a),sub(c,a)));
      normals.push(q);
      for(let k=0;k<3;k++) {
        const i=t[k], u=sub(p[t[(k+1)%3]],p[i]), v=sub(p[t[(k+2)%3]],p[i]);
        n[i]=add(n[i],mul(q,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));
      }
    }
    const smooth=n.map(unit);
    f.forEach((t,i)=>{
      const q=normals[i];
      piece.tri.push([...t.map(j=>p[j]),...t.map(j=>dot(smooth[j],q)>1e-5?smooth[j]:q)]);
    });
  }
  function ring(piece,profil,n,point) {
    const p=[], f=[], m=profil.length;
    for(let i=0;i<n;i++) {
      const a=i*TAU/n;
      for(let j=0;j<m;j++) p.push(point(a,profil[j],j));
    }
    for(let i=0;i<n;i++) for(let j=0;j<m;j++) {
      const a=i*m+j,b=((i+1)%n)*m+j,c=((i+1)%n)*m+(j+1)%m,d=i*m+(j+1)%m;
      f.push([a,b,c],[a,c,d]);
    }
    mesh(piece,p,f);
  }
  function cyl(piece,a,b,r,n) {
    const w=unit(sub(b,a)),u=unit(cross(w,Math.abs(w[1])<.9?[0,1,0]:[1,0,0])),v=cross(w,u);
    const p=[a,b],f=[];
    for(let i=0;i<n;i++) {
      const t=i*TAU/n,d=add(mul(u,r*Math.cos(t)),mul(v,r*Math.sin(t)));
      p.push(add(a,d),add(b,d));
    }
    const caps=p.length;
    p.push(...p.slice(2));
    for(let i=0;i<n;i++) {
      const j=2+2*i,k=2+2*((i+1)%n),u=caps+2*i,v=caps+2*((i+1)%n);
      f.push([0,v,u],[1,u+1,v+1],[j,k,k+1],[j,k+1,j+1]);
    }
    mesh(piece,p,f);
  }
  // Prisme fermé le long d'une section rectangulaire variable.
  function strip(piece,sections) {
    const p=sections.flat(),f=[];
    for(let i=0;i<sections.length-1;i++) for(let j=0;j<4;j++) {
      const a=4*i+j,b=4*i+(j+1)%4,c=b+4,d=a+4;
      f.push([a,b,c],[a,c,d]);
    }
    const e=p.length-4;
    f.push([0,2,1],[0,3,2],[e,e+1,e+2],[e,e+2,e+3]);
    // Les sections sont convexe et monotones ; corriger globalement si besoin.
    let volume=0;
    for(const t of f) volume+=dot(p[t[0]],cross(p[t[1]],p[t[2]]));
    if(volume<0) for(const t of f) [t[1],t[2]]=[t[2],t[1]];
    mesh(piece,p,f);
  }
  B.poste['pneu-cloue'] = {
    placement:{recul:[0,.8],pas:2.2,souplesse:0,rayon:.85,raccord:0},
    creer(options) {
      const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1, r=alea(seed(o.graine));
      const phase=r()*TAU, decal=.018*(r()-.5), clou=.66+.25*r();
      const pieces=[];
      const piece=(nom,mat,couleur)=>{const p={nom:'poste-pneu-cloue-'+nom,tri:[],mat,couleur,groupe:'pneu-cloue'};pieces.push(p);return p;};
      const gomme=piece('gomme',7.25,[.022,.019,.016]);
      const metal=piece('jante-pliee',1.125,[.125,.114,.098]);
      const voile=piece('voile',17,[.075,.069,.061]);
      const trace=piece('trace',7.25,[.012,.010,.009]);
      const n=loin?12:36;
      // Roue nominale Ø600 mm, axe à 200 mm au lieu de 300 mm.
      // La carcasse se couche sur une empreinte aplatie et s'évase latéralement.
      const profil=loin?[[.176,-.078],[.277,-.108],[.300,-.059],[.300,.059],[.277,.108],[.176,.078]]:
        [[.176,-.078],[.218,-.100],[.266,-.105],[.291,-.084],[.300,-.060],[.300,-.034],[.295,-.029],[.300,-.024],[.300,.024],[.295,.029],[.300,.034],[.300,.060],[.291,.084],[.266,.105],[.218,.100],[.176,.078],[.170,.055],[.170,-.055]];
      const carcasse=(a,[rad,z])=>{
        const s=Math.sin(a), c=Math.cos(a), charge=clamp((-s-.52)/.48,0,1);
        const flanc=clamp((rad-.176)/.09,0,1), pli=charge*charge*flanc;
        const ride=charge*Math.exp(-Math.pow((rad-.235)/.028,2));
        const rr=rad+(.0014*Math.sin(5*a+phase)+.001*Math.sin(9*a-phase))*flanc*(1-charge);
        const y=Math.max(.001,H+rr*s);
        return [rr*c*(1+.035*pli),y,z*(1+.34*pli)+Math.sign(z)*.013*ride+decal*pli];
      };
      ring(gomme,profil,n,carcasse);
      const jante=loin?[[.164,-.079],[.20,-.097],[.20,.097],[.164,.079]]:
        [[.164,-.074],[.179,-.082],[.197,-.101],[.20,-.095],[.20,.095],[.197,.101],[.179,.082],[.164,.074]];
      ring(metal,jante,loin?12:32,(a,[rad,z])=>{
        const s=Math.sin(a),c=Math.cos(a), choc=Math.pow(Math.max(0,-Math.sin(a-.13)),18), bord=clamp((rad-.164)/.036,0,1);
        const pli=choc*bord*bord*(z>0?1:.22);
        const rr=rad-.014*pli*(1+s);
        return [rr*c,H+rr*s,z+.057*pli];
      });
      cyl(voile,[0,H,-.055],[0,H,.060],loin?.170:.052,loin?6:12);
      if(!loin) {
        for(let i=0;i<5;i++) {
          const a=phase+i*TAU/5;
          const section=(rad,w,z,t)=>{const c=Math.cos(a+t),s=Math.sin(a+t);return [[-w,-.009],[w,-.009],[w,.009],[-w,.009]].map(([u,v])=>[rad*c-u*s,H+rad*s+u*c,z+v]);};
          strip(voile,[section(.043,.020,.047,0),section(.170,.027,.067,.12)]);
        }
        const frein=piece('disque',1.125,[.075,.068,.060]);
        cyl(frein,[0,H,-.019],[0,H,-.007],.137,16);
        cyl(metal,[0,H,.060],[0,H,.075],.026,6);
        // Petites cicatrices de gomme au flanc, ancrées dans la carcasse.
        const usure=piece('abrasion',7.25,[.039,.030,.023]);
        for(let i=0;i<12;i++) {
          const a=(i<6?-.38:-2.76)+(i%6-2.5)*.085, b=Math.round(a*n/TAU)*TAU/n;
          const s=i%2?1:-1, p=carcasse(b,[.266,s*.105]);
          const d=[-Math.sin(b),Math.cos(b),0], e=[Math.cos(b),Math.sin(b),0];
          const w=.003+.003*r(), h=.002+.002*r();
          const bas=add(p,[0,0,-s*.003]);
          const q=[add(bas,mul(d,-w)),add(bas,mul(d,w)),add(bas,mul(e,h)),add(p,[0,0,s*.0017])];
          const f=[[0,2,1],[0,1,3],[1,2,3],[2,0,3]];
          if(dot(sub(q[1],q[0]),cross(sub(q[2],q[0]),sub(q[3],q[0])))<0) for(const t of f) [t[1],t[2]]=[t[2],t[1]];
          mesh(usure,q,f);
        }
        const acier=piece('clou',1.25,[.30,.285,.255]), u=[Math.cos(clou),Math.sin(clou),0];
        const p=[.297*u[0],H+.297*u[1],.044], q=add(p,mul(u,.009));
        cyl(acier,p,q,.0019,4);
        cyl(acier,add(q,mul(u,-.001)),add(q,mul(u,.0018)),.0052,8);
      }
      // Empreinte de ripage : deux bourrelets écrasés, plus larges au contact.
      const pistes=loin?[0]:[-.069,.069];
      for(const z of pistes) {
        const stations=loin?2:5, sections=[];
        for(let i=0;i<stations;i++) {
          const t=i/(stations-1), x=-.72+.65*t, centre=z+(.085+z*.24)*(1-t)*(1-t)+decal*t+(loin?0:.012*(r()-.5));
          const w=(loin?.10:.004+.036*Math.pow(t,.8))*(loin?1:.68+.57*r());
          sections.push([[x,.00015,centre-w],[x,.00015,centre+w],[x,.0009,centre+w],[x,.0009,centre-w]]);
        }
        strip(trace,sections);
      }
      return pieces;
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
