/* Façade marseillaise, mètres : +x rue, +y ciel, +z droite.
 * Emprise : z [-3,5 ; 3,5], y [0 ; 11]. Les détails avancent dans +x.
 * Géométrie seule : couleurs sRGB converties en linéaire à la création.
 * niveau 0 : persiennes ajourées, tuiles creuses, pierre biseautée, fer et linge.
 * niveau 1 : mêmes baies/ancrages, relief et silhouettes simplifiés.
 */
(function (B) {
  'use strict';
  B.poste = B.poste || {};
  B.poste['facade-provencale'] = { creer };

  function creer(options) {
    const o = options || {};
    const loin = Number.isFinite(o.niveau) && o.niveau >= 1;
    let etat = (Number.isFinite(o.graine) ? o.graine : 3501) >>> 0;
    const alea = () => {
      let t = etat += 0x6d2b79f5;
      t = Math.imul(t ^ t >>> 15, t | 1);
      t ^= t + Math.imul(t ^ t >>> 7, t | 61);
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
    const TAU = Math.PI * 2;
    const pieces = [];
    const plus = (a,b) => a.map((v,i) => v+b[i]);
    const moins = (a,b) => a.map((v,i) => v-b[i]);
    const fois = (a,k) => a.map(v => v*k);
    const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
    const croix = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
    const unite = a => fois(a,1/Math.hypot(...a));
    const lineaire = c => c.map(v => {
      v /= 255;
      return v <= 0.04045 ? v/12.92 : Math.pow((v+0.055)/1.055,2.4);
    });
    function lot(nom,mat,rgb) {
      const p = {nom:'poste-facade-provencale-'+nom,tri:[],mat,couleur:lineaire(rgb),groupe:'facade-provencale'};
      pieces.push(p); return p;
    }
    function triangle(p,a,b,c,n,na=n,nb=n,nc=n) {
      if (dot(croix(moins(b,a),moins(c,a)),n) < 0) {
        [b,c] = [c,b]; [nb,nc] = [nc,nb];
      }
      p.tri.push([a,b,c,na,nb,nc]);
    }
    function quad(p,a,b,c,d,n,ns) {
      if (ns) {
        triangle(p,a,b,c,n,ns[0],ns[1],ns[2]);
        triangle(p,a,c,d,n,ns[0],ns[2],ns[3]);
      } else {
        triangle(p,a,b,c,n); triangle(p,a,c,d,n);
      }
    }
    function face(p,ps,centre) {
      let n = unite(croix(moins(ps[1],ps[0]),moins(ps[2],ps[0])));
      const milieu = fois(ps.reduce((a,b) => plus(a,b),[0,0,0]),1/ps.length);
      if (dot(n,moins(milieu,centre)) < 0) n = fois(n,-1);
      for (let i=1;i<ps.length-1;i++) triangle(p,ps[0],ps[i],ps[i+1],n);
    }
    function boite(p,x0,x1,y0,y1,z0,z1,transform) {
      let v = [[x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0],
        [x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]];
      if (transform) v = v.map(transform);
      const c = fois(v.reduce((a,b) => plus(a,b),[0,0,0]),1/8);
      for (const f of [[0,1,2,3],[4,7,6,5],[0,4,5,1],[3,2,6,7],[0,3,7,4],[1,5,6,2]]) face(p,f.map(i=>v[i]),c);
    }
    function pierre(p,x0,x1,y0,y1,z0,z1,b=0.025) {
      const a = [[x1-b,y0,z0],[x1-b,y0,z1],[x1-b,y1,z1],[x1-b,y1,z0]];
      const f = [[x1,y0+b,z0+b],[x1,y0+b,z1-b],[x1,y1-b,z1-b],[x1,y1-b,z0+b]];
      const r = a.map(v => [x0,v[1],v[2]]);
      const c = [(x0+x1)/2,(y0+y1)/2,(z0+z1)/2];
      face(p,f,c); face(p,r,c);
      for (let i=0;i<4;i++) {
        const j=(i+1)%4;
        face(p,[a[i],a[j],f[j],f[i]],c);
        face(p,[r[i],r[j],a[j],a[i]],c);
      }
    }
    function plan(p,x,y0,y1,z0,z1,n=[1,0,0]) {
      quad(p,[x,y0,z0],[x,y0,z1],[x,y1,z1],[x,y1,z0],n);
    }
    function tube(p,chemin,r,n=5) {
      const anneaux=[],normales=[];
      const ferme=Math.hypot(...moins(chemin[0],chemin[chemin.length-1]))<1e-8;
      // Repère constant dans le plan du tube : aucune rotation brusque sur une volute.
      const poids=[0,0,0];
      for(let i=1;i<chemin.length;i++) {
        const t=unite(moins(chemin[i],chemin[i-1]));
        for(let j=0;j<3;j++) poids[j]+=Math.abs(t[j]);
      }
      const axe=poids.indexOf(Math.min(...poids)),ref=[0,0,0]; ref[axe]=1;
      for (let i=0;i<chemin.length;i++) {
        const precedent=i===0&&ferme?chemin.length-2:Math.max(0,i-1);
        const suivant=i===chemin.length-1&&ferme?1:Math.min(i+1,chemin.length-1);
        const t=unite(moins(chemin[suivant],chemin[precedent]));
        const u=unite(croix(t,ref)),v=croix(t,u);
        const nr=Array.from({length:n},(_,k)=>plus(fois(u,Math.cos(k*TAU/n)),fois(v,Math.sin(k*TAU/n))));
        normales.push(nr); anneaux.push(nr.map(a=>plus(chemin[i],fois(a,r))));
      }
      for (let i=0;i<chemin.length-1;i++) for (let k=0;k<n;k++) {
        const j=(k+1)%n,ns=[normales[i][k],normales[i+1][k],normales[i+1][j],normales[i][j]];
        quad(p,anneaux[i][k],anneaux[i+1][k],anneaux[i+1][j],anneaux[i][j],unite(plus(ns[0],ns[3])),ns);
      }
      for (const i of (ferme?[]:[0,chemin.length-1])) {
        const ncap=unite(moins(chemin[i],chemin[i===0?1:i-1]));
        for (let j=1;j<n-1;j++) triangle(p,anneaux[i][0],anneaux[i][j],anneaux[i][j+1],ncap);
      }
    }
    function ruban(p,a,b,r) {
      const d=moins(b,a),s=unite([0,-d[2],d[1]]);
      const v=[plus(a,fois(s,r)),plus(b,fois(s,r)),plus(b,fois(s,-r)),plus(a,fois(s,-r))];
      quad(p,...v,[1,0,0]); quad(p,...v,[-1,0,0]);
    }

    // Les tirages communs précèdent la bifurcation de détail : mêmes poses aux deux niveaux.
    const teinte=alea();
    const baies=[];
    for (const y of [1.05,4.24,7.55]) for (const z of [-2.16,0,2.16]) {
      if (y<2 && z===0) continue;
      baies.push({z,y,h:y<2?1.77:2.05,w:1.12,
        angles:[0.34+alea()*0.72,0.28+alea()*0.72],patine:alea()});
    }
    const phases=[alea()*TAU,alea()*TAU,alea()*TAU];
    const patineTuiles=Array.from({length:56},()=>({teinte:Math.floor(alea()*4),nez:(alea()-0.5)*0.022}));
    const enduit=lot('enduit-ocre',18.125,[190+teinte*13,151+teinte*9,102+teinte*5]);
    const soubassement=lot('soubassement',23,[151,141,118]);
    const calcaire=lot('encadrements-calcaire',23,[201,185,151]);
    const pierreSombre=lot('pierre-usee',23,[160,145,116]);
    const fond=lot('fonds-des-baies',7,[28,34,32]);
    const vitre=lot('carreaux-anciens',17,[62,77,73]);
    const boisFenetre=lot('dormants',7,[114,111,85]);
    const volets=lot('volets-sauge',17,[90+teinte*7,110+teinte*5,94]);
    const lames=lot('persiennes',17,[105+teinte*8,121+teinte*5,100]);
    const ombreLame=lot('ombre-des-persiennes',7,[53,66,55]);
    const boisNu=lot('bois-volets-denude',7,[125,119,89]);
    const fer=lot('ferronnerie',7,[44,47,43]);
    const bois=lot('porte-chene',7,[90,64,43]);
    const panneaux=lot('panneaux-porte',7,[111,79,51]);
    const fibres=lot('fibres-porte-usee',7,[123,95,64]);
    const metal=lot('heurtoir-patine',1.125,[112,91,55]);
    const tuiles=Array.from({length:4},(_,i)=>lot('tuiles-canal-'+i,23,[157+i*10,85+i*8,53+i*6]));
    const mortier=lot('mortier-genoise',23,[180,166,135]);

    const ouvertures=baies.map(b=>({z0:b.z-b.w/2,z1:b.z+b.w/2,y0:b.y,y1:b.y+b.h}));
    const porte={z0:-0.71,z1:0.71,y0:0.08,y1:2.96};
    ouvertures.push(porte);
    const ys=[...new Set([0,10.82,...ouvertures.flatMap(b=>[b.y0,b.y1])])].sort((a,b)=>a-b);
    const rectangles=[];
    for (let i=0;i<ys.length-1;i++) {
      const y0=ys[i],y1=ys[i+1],y=(y0+y1)/2;
      const trous=ouvertures.filter(b=>y>b.y0 && y<b.y1).sort((a,b)=>a.z0-b.z0);
      let z0=-3.5;
      for (const h of [...trous,{z0:3.5,z1:3.5}]) {
        if(h.z0>z0) {
          plan(enduit,0,y0,y1,z0,h.z0); rectangles.push({y0,y1,z0,z1:h.z0});
        }
        z0=h.z1;
      }
    }
    plan(enduit,-0.55,0,10.82,-3.5,3.5,[-1,0,0]);
    quad(enduit,[-0.55,0,-3.5],[0,0,-3.5],[0,10.82,-3.5],[-0.55,10.82,-3.5],[0,0,-1]);
    quad(enduit,[-0.55,0,3.5],[0,0,3.5],[0,10.82,3.5],[-0.55,10.82,3.5],[0,0,1]);
    quad(enduit,[-0.55,0,-3.5],[0,0,-3.5],[0,0,3.5],[-0.55,0,3.5],[0,-1,0]);
    quad(enduit,[-0.55,10.82,-3.5],[0,10.82,-3.5],[0,10.82,3.5],[-0.55,10.82,3.5],[0,1,0]);
    for (const h of ouvertures) {
      const x=-0.31;
      quad(calcaire,[0,h.y0,h.z0],[x,h.y0,h.z0],[x,h.y1,h.z0],[0,h.y1,h.z0],[0,0,1]);
      quad(calcaire,[0,h.y0,h.z1],[x,h.y0,h.z1],[x,h.y1,h.z1],[0,h.y1,h.z1],[0,0,-1]);
      quad(calcaire,[0,h.y0,h.z0],[x,h.y0,h.z0],[x,h.y0,h.z1],[0,h.y0,h.z1],[0,1,0]);
      quad(calcaire,[0,h.y1,h.z0],[x,h.y1,h.z0],[x,h.y1,h.z1],[0,h.y1,h.z1],[0,-1,0]);
      plan(fond,-0.315,h.y0,h.y1,h.z0,h.z1);
    }
    for (const [a,b] of [[-3.5,-0.87],[0.87,3.5]]) {
      if(loin) plan(soubassement,0.014,0,0.28,a,b);
      else pierre(soubassement,0,0.065,0,0.30,a,b,0.022);
    }

    function entourage(b) {
      const z0=b.z-b.w/2,z1=b.z+b.w/2,y0=b.y,y1=b.y+b.h;
      if (loin) {
        plan(calcaire,0.025,y0-0.09,y1+0.15,z0-0.14,z0);
        plan(calcaire,0.025,y0-0.09,y1+0.15,z1,z1+0.14);
        plan(calcaire,0.025,y1,y1+0.15,z0,z1);
        const balcon=b.z===0&&b.y>4&&b.y<5;
        const nez=balcon?0.71:0.22,bas=balcon?y0-0.14:y0-0.11,haut=balcon?y0-0.04:y0;
        const a=z0-(balcon?0.19:0.20),d=z1+(balcon?0.19:0.20);
        plan(calcaire,nez,bas,haut,a,d);
        quad(calcaire,[0,haut,a],[nez,haut,a],[nez,haut,d],[0,haut,d],[0,1,0]);
        quad(calcaire,[0,bas,a],[nez,bas,a],[nez,bas,d],[0,bas,d],[0,-1,0]);
      } else {
        pierre(calcaire,-0.025,0.075,y0,y1,z0-0.14,z0,0.018);
        pierre(calcaire,-0.025,0.075,y0,y1,z1,z1+0.14,0.018);
        pierre(calcaire,-0.025,0.10,y1,y1+0.17,z0-0.16,z1+0.16,0.023);
        pierre(calcaire,-0.035,0.22,y0-0.11,y0,z0-0.20,z1+0.20,0.025);
        // Baguettes fines, six carreaux séparés par des vrais montants.
        for (const zz of [z0+0.05,b.z-0.018,z1-0.085]) boite(boisFenetre,-0.29,-0.25,y0+0.04,y1-0.04,zz,zz+0.035);
        for (let j=1;j<3;j++) boite(boisFenetre,-0.29,-0.25,y0+b.h*j/3-0.017,y0+b.h*j/3+0.017,z0+0.05,z1-0.05);
      }
      plan(vitre,-0.30,y0+0.05,y1-0.05,z0+0.06,z1-0.06);
    }
    function persienne(b,cote,angle) {
      const largeur=b.w/2-0.017,hauteur=b.h-0.04;
      const hinge=b.z+cote*(b.w/2+0.015);
      const c=Math.cos(angle),s=Math.sin(angle);
      // u suit le battant depuis le gond ; w est sa normale extérieure.
      const T=([w,v,u])=>[0.10+s*u+c*w,b.y+0.02+v,hinge-cote*c*u+cote*s*w];
      if(loin) {
        const v=[[0,0,0],[0,0,largeur],[0,hauteur,largeur],[0,hauteur,0]].map(T);
        const n=[c,0,cote*s];
        quad(volets,...v,n); quad(volets,...v,fois(n,-1));
        for (const f of [0.20,0.40,0.60,0.80]) {
          const q=[[0.003,hauteur*f,0.04],[0.003,hauteur*f,largeur-0.04],
            [0.003,hauteur*f+0.025,largeur-0.04],[0.003,hauteur*f+0.025,0.04]].map(T);
          quad(ombreLame,...q,n);
        }
        return;
      }
      const bord=0.055;
      boite(volets,-0.026,0.033,0,hauteur,0,bord,T);
      boite(volets,-0.026,0.033,0,hauteur,largeur-bord,largeur,T);
      for (const y of [0,hauteur-0.075]) boite(volets,-0.026,0.033,y,y+0.075,bord,largeur-bord,T);
      const n=b.y<2?10:12,espace=(hauteur-0.17)/n;
      for(let j=0;j<n;j++) {
        const y=0.085+j*espace;
        const profil=[[-0.033,y], [0.032,y+espace*0.78],[-0.033,y+espace*0.92]];
        const v=profil.flatMap(([w,h])=>[T([w,h,bord]),T([w,h,largeur-bord])]);
        const cen=fois(v.reduce((a,b)=>plus(a,b),[0,0,0]),1/6);
        // Les deux bouts des lames sont encastrés dans les montants.
        for(const f of [[0,1,3,2],[2,3,5,4],[4,5,1,0]]) face(lames,f.map(i=>v[i]),cen);
      }
      for(const y of [0.22,hauteur-0.22]) boite(fer,0.034,0.049,y,y+0.042,0,largeur*0.62,T);
      const u=0.11+b.patine*0.12;
      quad(boisNu,T([0.034,0.012,u]),T([0.034,0.018,u+0.14]),
        T([0.034,0.039,u+0.10]),T([0.034,0.030,u+0.012]),[c,0,cote*s]);
    }
    baies.forEach(b=>{
      entourage(b);
      persienne(b,-1,b.angles[0]); persienne(b,1,b.angles[1]);
    });

    // Porte ancienne à panneaux, seuil minéral, quincaillerie sans inscription.
    if(loin) {
      plan(bois,-0.20,0.10,2.94,-0.69,0.69);
      plan(calcaire,0.055,0,3.13,-0.87,-0.71);
      plan(calcaire,0.055,0,3.13,0.71,0.87);
      plan(calcaire,0.055,2.96,3.15,-0.71,0.71);
      plan(pierreSombre,0.23,0,0.08,-0.71,0.71);
      quad(pierreSombre,[-0.30,0.08,-0.71],[0.23,0.08,-0.71],[0.23,0.08,0.71],[-0.30,0.08,0.71],[0,1,0]);
      for (const y of [0.30,1.22,2.15]) for (const z of [-0.59,0.08]) plan(panneaux,-0.18,y,y+0.59,z,z+0.51);
    } else {
      pierre(calcaire,-0.025,0.13,0,2.97,-0.90,-0.71);
      pierre(calcaire,-0.025,0.13,0,2.97,0.71,0.90);
      pierre(calcaire,-0.025,0.16,2.97,3.19,-0.93,0.93);
      pierre(pierreSombre,-0.30,0.23,0,0.08,-0.71,0.71,0.014);
      boite(bois,-0.30,-0.19,0.08,2.96,-0.71,0.71);
      for (const y of [0.23,1.08,1.93]) for(const z of [-0.60,0.08]) {
        pierre(panneaux,-0.19,-0.155,y,y+0.68,z,z+0.52,0.025);
        plan(bois,-0.154,y+0.07,y+0.61,z+0.055,z+0.465);
        for(let j=0;j<3;j++) {
          const zz=z+0.105+j*0.12+teinte*0.009,yy=y+0.10+j*0.041;
          quad(fibres,[-0.153,yy,zz],[-0.153,yy,zz+0.006],
            [-0.153,yy+0.34-j*0.04,zz+0.003],[-0.153,yy+0.38-j*0.04,zz-0.002],[1,0,0]);
        }
      }
      boite(panneaux,-0.20,-0.14,0.10,2.94,-0.028,0.028);
      plan(vitre,-0.18,2.70,2.89,-0.60,0.60);
      for(let i=0;i<7;i++) boite(fer,-0.16,-0.14,2.70,2.89,-0.55+i*0.18,-0.537+i*0.18);
      boite(metal,-0.155,-0.12,1.51,1.71,0.20,0.31);
      const anneau=Array.from({length:13},(_,i)=>[-0.08,1.55+0.105*Math.cos(i*TAU/12),0.255+0.085*Math.sin(i*TAU/12)]);
      tube(metal,anneau,0.013,5);
      tube(metal,[[-0.125,1.655,0.255],[-0.08,1.655,0.255]],0.018,4);
      boite(fer,-0.15,-0.125,0.96,1.01,0.12,0.42);
      for(const z of [-0.55,-0.24,0.34]) quad(fibres,[-0.189,0.09,z],[-0.189,0.09,z+0.13],
        [-0.189,0.13,z+0.10],[-0.189,0.17,z+0.018],[1,0,0]);
    }

    // Balconnet du premier étage, garde-corps légers sur les autres baies hautes.
    for(let i=0;i<baies.length;i++) {
      const b=baies[i]; if(b.y<4) continue;
      const central=b.z===0 && b.y<5;
      if(loin && !central) continue;
      const x=central?0.65:0.035,y=b.y+(central?-0.04:0.06),w=b.w/2+0.10,h=central?0.78:0.43;
      const ligne=(ps,r)=>loin?ruban(fer,ps[0],ps[ps.length-1],r):tube(fer,ps,r,4);
      ligne([[x,y+h,b.z-w],[x,y+h,b.z+w]],0.018);
      ligne([[x,y+0.08,b.z-w],[x,y+0.08,b.z+w]],0.012);
      const nb=central?6:4;
      for(let j=0;j<nb;j++) {
        const z=b.z-w+2*w*j/(nb-1);
        ligne([[x,y,z],[x,y+h,z]],0.011);
      }
      if(!loin) {
        if(central) pierre(calcaire,0.03,0.71,b.y-0.14,b.y-0.04,b.z-w-0.09,b.z+w+0.09,0.02);
        for(const side of [-1,1]) {
          ligne([[0.06,y+h,b.z+side*w],[x,y+h,b.z+side*w]],0.016);
          if(central) {
            const chemin=Array.from({length:13},(_,j)=>{
              const t=j/12,ang=t*Math.PI*2.7;
              return [x,y+0.30+Math.sin(ang)*0.14,b.z+side*0.29+Math.cos(ang)*(0.15-0.09*t)];
            });
            tube(fer,chemin,0.009,4);
          }
        }
      }
    }

    // Deux rangs de tuiles canal : surfaces intérieure/extérieure distinctes et lèvres fermées.
    if(loin) {
      const intrados=lot('intrados-genoise',23,[86,58,39]);
      plan(intrados,0.26,10.59,10.85,-3.5,3.5);
      plan(mortier,0.29,10.72,10.80,-3.5,3.5);
      const n=28;
      // Quatorze voûtes par rang : normales courbes, profils et deux étages conservés.
      for(let row=0;row<2;row++) for(let j=0;j<n;j++) {
        const za=-3.5+7*j/n,zb=-3.5+7*(j+1)/n,base=row?10.88:10.59,nez=row?0.43:0.28;
        const ya=base+(j%2?0.12:0),yb=base+(j%2?0:0.12);
        const a=[-0.54,ya,za],b=[nez,ya,za],c=[nez,yb,zb],d=[-0.54,yb,zb];
        const nrm=unite([0,1,-(yb-ya)/(zb-za)]),na=j%2?[0,1,0]:[0,0,-1],nb=j%2?[0,0,1]:[0,1,0];
        quad(tuiles[patineTuiles[row*28+(j>>1)*2].teinte],a,b,c,d,nrm,[na,na,nb,nb]);
      }
    } else {
      boite(mortier,-0.55,0.14,10.49,10.57,-3.5,3.5);
      boite(mortier,-0.55,0.27,10.73,10.81,-3.5,3.5);
      boite(tuiles[1],-0.54,0.39,10.81,10.88,-3.5,3.5);
      const nb=28,n=4;
      for(let row=0;row<2;row++) for(let j=0;j<nb;j++) {
        const z=-3.5+(j+0.5)*7/nb,y=row?10.88:10.59;
        const variation=patineTuiles[row*nb+j];
        const r=0.12,ri=0.092,xa=-0.54,xb=(row?0.43:0.28)+variation.nez;
        const p=tuiles[variation.teinte];
        const pt=(x,a,rayon)=>[x,y+rayon*Math.sin(a),z+rayon*Math.cos(a)];
        for(let k=0;k<n;k++) {
          const a=k*Math.PI/n,b=(k+1)*Math.PI/n;
          const na=[0,Math.sin(a),Math.cos(a)],nbb=[0,Math.sin(b),Math.cos(b)];
          quad(p,pt(xa,a,r),pt(xb,a,r),pt(xb,b,r),pt(xa,b,r),unite(plus(na,nbb)),[na,na,nbb,nbb]);
          quad(p,pt(xa,a,ri),pt(xb,a,ri),pt(xb,b,ri),pt(xa,b,ri),fois(unite(plus(na,nbb)),-1),[fois(na,-1),fois(na,-1),fois(nbb,-1),fois(nbb,-1)]);
          for(const [x,nx] of [[xa,-1],[xb,1]]) quad(p,pt(x,a,r),pt(x,b,r),pt(x,b,ri),pt(x,a,ri),[nx,0,0]);
        }
        for(const a of [0,Math.PI]) quad(p,pt(xa,a,r),pt(xb,a,r),pt(xb,a,ri),pt(xa,a,ri),[0,-1,0]);
      }
    }

    // Fil avec flèche gravitaire et tissus en double peau ; normales dérivées des plis.
    const corde=lot('corde-et-pinces',7,[132,119,89]);
    const hauteurFil=z=>7.08+0.19*Math.pow((z+0.25)/2.70,2);
    const chemin=Array.from({length:loin?5:13},(_,i)=>{
      const z=-2.95+5.4*i/(loin?4:12); return [0.86,hauteurFil(z),z];
    });
    if(loin) for(let j=0;j<chemin.length-1;j++) ruban(corde,chemin[j],chemin[j+1],0.009);
    else {
      tube(corde,chemin,0.009,4);
      for(const z of [-2.95,2.45]) {
        tube(fer,[[0.02,7.27,z],[0.86,7.27,z]],0.018,5);
        tube(fer,[[0.03,6.96,z],[0.82,7.27,z]],0.013,4);
      }
    }
    const tissus=[lot('linge-ecru',29.125,[216,207,181]),lot('linge-chemise-bleue',29.125,[131,158,168]),lot('linge-terre',29.125,[183,135,103])];
    for(let k=0;k<3;k++) {
      const zc=[-1.91,-0.42,1.13][k],w=[0.83,0.89,0.69][k],h=[1.10,0.88,1.03][k];
      const nu=loin?2:5,nv=loin?(k===1?4:2):6;
      const P=(u,v)=>{
        // Épaules, manches courtes, taille et encolure : le deuxième linge est une chemise.
        const largeur=k!==1?1:v<1/6?0.68+v*1.92:v<1/3?1:v<0.5?1-(v-1/3)*2.1:0.65;
        const encolure=k===1?0.11*Math.pow(1-v,6)*Math.exp(-Math.pow((u-0.5)/0.16,2)):0;
        const z=zc+(u-0.5)*w*largeur;
        return [0.87+v*(0.035+0.060*Math.sin(u*TAU*2.3+phases[k]))+0.025*Math.sin(v*Math.PI),
          hauteurFil(z)-0.02-v*h-encolure-0.038*Math.sin(u*Math.PI)*Math.sin(v*Math.PI),z+0.028*v*Math.sin(v*4+phases[k])];
      };
      const N=(u,v)=>{
        const e=0.0001;
        return unite(croix(moins(P(u+e,v),P(u-e,v)),moins(P(u,v+e),P(u,v-e))));
      };
      for(let j=0;j<nv;j++) for(let i=0;i<nu;i++) {
        const uv=[[i/nu,j/nv],[(i+1)/nu,j/nv],[(i+1)/nu,(j+1)/nv],[i/nu,(j+1)/nv]];
        const vs=uv.map(a=>P(...a)),ns=uv.map(a=>N(...a));
        quad(tissus[k],...vs,ns[0],ns);
        quad(tissus[k],...vs.map((v,q)=>moins(v,fois(ns[q],0.004))),fois(ns[0],-1),ns.map(n=>fois(n,-1)));
      }
      if(!loin) for(const side of [-1,1]) {
        const z=zc+side*(w*(k===1?0.68:1)/2-0.06),y=hauteurFil(z);
        boite(corde,0.85,0.90,y-0.055,y+0.035,z-0.014,z+0.014);
      }
    }

    // Écailles à contours irréguliers : découpage sur les panneaux pleins pour ne
    // jamais peindre par-dessus les ouvertures. Même matière/couleur par lot.
    if(!loin) {
      const usures=[lot('chaux-exposee',18.125,[199,174,134]),lot('enduit-delave',18.125,[190,158,111]),
        lot('enduit-patine',18.125,[181,144,96]),lot('coulures',18.125,[167,136,92])];
      function clip(poly,axe,val,gardePlus) {
        const r=[];
        for(let i=0;i<poly.length;i++) {
          const a=poly[i],b=poly[(i+1)%poly.length],ina=gardePlus?a[axe]>=val:a[axe]<=val,inb=gardePlus?b[axe]>=val:b[axe]<=val;
          if(ina) r.push(a);
          if(ina!==inb) { const t=(val-a[axe])/(b[axe]-a[axe]);r.push(a.map((x,k)=>x+(b[k]-x)*t)); }
        }
        return r;
      }
      // La patine est décorative : une écaille entière est omise si elle excède
      // le reliquat. Les volumes, baies, tissus et ferronneries restent complets.
      let restePatine=8000-pieces.reduce((n,p)=>n+p.tri.length,0);
      function tache(p,poly,x) {
        const debut=p.tri.length;
        for(const r of rectangles) {
          let q=clip(poly,0,r.z0+0.002,true); if(q.length<3) continue;
          q=clip(q,0,r.z1-0.002,false); if(q.length<3) continue;
          q=clip(q,1,r.y0+0.002,true); if(q.length<3) continue;
          q=clip(q,1,r.y1-0.002,false); if(q.length<3) continue;
          const centre=q.reduce((a,b)=>[a[0]+b[0]/q.length,a[1]+b[1]/q.length],[0,0]);
          for(let i=0;i<q.length;i++) {
            const a=q[i],b=q[(i+1)%q.length];
            if(Math.abs((a[0]-centre[0])*(b[1]-centre[1])-(a[1]-centre[1])*(b[0]-centre[0]))<1e-10) continue;
            triangle(p,[x,centre[1],centre[0]],[x,a[1],a[0]],[x,b[1],b[0]],[1,0,0]);
          }
        }
        const ajout=p.tri.length-debut;
        if(ajout>restePatine) p.tri.length=debut;
        else restePatine-=ajout;
      }
      for(let i=0;i<48;i++) {
        const z=-3.46+alea()*6.92,y=i<22?0.32+alea()*1.08:0.30+alea()*10.05;
        const facteur=i<22?1:0.67;
        const rz=(0.05+alea()*0.27)*facteur,ry=(0.07+alea()*0.41)*facteur;
        const poly=Array.from({length:7},(_,k)=>{
          const a=k*TAU/7,r=0.65+alea()*0.35;return [z+Math.cos(a)*rz*r,y+Math.sin(a)*ry*r];
        });
        tache(usures[i%3],poly,0.004+i*0.000015);
      }
      for(const b of baies) for(const side of [-1,1]) {
        const z=b.z+side*(b.w/2+0.08),y=b.y-0.12;
        tache(usures[3],[[z-0.026,y],[z+0.024,y],[z+0.012,y-0.31-alea()*0.35],[z-0.010,y-0.40]],0.006);
      }
    }
    return pieces.filter(p=>p.tri.length);
  }
})(globalThis.BITUME = globalThis.BITUME || {});
