(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = 2 * Math.PI;
  const sub = (a,b) => a.map((v,i) => v-b[i]);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot = (a,b) => a.reduce((s,v,i) => s+v*b[i],0);
  const unit = a => { const l = Math.hypot(...a); return a.map(v => v/l); };
  const clamp = x => Math.max(0,Math.min(1,x));
  const smooth = x => { x=clamp(x); return x*x*(3-2*x); };
  function seed(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g>>>0;
    if (typeof g !== 'string') return 46;
    let h=2166136261;
    for (let i=0;i<g.length;i++) h=Math.imul(h^g.charCodeAt(i),16777619);
    return h>>>0;
  }
  function rng(s) {
    return () => { s=(s+0x6d2b79f5)>>>0; let t=Math.imul(s^(s>>>15),1|s); t^=t+Math.imul(t^(t>>>7),61|t); return ((t^(t>>>14))>>>0)/4294967296; };
  }
  // Maillage ferme, normales ponderees par angle; un pli aigu garde une
  // frontiere de lissage pour les arêtes de fonderie.
  function mesh(p,f,emit) {
    const adj=p.map(()=>[]);
    const fn=f.map(t=>{
      const a=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));
      for(let j=0;j<3;j++) {
        const k=t[j], u=sub(p[t[(j+1)%3]],p[k]), v=sub(p[t[(j+2)%3]],p[k]);
        adj[k].push([a,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))]);
      }
      return a;
    });
    f.forEach((t,i)=>{
      const ids=t.slice(0,3);
      const ns=ids.map(k=>{
        const n=[0,0,0];
        for(const [a,w] of adj[k]) if(dot(a,fn[i])>.48) for(let l=0;l<3;l++) n[l]+=w*a[l];
        return unit(n);
      });
      emit(ids.map(k=>p[k]).concat(ns),t,i);
    });
  }
  // Section annulaire dans le plan (rayon, z), orientee positivement.
  function anneau(profil,N,phase,position,emit) {
    const p=[], f=[], M=profil.length;
    for(let i=0;i<N;i++) for(let j=0;j<M;j++) p.push(position(profil[j],phase+i*TAU/N));
    for(let i=0;i<N;i++) for(let j=0;j<M;j++) {
      const a=i*M+j,b=((i+1)%N)*M+j,c=((i+1)%N)*M+(j+1)%M,d=i*M+(j+1)%M;
      f.push([a,b,c,i,j,0],[a,c,d,i,j,1]);
    }
    mesh(p,f,emit);
  }
  const palette={peinture:[17,[.070,.078,.084]],interieur:[7,[.044,.049,.054]],alu:[1.125,[.47,.49,.50]],arrache:[1.125,[.23,.25,.26]],poli:[1.25,[.58,.60,.61]],moyeu:[1.125,[.24,.26,.28]],rayons:[17,[.085,.095,.104]]};
  B.poste['jante-portee']={
    placement:{recul:[.4,1.3],pas:1.2,souplesse:0,rayon:.22,raccord:0},
    creer(options) {
      const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1, hasard=rng(seed(o.graine));
      // Roue avant de monoplace: axe z, diametre nominal 380 mm,
      // largeur 194 mm. Le choc est place hors du point d'appui.
      const phase=.65+(hasard()-.5)*.24, asym=(hasard()-.5)*.16;
      const N=loin?12:54;
      const profil=loin?[[.158,-.087],[.190,-.089],[.174,-.068],[.190,.091],[.183,.097],[.158,.075]]:
        [[.158,-.087],[.182,-.095],[.190,-.089],[.188,-.078],[.174,-.068],[.171,.062],[.179,.075],[.190,.080],[.190,.091],[.183,.097],[.166,.092],[.158,.075],[.155,.044],[.155,-.054]];
      const pieces=[], table=Object.create(null);
      const piece=nom=>{
        if(!table[nom]) { const [mat,couleur]=palette[nom]; table[nom]={nom:'poste-jante-portee-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:'jante-portee'}; pieces.push(table[nom]); }
        return table[nom];
      };
      const ecart=a=>Math.atan2(Math.sin(a-phase),Math.cos(a-phase));
      function deform([r,z],a) {
        const d=ecart(a), u=Math.abs(d)/(d<0?.65+asym:.65-asym);
        const choc=1-smooth(u);
        const avant=smooth((z+.045)/.12);
        const pli=choc*(.74+.26*Math.cos(d*7));
        // 50 mm au sommet; deux epaules de metal refoule, sans ouverture.
        const epaule=.003*Math.exp(-Math.pow((Math.abs(d)-.55)/.12,2))*avant;
        const rr=r-.05*avant*pli+epaule*(1-choc);
        const zz=z+avant*(-.017*choc+.006*choc*Math.sin(d*11));
        return [rr*Math.cos(a),rr*Math.sin(a),zz];
      }
      let ymin=Infinity;
      for(let i=0;i<N;i++) for(const pr of profil) ymin=Math.min(ymin,deform(pr,phase+i*TAU/N)[1]);
      const cy=-ymin;
      const position=(pr,a)=>{const p=deform(pr,a);p[1]+=cy;return p;};
      const ajout=(nom,t)=>piece(nom).tri.push(t);
      anneau(profil,N,phase,position,(t,f)=>{
        const i=f[3], j=f[4], k=f[5], d=Math.abs(ecart(phase+(i+.5)*TAU/N));
        const bord=loin?(j===3||j===4):(j>=6&&j<=10);
        const interieur=loin?j===5:j>=11;
        let nom=interieur?'interieur':'peinture';
        if((bord&&d<(loin?.58:.62))||(!loin&&j===5&&d<.27)) {
          const q=hasard();
          nom=j===5&&!loin?'arrache':d<.27||q>.39?'alu':'arrache';
          if(!loin&&j>=7&&j<=9&&q>.76) nom='poli';
          // Petits eclats triangules dans la peinture a la peripherie du choc.
          if(!loin&&(d>.27||j===5)&&q<.75) {
            const p=t.slice(0,3), n=t.slice(3), w=.18+.38*hasard();
            const c=p[0].map((v,l)=>v*w+p[1][l]*(.70-w)+p[2][l]*.30);
            const nc=unit(n[0].map((v,l)=>v*w+n[1][l]*(.70-w)+n[2][l]*.30));
            for(let s=0;s<3;s++) { const b=(s+1)%3; ajout(s===k?'peinture':nom,[p[s],p[b],c,n[s],n[b],nc]); }
            return;
          }
        } else if(!loin&&(j===2||j===8)&&d>.62) nom='arrache';
        ajout(nom,t);
      });
      // Moyeu annulaire usinable, centre traverse (aucun disque fictif).
      const hp=loin?[[.035,.010],[.066,.010],[.066,.057],[.035,.057]]:
        [[.035,.010],[.061,.010],[.067,.016],[.067,.048],[.060,.057],[.035,.057]];
      anneau(hp,loin?8:24,0,([r,z],a)=>[r*Math.cos(a),cy+r*Math.sin(a),z],t=>ajout('moyeu',t));
      // Cinq branches legerement balayees, section chanfreinee en LOD0.
      for(let i=0;i<5;i++) {
        const a=i*TAU/5+.12, p=[],f=[];
        const sections=loin?[[.058,.014,.026,.045,0],[.163,.019,.010,.038,.12]]:
          [[.058,.017,.024,.049,0],[.108,.014,.021,.043,.07],[.163,.021,.008,.036,.12]];
        const M=loin?4:8;
        for(const [r,w,z0,z1,tour] of sections) {
          const ang=a+tour, b=loin?0:.0035;
          const q=loin?[[-w,z0],[w,z0],[w,z1],[-w,z1]]:
            [[-w+b,z0],[w-b,z0],[w,z0+b],[w,z1-b],[w-b,z1],[-w+b,z1],[-w,z1-b],[-w,z0+b]];
          for(const [s,z] of q) {
            const az=ang+Math.atan2(s,r), rr=Math.hypot(r,s);
            // Les branches suivent la partie enfoncee du voile sans traverser le fut.
            const v= r>.15 ? position([rr,z],az) : [rr*Math.cos(az),cy+rr*Math.sin(az),z];
            p.push(v);
          }
        }
        for(let k=0;k<sections.length-1;k++) for(let j=0;j<M;j++) {
          const a=k*M+j,b=k*M+(j+1)%M,c=b+M,d=a+M;
          f.push([a,b,c],[a,c,d]);
        }
        const end=(sections.length-1)*M;
        for(let j=1;j<M-1;j++) f.push([0,j+1,j],[end,end+j,end+j+1]);
        mesh(p,f,t=>ajout('rayons',t));
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
