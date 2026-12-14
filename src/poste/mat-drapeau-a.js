(function(B){'use strict';B.poste=B.poste||{};
  // Mât de circuit, acier galvanisé et toile à damier sans inscription.
  const NOM='mat-drapeau-a', TAU=2*Math.PI;
  const add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]);
  const mul=(a,s)=>a.map(x=>x*s), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const palette={acier:[1.125,[.34,.29,.25]],embase:[1.125,[.18,.16,.14]],
    beton:[23,[.22,.19,.16]],poulie:[7.375,[.049,.045,.039]],
    drisse:[29.125,[.44,.37,.28]],creme:[29.125,[.72,.62,.50]],
    charbon:[29.125,[.028,.025,.023]],ourlet:[29.125,[.50,.43,.34]]};
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  function triangle(p,a,b,c,na,nb,nc){
    if(!na)na=nb=nc=unit(cross(sub(b,a),sub(c,a)));
    p.tri.push([a,b,c,na,nb,nc]);
  }
  // Balayage à section circulaire. Les raccords de profils restent nets,
  // mais le cylindre est lissé dans sa direction circonférentielle.
  function tube(p,centres,rayons,n){
    const rings=[], normals=[], tangents=[];
    for(let k=0;k<centres.length;k++){
      const t=unit(sub(centres[Math.min(k+1,centres.length-1)],centres[Math.max(0,k-1)]));
      const ref=Math.abs(t[2])<.9?[0,0,1]:[0,1,0];
      const u=unit(cross(ref,t)),v=cross(t,u);
      tangents.push(t);rings.push([]);normals.push([]);
      for(let j=0;j<n;j++){
        const a=j*TAU/n,d=add(mul(u,Math.cos(a)),mul(v,Math.sin(a)));
        rings[k].push(add(centres[k],mul(d,rayons[k])));normals[k].push(d);
      }
    }
    for(let k=0;k<rings.length-1;k++){
      const a=rings[k],b=rings[k+1],axis=unit(sub(centres[k+1],centres[k]));
      const slope=(rayons[k]-rayons[k+1])/Math.hypot(...sub(centres[k+1],centres[k]));
      const ns=normals[k].map(d=>unit(add(d,mul(axis,slope))));
      const nt=normals[k+1].map(d=>unit(add(d,mul(axis,slope))));
      for(let j=0;j<n;j++){
        const l=(j+1)%n;
        triangle(p,a[j],a[l],b[l],ns[j],ns[l],nt[l]);
        triangle(p,a[j],b[l],b[j],ns[j],nt[l],nt[j]);
      }
    }
    const last=rings.length-1;
    for(let j=0;j<n;j++){
      const l=(j+1)%n,na=mul(tangents[0],-1),nb=tangents[last];
      triangle(p,centres[0],rings[0][l],rings[0][j],na,na,na);
      triangle(p,centres[last],rings[last][j],rings[last][l],nb,nb,nb);
    }
  }
  const vertical=(p,x,z,profil,n)=>tube(p,profil.map(q=>[x,q[0],z]),profil.map(q=>q[1]),n);
  function creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
    const h=seed(o.graine),phase=((Math.imul(h^0xa3c59ac3,0x9e3779b1)>>>0)/4294967296-.5)*.8;
    const w=typeof o.vent==='number'&&Number.isFinite(o.vent)?clamp(o.vent,0,1):.65;
    const pieces=[],par=Object.create(null);
    function piece(k){if(!par[k]){const [mat,couleur]=palette[k];par[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(par[k]);}return par[k];}
    // Socle affleurant, platine et fût conique, hauteur hors sol 6 m.
    vertical(piece('beton'),0,0,loin?[[0,.20],[.085,.19]]:[[0,.22],[.055,.22],[.085,.19]],loin?6:12);
    vertical(piece('embase'),0,0,[[.085,.145],[.108,.145]],loin?6:16);
    vertical(piece('acier'),0,0,loin?[[.108,.065],[5.92,.036],[6,.025]]:[[.108,.065],[.32,.065],[3.1,.048],[5.90,.036],[5.974,.035],[6,.018]],loin?8:16);
    if(!loin)for(let i=0;i<4;i++){
      const a=(i+.5)*TAU/4;
      vertical(piece('embase'),.112*Math.cos(a),.112*Math.sin(a),[[.108,.013],[.122,.013]],6);
    }
    // Réa en gorge : les flasques retiennent la drisse sur le rayon de 32 mm.
    const axeX=.086, axeY=5.87, axeZ=.022;
    const profil=loin?[[-.014,.035],[.014,.035]]:[[-.015,.035],[-.008,.035],[-.005,.028],[.005,.028],[.008,.035],[.015,.035]];
    tube(piece('poulie'),profil.map(q=>[axeX,axeY,axeZ+q[0]]),profil.map(q=>q[1]),loin?6:12);
    tube(piece('acier'),[[.021,axeY,.001],[axeX,axeY,.001]],[.012,.012],loin?4:6);
    if(!loin){
      tube(piece('acier'),[[axeX,axeY,.001],[axeX,axeY,.043]],[.009,.009],8);
    }
    // Drisse continue, tangentielle au réa, sans passer à travers le disque.
    const corde=[[.054,1.15,axeZ],[.054,axeY,axeZ]];
    for(let i=1;i<(loin?2:6);i++){
      const a=Math.PI-i*Math.PI/(loin?2:6);
      corde.push([axeX+.032*Math.cos(a),axeY+.032*Math.sin(a),axeZ]);
    }
    corde.push([.118,axeY,axeZ],[.118,1.15,axeZ]);
    tube(piece('drisse'),corde,corde.map(()=>.004),loin?4:6);
    tube(piece('embase'),[[.034,1.15,.023],[.116,1.15,.023]],[.012,.012],loin?4:8);
    if(!loin)tube(piece('embase'),[[.116,1.09,.023],[.116,1.21,.023]],[.008,.008],6);
    // Toile à double peau fermée (2,4 mm). Le damier est géométrique :
    // pas de texture ; les normales restent continues aux limites des couleurs.
    const nx=loin?6:24,ny=loin?4:12,amplitude=.095+.115*w;
    function surface(u,v){
      const f=TAU*(1.12*u-.18*v)+phase;
      return [.118+1.5*u-.056*u*Math.sin(f)**2,
        5.79-.94*v-(.08+.055*(1-w))*u*u+.078*u*u*Math.sin(f+.7*v)+.025*u*Math.sin(Math.PI*v),
        .022+amplitude*u*Math.sin(f)+.20*Math.sin(Math.PI*u)*Math.sin(Math.PI*v)+.036*u*u*Math.sin(2*f+.6)];
    }
    const f=[],b=[],n=[];
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
      const u=i/nx,v=j/ny,pt=surface(u,v),eps=.0001;
      const du=sub(surface(u+eps,v),surface(u-eps,v)),dv=sub(surface(u,v+eps),surface(u,v-eps));
      const norm=unit(cross(dv,du));n.push(norm);f.push(add(pt,mul(norm,.0012)));b.push(add(pt,mul(norm,-.0012)));
    }
    const at=(i,j)=>j*(nx+1)+i;
    const tissu=(i,j)=>piece((Math.floor(i*6/nx)+Math.floor(j*4/ny))%2?'charbon':'creme');
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
      const a=at(i,j),c=at(i+1,j),d=at(i,j+1),e=at(i+1,j+1),p=tissu(i,j);
      triangle(p,f[a],f[d],f[e],n[a],n[d],n[e]);triangle(p,f[a],f[e],f[c],n[a],n[e],n[c]);
      triangle(p,b[a],b[e],b[d],mul(n[a],-1),mul(n[e],-1),mul(n[d],-1));
      triangle(p,b[a],b[c],b[e],mul(n[a],-1),mul(n[c],-1),mul(n[e],-1));
    }
    // Tranche de tissu et ourlet du guidant. Les quatre côtés ferment le volume.
    function bord(a,c,p){triangle(p,f[c],f[a],b[a]);triangle(p,f[c],b[a],b[c]);}
    for(let i=0;i<nx;i++){
      bord(at(i+1,0),at(i,0),tissu(i,0));bord(at(i,ny),at(i+1,ny),tissu(i,ny-1));
    }
    for(let j=0;j<ny;j++){
      bord(at(0,j),at(0,j+1),piece('ourlet'));bord(at(nx,j+1),at(nx,j),tissu(nx-1,j));
    }
    // Le guidant gainé rejoint la drisse sur toute sa hauteur.
    tube(piece('ourlet'),[[.118,4.85,.022],[.118,5.79,.022]],[.008,.008],loin?4:8);
    // Deux petites bagues serties arrêtent le fourreau aux points de traction.
    if(!loin)for(const y of [4.862,5.778])vertical(piece('embase'),.118,.022,[[y-.009,.0105],[y+.009,.0105]],6);
    return pieces;
  }
  B.poste[NOM]={placement:{recul:[2.5,6],pas:35,souplesse:0,rayon:1.75,raccord:0},creer};
})(globalThis.BITUME=globalThis.BITUME||{});
