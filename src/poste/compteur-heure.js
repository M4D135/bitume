(function(B){'use strict';B.poste=B.poste||{};
  // Compteur mécanique Ø40 mm, face vers le pilote (-x), axe des rouleaux z.
  // Construction interne en mm, conversion unique à la sortie. Couleurs linéaires.
  const TAU=2*Math.PI, nom='compteur-heure';
  const palette={boitier:[17,[.024,.027,.029]],sertissage:[1.125,[.14,.135,.125]],
    joint:[7.25,[.012,.013,.014]],masque:[7.375,[.018,.020,.022]],
    tambours:[7,[.008,.009,.011]],chiffres:[18.125,[.79,.78,.70]],
    'bord-verre':[1.25,[.15,.22,.25]],axe:[1.125,[.15,.16,.17]],
    usure:[1.125,[.37,.35,.30]],reflet:[1.25,[.30,.37,.40]]};
  const unit=v=>{const d=Math.hypot(...v);return v.map(a=>a/d);};
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  function tri(p,a,b,c,na,nb,nc){
    const f=cross(sub(b,a),sub(c,a));
    if(dot(f,na)+dot(f,nb)+dot(f,nc)<0){[b,c]=[c,b];[nb,nc]=[nc,nb];}
    p.tri.push([a,b,c].map(v=>v.map(t=>t*.001)).concat([na,nb,nc]));
  }
  function quad(p,a,b,c,d,na,nb,nc,nd){tri(p,a,b,c,na,nb,nc);tri(p,a,c,d,na,nc,nd);}
  // Surface de révolution annulaire fermée, normales analytiques lissées aux congés.
  function anneau(p,profil,n){
    const m=profil.length;
    const ns=profil.map((v,i)=>{
      const a=profil[(i+m-1)%m],b=profil[(i+1)%m];
      const u=unit([a[1]-v[1],v[0]-a[0]]),w=unit([v[1]-b[1],b[0]-v[0]]);
      return unit([u[0]+w[0],u[1]+w[1]]);
    });
    const points=profil.map(([x,r])=>Array.from({length:n},(_,i)=>{const a=i*TAU/n;return [x,20+r*Math.cos(a),r*Math.sin(a)];}));
    const normales=ns.map(([x,r])=>Array.from({length:n},(_,i)=>{const a=i*TAU/n;return [x,r*Math.cos(a),r*Math.sin(a)];}));
    for(let k=0;k<m;k++)for(let i=0;i<n;i++){
      const l=(k+1)%m,j=(i+1)%n;
      quad(p,points[k][i],points[k][j],points[l][j],points[l][i],normales[k][i],normales[k][j],normales[l][j],normales[l][i]);
    }
  }
  // Cylindres fermés ; flanc lisse, arêtes de bouchon nettes.
  function cylindre(p,centre,r,longueur,n,axe,phase=0){
    const v=(a,h)=>axe==='x'?[centre[0]+h,centre[1]+r*Math.cos(a),centre[2]+r*Math.sin(a)]:[centre[0]-r*Math.cos(a),centre[1]+r*Math.sin(a),centre[2]+h];
    const normal=a=>axe==='x'?[0,Math.cos(a),Math.sin(a)]:[-Math.cos(a),Math.sin(a),0];
    const n0=axe==='x'?[-1,0,0]:[0,0,-1],n1=n0.map(x=>-x);
    const a=Array.from({length:n},(_,i)=>v(i*TAU/n+phase,-longueur/2));
    const b=Array.from({length:n},(_,i)=>v(i*TAU/n+phase,longueur/2));
    const c0=centre.map((v,i)=>v+n0[i]*longueur/2),c1=centre.map((v,i)=>v+n1[i]*longueur/2);
    for(let i=0;i<n;i++){const j=(i+1)%n,ni=normal(i*TAU/n+phase),nj=normal(j*TAU/n+phase);
      quad(p,a[i],a[j],b[j],b[i],ni,nj,nj,ni);tri(p,c0,a[i],a[j],n0,n0,n0);tri(p,c1,b[i],b[j],n1,n1,n1);
    }
  }
  function boite(p,x0,x1,y0,y1,z0,z1){
    const v=[[x0,y0,z0],[x0,y1,z0],[x0,y1,z1],[x0,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1],[x1,y0,z1]];
    for(const [a,b,c,d,n] of [[0,1,2,3,[-1,0,0]],[4,7,6,5,[1,0,0]],[0,4,5,1,[0,0,-1]],[3,2,6,7,[0,0,1]],[0,3,7,4,[0,-1,0]],[1,5,6,2,[0,1,0]]])quad(p,v[a],v[b],v[c],v[d],n,n,n,n);
  }
  // Chiffres mécaniques sans police externe : courbes monolignes à coins adoucis.
  // Coordonnées (largeur, hauteur). Les traits suivent la courbure du tambour.
  const glyphes=[
    [[-.33,-.40],[-.44,-.24],[-.44,.24],[-.30,.43],[.30,.43],[.44,.24],[.44,-.24],[.30,-.43],[-.33,-.40]],
    [[-.26,.23],[.05,.43],[.05,-.43]],
    [[-.43,.25],[-.28,.43],[.27,.43],[.43,.25],[.38,.05],[-.42,-.42],[.44,-.42]],
    [[-.41,.37],[.26,.43],[.43,.24],[.25,.04],[-.08,.04],[.25,.015],[.44,-.17],[.31,-.42],[-.39,-.42]],
    [[.26,-.43],[.26,.43],[-.45,-.08],[.45,-.08]],
    [[.43,.42],[-.38,.42],[-.40,.04],[.27,.04],[.43,-.15],[.29,-.42],[-.40,-.42]],
    [[.34,.42],[-.25,.40],[-.44,.17],[-.44,-.24],[-.27,-.43],[.28,-.43],[.44,-.24],[.35,-.04],[-.40,-.04]],
    [[-.43,.42],[.44,.42],[-.12,-.43]],
    [[-.29,.04],[-.43,.23],[-.29,.43],[.29,.43],[.43,.23],[.29,.04],[-.29,.04],[-.44,-.20],[-.29,-.43],[.29,-.43],[.44,-.20],[.29,.04]],
    [[.40,-.04],[-.28,-.04],[-.44,.15],[-.29,.43],[.27,.43],[.44,.24],[.44,-.17],[.25,-.40],[-.34,-.42]]
  ];
  // LOD : silhouette des chiffres à sept traits, au plus 14 triangles par chiffre.
  const segments=[[[-.36,.42],[.36,.42]],[[.40,.36],[.40,.06]],[[.40,-.06],[.40,-.36]],
    [[-.36,-.42],[.36,-.42]],[[-.40,-.36],[-.40,-.06]],[[-.40,.06],[-.40,.36]],[[-.34,0],[.34,0]]];
  const codes=[63,6,91,79,102,109,125,7,127,111];
  // Ruban de peinture (surface, pas volume), sans z-fighting avec les facettes.
  function chiffre(p,n,cy,cz,angle,loin){
    const g=glyphes[n],r=4.58,w=2.65,h=2.38,t=.080;
    const pt=(z,y)=>{const a=angle+y*h/r;return [[1.5-r*Math.cos(a),cy+r*Math.sin(a),cz+z*w],[-Math.cos(a),Math.sin(a),0]];};
    const lignes=loin?segments.filter((_,i)=>codes[n]&(1<<i)):g.slice(1).map((b,i)=>[g[i],b]);
    for(const [a,b] of lignes){
      const u=unit([b[0]-a[0],b[1]-a[1]]),v=[-u[1]*t,u[0]*t];
      const aa=[a[0]-u[0]*t*.45,a[1]-u[1]*t*.45],bb=[b[0]+u[0]*t*.45,b[1]+u[1]*t*.45];
      const s=pt(aa[0]+v[0],aa[1]+v[1]),q=pt(aa[0]-v[0],aa[1]-v[1]),j=pt(bb[0]-v[0],bb[1]-v[1]),k=pt(bb[0]+v[0],bb[1]+v[1]);
      quad(p,s[0],q[0],j[0],k[0],s[1],q[1],j[1],k[1]);
    }
  }
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function melange(n){n=Math.imul(n^(n>>>16),0x45d9f3b);n=Math.imul(n^(n>>>16),0x45d9f3b);return ((n^(n>>>16))>>>0)/4294967296;}
  B.poste[nom]={placement:{recul:[0,0],pas:.055,souplesse:0,rayon:.02,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,g=seed(o.graine),pieces=[],par=Object.create(null);
    const p=k=>{if(!par[k]){const [mat,couleur]=palette[k];par[k]={nom:'poste-'+nom+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:nom};pieces.push(par[k]);}return par[k];};
    const n=loin?12:40;
    cylindre(p('boitier'),[8,20,0],19.8,18,n,'x');
    anneau(p('sertissage'),loin?[[-6,16.9],[-5,20],[1,20],[1,16.9]]:[[-6.3,16.9],[-6.7,18.3],[-6,19.5],[-5,20],[.7,20],[1.3,19.2],[1.3,16.9]],n);
    // Couronne du verre bombé : le centre reste ouvert car aucune matière autorisée
    // ne gère la transmission ; le ménisque périphérique rend l'épaisseur visible.
    if(!loin)anneau(p('joint'),[[-5.7,16.1],[-5.8,17.1],[-3.4,17.1],[-3.3,16.1]],n);
    anneau(p('bord-verre'),loin?[[-8.1,16],[-6.4,18.2],[-4.7,17.2],[-5.7,16]]:[[-8.4,16],[-8.1,17.1],[-7.4,18.25],[-6.2,18.4],[-4.7,17.4],[-5.7,16]],n);
    // Trois guichets séparés, ouvertures de 3.1 mm, profondeur et ombres réelles.
    for(const [a,b] of [[6.2,8.95],[12.05,18.45],[21.55,27.95],[31.05,33.8]])boite(p('masque'),-4.1,-3.15,a,b,-9,9);
    if(!loin)for(const z of [-8.85,8.85])boite(p('masque'),-4.1,-3.15,6.25,33.75,z-.55,z+.55);
    for(let ligne=0;ligne<3;ligne++){
      const cy=10.5+ligne*9.5;
      let h=Array.isArray(o.heures)?o.heures[ligne]:o.heures;
      if(!Number.isFinite(h))h=Math.floor(melange(g^Math.imul(ligne+1,0x9e3779b1))*1000)+.08;
      h=((h%1000)+1000)%1000;
      if(loin)cylindre(p('tambours'),[1.5,cy,0],4.4,16.6,6,'z');
      for(let col=0;col<3;col++){
        const cz=(col-1)*5.7,div=10**(2-col),d=Math.floor(h/div)%10,phase=Math.max(0,h%div-(div-1));
        if(!loin){cylindre(p('tambours'),[1.5,cy,cz],4.4,5.35,24,'z',-phase*TAU/10);}
        if(loin){const a=phase>=.5?1:0;chiffre(p('chiffres'),(d+a)%10,cy,cz,(a-phase)*TAU/10,true);}
        else for(let j=0;j<10;j++)chiffre(p('chiffres'),(d+j)%10,cy,cz,(j-phase)*TAU/10,false);
      }
      if(!loin)cylindre(p('axe'),[1.5,cy,0],.74,18.7,10,'z');
    }
    // Deux éclats fins sur le ménisque périphérique, surface convexe implicite.
    // Pas de disque opaque devant les guichets.
    if(!loin)for(const [debut,fin,largeur] of [[-.95,-.22,.19],[2.12,2.38,.10]]){
      const pt=(r,a)=>[-8.75+.0035*r*r,20+r*Math.cos(a),r*Math.sin(a)];
      const nn=(r,a)=>unit([-1,.007*r*Math.cos(a),.007*r*Math.sin(a)]);
      for(let j=0;j<12;j++){
        const a=debut+(fin-debut)*j/12,b=debut+(fin-debut)*(j+1)/12,r=15.55;
        const wa=largeur*(.15+.85*Math.sin(Math.PI*j/12)),wb=largeur*(.15+.85*Math.sin(Math.PI*(j+1)/12));
        quad(p('reflet'),pt(r,a),pt(r+wa,a),pt(r+wb,b),pt(r,b),nn(r,a),nn(r+wa,a),nn(r+wb,b),nn(r,b));
      }
    }
    // Fines traces de sertissage asymétriques, sans motif répétitif ni texte.
    if(!loin){for(let i=0;i<12;i++){
      const a=melange(g^Math.imul(i+11,0x85ebca6b))*TAU,da=.016+.028*melange(g+i*71),rr=19.05;
      const q=(r,t)=>[-6.02,20+r*Math.cos(t),r*Math.sin(t)],nn=[-1,0,0];
      quad(p('usure'),q(rr,a),q(rr+.065,a),q(rr+.065,a+da),q(rr,a+da),nn,nn,nn,nn);
    }}
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
