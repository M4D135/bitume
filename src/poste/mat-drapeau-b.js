(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='mat-drapeau-b', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const clamp=(a,b,c)=>Math.max(b,Math.min(c,a));
  function rng(g){
    let s=46;
    if(typeof g==='number'&&Number.isFinite(g))s=g>>>0;
    if(typeof g==='string'){s=2166136261;for(let i=0;i<g.length;i++)s=Math.imul(s^g.charCodeAt(i),16777619);}
    return ()=>{s=(s+0x6d2b79f5)|0;let t=Math.imul(s^s>>>15,1|s);t^=t+Math.imul(t^t>>>7,61|t);return ((t^t>>>14)>>>0)/4294967296;};
  }
  function face(p,a,b,c,na,nb,nc){
    const n=unit(cross(sub(b,a),sub(c,a)));
    p.tri.push([a,b,c,na&&dot(n,na)>0?na:n,nb&&dot(n,nb)>0?nb:n,nc&&dot(n,nc)>0?nc:n]);
  }
  // Tube fermé, repères continus et chapeaux à normales distinctes.
  function tube(p,chemin,rayons,n){
    const rings=[],norms=[],len=chemin.length;
    const ref=Math.abs(unit(sub(chemin[1],chemin[0]))[2])>.85?[0,1,0]:[0,0,1];
    for(let i=0;i<len;i++){
      const w=unit(sub(chemin[Math.min(i+1,len-1)],chemin[Math.max(0,i-1)]));
      const u=unit(cross(ref,w)),v=cross(w,u),ring=[],ns=[];
      for(let j=0;j<n;j++){
        const a=TAU*j/n,rad=add(mul(u,Math.cos(a)),mul(v,Math.sin(a)));
        ring.push(add(chemin[i],mul(rad,rayons[i])));ns.push(rad);
      }
      rings.push(ring);norms.push(ns);
    }
    for(let i=0;i<len-1;i++)for(let j=0;j<n;j++){
      const k=(j+1)%n,a=rings[i][j],b=rings[i][k],c=rings[i+1][k],d=rings[i+1][j];
      const na=norms[i][j],nb=norms[i][k],nc=norms[i+1][k],nd=norms[i+1][j];
      face(p,a,b,c,na,nb,nc);face(p,a,c,d,na,nc,nd);
    }
    for(let j=0;j<n;j++){
      const k=(j+1)%n;face(p,chemin[0],rings[0][k],rings[0][j]);face(p,chemin[len-1],rings[len-1][j],rings[len-1][k]);
    }
  }
  // Enveloppe de toile fermée : les deux faces ont leur propre épaisseur.
  // Les bords de la grille sont cousus ; aucune face coplanaire dupliquée.
  function toile(p,s,n,m,ep){
    const f=[],b=[],ns=[],stride=n+1;
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
      const u=i/n,v=j/m,h=.0001,a=s(u,v);
      const no=unit(cross(sub(s(u+h,v),s(u-h,v)),sub(s(u,v+h),s(u,v-h))));
      f.push(add(a,mul(no,ep/2)));b.push(add(a,mul(no,-ep/2)));ns.push(no);
    }
    for(let j=0;j<m;j++)for(let i=0;i<n;i++){
      const a=j*stride+i,c=a+stride+1,d=a+stride,e=a+1;
      face(p,f[a],f[e],f[c],ns[a],ns[e],ns[c]);face(p,f[a],f[c],f[d],ns[a],ns[c],ns[d]);
      face(p,b[a],b[c],b[e],mul(ns[a],-1),mul(ns[c],-1),mul(ns[e],-1));
      face(p,b[a],b[d],b[c],mul(ns[a],-1),mul(ns[d],-1),mul(ns[c],-1));
    }
    const bord=[];for(let i=0;i<n;i++)bord.push(i);for(let j=0;j<m;j++)bord.push(j*stride+n);
    for(let i=n;i>0;i--)bord.push(m*stride+i);for(let j=m;j>0;j--)bord.push(j*stride);
    for(let k=0;k<bord.length;k++){
      const i=bord[k],j=bord[(k+1)%bord.length];face(p,f[j],f[i],b[i]);face(p,f[j],b[i],b[j]);
    }
  }
  B.poste[NOM]={placement:{recul:[1.9,4.5],pas:14,souplesse:0,rayon:1.75,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(o.graine),pieces=[];
    const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
    const vent=typeof o.vent==='number'&&Number.isFinite(o.vent)?clamp(o.vent,0,1):.68;
    const phase=r()*TAU, phase2=r()*TAU, twist=(r()-.5)*.24, fleche=.025+r()*.025;
    const axe=y=>[.012*(y/6)**2,y,-.008*(y/6)**2];
    const socle=piece('socle',23,[.17,.145,.12]);
    tube(socle,[[0,0,0],[0,.12,0],[0,.16,0]],[.17,.17,.13],loin?6:14);
    const metal=piece('mat',1.125,[.34,.29,.25]);
    tube(metal,[axe(.13),axe(5.97),axe(6)],[.061,.026,.012],loin?7:20);
    const ferrures=loin?null:piece('ferrures',17,[.125,.115,.098]);
    if(!loin){
      tube(ferrures,[axe(.155),axe(.19),axe(.23)],[.105,.105,.068],16);
      tube(ferrures,[axe(2.16),axe(2.2)],[.050,.050],14);
      for(let i=0;i<3;i++){const a=i*TAU/3+.15;const x=.082*Math.cos(a),z=.082*Math.sin(a);tube(ferrures,[[x,.19,z],[x,.215,z]],[.012,.011],6);}
    }
    // Poulie sur chape excentrée, axe transversal ; la drisse suit son sommet.
    const poulie=piece('poulie',1.25,[.28,.25,.21]);
    tube(poulie,loin?[[.064,5.88,-.014],[.064,5.88,.022]]:[[.064,5.88,-.014],[.064,5.88,-.006],[.064,5.88,.014],[.064,5.88,.022]],loin?[.043,.043]:[.047,.038,.038,.047],loin?6:12);
    if(!loin){
      for(const z of [-.028,.036])tube(ferrures,[[.029,5.86,z],[.090,5.88,z]],[.020,.014],6);
      tube(poulie,[[.064,5.88,-.038],[.064,5.88,.046]],[.010,.010],8);
      tube(ferrures,[[.048,1.12,-.008],[.074,1.12,-.008]],[.018,.012],6);
      tube(ferrures,[[.074,1.07,-.008],[.074,1.18,-.008]],[.008,.008],6);
    }
    // Laize 1,50 m, chute libre irrégulière. L'amplitude des ondulations
    // croît hors du guindant, et le vent redresse progressivement la toile.
    const tissu=piece('toile',29.125,[.46,.21,.085]);
    function brut(u,v){
      const env=u*(.76+.24*u), k=.105+.09*vent;
      const onde=Math.sin(6.7*u+2.4*v+phase)+.30*Math.sin(15.7*u-4.1*v+phase2)+.18*Math.sin(9.1*u+4.3*v+phase*.57);
      const x=.105+u*(1.41-.19*(1-vent))-.054*env*Math.sin(5*u+3*v+phase)+.025*u*u*Math.sin(7.1*v+phase2);
      const y=4.88+.90*v-(.08+.22*(1-vent))*u*u+env*(.072*Math.sin(7*u+3*v+phase)+fleche*(v-.5));
      const z=.008+env*(k*onde+twist*(v-.5))+.035*u*Math.sin(3*v+phase2);
      return [x,y,z];
    }
    // La longueur développée au milieu de la laize reste 1,50 m, même
    // lorsque la projection horizontale se contracte à cause des plis.
    let longueur=0, precedent=brut(0,.5);
    for(let i=1;i<=64;i++){const a=brut(i/64,.5);longueur+=Math.hypot(...sub(a,precedent));precedent=a;}
    const echelle=1.5/longueur;
    function surface(u,v){const ancre=brut(0,v);return add(ancre,mul(sub(brut(u,v),ancre),echelle));}
    toile(tissu,surface,loin?8:19,loin?4:9,.003);
    // Ourlet roulé discontinu dans sa largeur, mais pas de trous dans la toile.
    if(!loin){
      const ourlet=piece('ourlets',29.125,[.35,.15,.062]);
      for(const v of [.012,.988]){
        const pts=Array.from({length:20},(_,i)=>surface(i/19,v));tube(ourlet,pts,pts.map((_,i)=>.004+.001*Math.sin(i*.61+phase)),5);
      }
      const pts=Array.from({length:10},(_,i)=>surface(.992,i/9));tube(ourlet,pts,pts.map(()=>.0045),5);
    }
    const corde=piece('drisse',29.125,[.42,.37,.29]);
    const haut=surface(0,1),bas=surface(0,0);
    if(!loin){
      // Deux petites attaches serties, au guindant de la toile.
      for(const y of [bas[1]+.018,haut[1]-.018])tube(ferrures,[[.105,y-.012,.008],[.105,y+.012,.008]],[.011,.011],6);
    }
    const trajet=loin?[[.074,1.10,-.008],[.020,5.90,.043],[.108,5.90,.008],haut,bas]
      :[[.074,1.10,-.008],[.062,2.4,.032],[.019,5.86,.043],[.025,5.90,.006],[.064,5.923,.004],[.099,5.907,.004],[.107,5.875,.008],haut,bas];
    tube(corde,trajet,trajet.map(()=>.005),loin?4:6);
    if(loin){
      const retour=[bas,[.083,1.12,-.008]];tube(corde,retour,[.005,.005],4);
    }else{
      const retour=[bas,[.09,4.50,.008],[.085,2.55,-.006],[.081,1.16,-.008],[.060,1.12,-.008],[.082,1.085,.002]];
      tube(corde,retour,retour.map(()=>.005),6);
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
