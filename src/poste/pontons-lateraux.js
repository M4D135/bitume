(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const NOM = 'pontons-lateraux', TAU = Math.PI * 2;
  const add = (a,b) => a.map((v,i) => v+b[i]);
  const sub = (a,b) => a.map((v,i) => v-b[i]);
  const mul = (a,s) => a.map(v => v*s);
  const dot = (a,b) => a.reduce((s,v,i) => s+v*b[i],0);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a,1/Math.hypot(...a));
  const borne = t => Math.max(-1,Math.min(1,t));
  function graine(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g >>> 0;
    if (typeof g === 'string') {
      let h=2166136261;
      for (let i=0;i<g.length;i++) h=Math.imul(h^g.charCodeAt(i),16777619);
      return h>>>0;
    }
    return 46;
  }
  // Fibre tressée : matière 7.125 du moteur ; teinte linéaire anthracite.
  // Deux coques symétriques, section horizontale 300 × 224 mm au maître-couple.
  // Extrémités rondes, avant plus pincé que l'arrière, léger balayage latéral.
  function peau(t,a,s) {
    const f=Math.sqrt(Math.max(0,1-t*t))*(1-.19*t*t-.18*t*t*t);
    return [1.4*t,.112+.024*t*t+.112*f*Math.cos(a),
      s*(.63-.08*t*t+.035*t+.15*f*Math.sin(a))];
  }
  function cadre(t,a,s) {
    const p=peau(t,a,s), dt=sub(peau(borne(t+1e-5),a,s),peau(borne(t-1e-5),a,s));
    const da=sub(peau(t,a+1e-5,s),peau(t,a-1e-5,s));
    const n=unit(mul(cross(da,dt),s));
    return {p,n,tang:unit(da),axe:unit(dt)};
  }
  // Normales lissées pondérées par angle, sans soudure entre volumes distincts.
  // Le sens de parcours est inversé sur le ponton miroir.
  function maillage(piece,p,f,s) {
    const ns=p.map(()=>[0,0,0]);
    for (const tri of f) {
      if (s<0) [tri[1],tri[2]]=[tri[2],tri[1]];
      const n=unit(cross(sub(p[tri[1]],p[tri[0]]),sub(p[tri[2]],p[tri[0]])));
      for(let j=0;j<3;j++) {
        const i=tri[j], u=sub(p[tri[(j+1)%3]],p[i]), v=sub(p[tri[(j+2)%3]],p[i]);
        ns[i]=add(ns[i],mul(n,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));
      }
    }
    const n=ns.map(unit);
    for (const [a,b,c] of f) piece.tri.push([p[a],p[b],p[c],n[a],n[b],n[c]]);
  }
  // Surface fermée à deux pôles : pas de quads dégénérés aux extrémités.
  function fuseau(piece,long,rad,s,position) {
    const p=[position(0,0)], f=[];
    for(let i=1;i<long;i++) for(let j=0;j<rad;j++) p.push(position(i/long,TAU*j/rad));
    const fin=p.push(position(1,0))-1;
    for(let j=0;j<rad;j++) {
      const k=(j+1)%rad;
      f.push([0,1+k,1+j]);
      for(let i=0;i<long-2;i++) {
        const a=1+i*rad+j,b=1+i*rad+k,c=a+rad,d=b+rad;
        f.push([a,b,c],[b,d,c]);
      }
      const a=1+(long-2)*rad;
      f.push([a+j,a+k,fin]);
    }
    maillage(piece,p,f,s);
  }
  // Nervure en bourrelet aplati, solidaire du stratifié, bouts noyés dans la peau.
  function nervure(piece,s,a,debut,fin,axial,rad,largeur,hauteur) {
    const long=fin-debut;
    fuseau(piece,long,rad,s,(u,b)=>{
      const t=-Math.cos(Math.PI*(debut+long*u)/axial), q=cadre(t,a,s);
      const k=Math.pow(Math.max(0,Math.sin(Math.PI*u)),.65);
      return add(q.p,add(mul(q.n,k*(.0012+hauteur*Math.cos(b))),mul(q.tang,k*largeur*Math.sin(b))));
    });
  }
  // Joint annulaire de gomme : section aplatie, incrustée à mi-épaisseur.
  // Les stations et azimuts coïncident avec la coque aux deux LOD.
  function joint(piece,s,t,rad,sec,largeur,hauteur) {
    const p=[],f=[];
    for(let j=0;j<rad;j++) {
      const q=cadre(t,TAU*j/rad,s);
      for(let k=0;k<sec;k++) {
        const a=TAU*(k+(sec===4?.5:0))/sec;
        p.push(add(q.p,add(mul(q.n,.0002+hauteur*Math.cos(a)),mul(q.axe,largeur*Math.sin(a)))));
      }
    }
    for(let j=0;j<rad;j++) for(let k=0;k<sec;k++) {
      const a=j*sec+k,b=((j+1)%rad)*sec+k,c=j*sec+(k+1)%sec,d=((j+1)%rad)*sec+(k+1)%sec;
      f.push([a,b,c],[b,d,c]);
    }
    maillage(piece,p,f,s);
  }
  B.poste[NOM] = {
    placement: { recul:[.8,1.8],pas:3.2,souplesse:0,rayon:1.55,raccord:0 },
    creer(options) {
      const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1;
      const g=graine(o.graine), nuance=(g%257)/256*.003;
      const pieces=[];
      const piece=(nom,mat,couleur)=>{
        const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};
        pieces.push(p);return p;
      };
      for(const s of [-1,1]) {
        const cote=s<0?'gauche':'droite';
        const coque=piece('coque-'+cote,7.125,[.023+nuance,.025+nuance,.028+nuance]);
        const nervures=piece('nervures-'+cote,7.125,[.027+nuance,.030+nuance,.034+nuance]);
        const joints=piece('joints-'+cote,7.25,[.009,.010,.011]);
        const axial=loin?8:22, radial=loin?8:28;
        fuseau(coque,axial,radial,s,(u,a)=>peau(-Math.cos(Math.PI*u),a,s));
        for(const j of (loin?[0,2]:[0,4,8])) nervure(nervures,s,TAU*j/radial,loin?2:6,loin?6:16,axial,loin?3:4,.008,.0048);
        for(const i of (loin?[2,6]:[6,16])) joint(joints,s,-Math.cos(Math.PI*i/axial),radial,loin?3:4,.0075,.0042);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
