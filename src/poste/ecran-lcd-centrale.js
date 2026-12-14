(function(B){'use strict';B.poste=B.poste||{};
  // Vue depuis le pilote (-x), largeur selon z, hauteur selon y. RGB linéaire.
  const NOM='ecran-lcd-centrale', C=.04;
  const palette={boitier:[7.375,[.018,.021,.023]],cadre:[17,[.028,.033,.036]],joint:[7.25,[.009,.013,.013]],lcd:[17,[.012,.037,.027]],matrice:[7,[.019,.051,.035]],vert:[18.125,[.125,.64,.235]],vertDoux:[18.125,[.062,.28,.112]],froid:[17,[.027,.085,.075]],reflet:[17,[.023,.065,.060]],liseret:[17,[.042,.048,.050]]};
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>a.map(v=>v/Math.hypot(...a));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  // Contour antihoraire vu du pilote, congés échantillonnés aux extrémités.
  function contour(x,w,h,r,n,y=C,z=0){const p=[];for(let k=0;k<4;k++)for(let j=0;j<=n;j++){const a=(k+j/n)*Math.PI/2;const cy=k<2?h/2-r:-h/2+r,cz=(k===0||k===3)?w/2-r:-w/2+r;p.push([x,y+cy+r*Math.sin(a),z+cz+r*Math.cos(a)]);}return p;}
  function tri(p,a,b,c,na,nb,nc){const n=unit(cross(sub(b,a),sub(c,a)));p.tri.push([a,b,c,na||n,nb||n,nc||n]);}
  // Normales radiales lissées sur les flancs des congés, plis nets aux plans.
  function flanc(p,a,b,lisse){const n=a.length;const normales=a.map((v,i)=>{const u=a[(i+n-1)%n],w=a[(i+1)%n];const t=unit(sub(w,u));return [0,-t[2],t[1]];});for(let i=0;i<n;i++){const j=(i+1)%n;if(lisse){const na=normales[i],nb=normales[j];tri(p,a[i],b[i],b[j],na,na,nb);tri(p,a[i],b[j],a[j],na,nb,nb);}else{tri(p,a[i],b[i],b[j]);tri(p,a[i],b[j],a[j]);}}}
  function disque(p,x0,x1,w,h,r,n,y=C,z=0){const a=contour(x0,w,h,r,n,y,z),b=contour(x1,w,h,r,n,y,z);for(let i=1;i<a.length-1;i++){tri(p,a[0],a[i],a[i+1]);tri(p,b[0],b[i+1],b[i]);}flanc(p,a,b,true);}
  // Anneau fermé : profil extérieur avant -> intérieur avant -> arrière.
  function anneau(p,profils,n){const q=profils.map(([x,w,h,r])=>contour(x,w,h,r,n));for(let k=0;k<q.length;k++){const a=q[k],b=q[(k+1)%q.length];const m=a.length;const ns=(r,i)=>unit(cross(sub(r[(i+1)%m],r[(i+m-1)%m]),sub(b[i],a[i])));for(let i=0;i<m;i++){const j=(i+1)%m,ai=ns(a,i),aj=ns(a,j),bi=ns(b,i),bj=ns(b,j);tri(p,a[i],a[j],b[j],ai,aj,bj);tri(p,a[i],b[j],b[i],ai,bj,bi);}}}
  function bloc(p,x0,x1,y,z,w,h){const a=[x0,y-h/2,z-w/2],b=[x0,y-h/2,z+w/2],c=[x0,y+h/2,z+w/2],d=[x0,y+h/2,z-w/2],e=[x1,a[1],a[2]],f=[x1,b[1],b[2]],g=[x1,c[1],c[2]],h2=[x1,d[1],d[2]];const q=[[a,b,c,d],[e,h2,g,f],[a,e,f,b],[b,f,g,c],[c,g,h2,d],[d,h2,e,a]];for(const [u,v,w,t]of q){tri(p,u,v,w);tri(p,u,w,t);}}
  B.poste[NOM]={placement:{recul:[0,0],pas:.16,souplesse:0,rayon:.081,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,g=seed(o.graine),n=loin?1:6;
    const pieces=[],dict=Object.create(null);function piece(nom){if(!dict[nom]){const [mat,couleur]=palette[nom];dict[nom]={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(dict[nom]);}return dict[nom];}
    disque(piece('boitier'),-.004,.026,.140,.080,.006,n);
    anneau(piece('cadre'),[[-.004,.140,.080,.006],[-.010,.139,.079,.0058],[-.012,.136,.076,.0054],[-.012,.125,.065,.0038],[-.005,.120,.060,.003],[-.004,.120,.060,.003]],n);
    anneau(piece('joint'),[[-.0052,.121,.061,.003],[-.0052,.117,.057,.002],[-.003,.117,.057,.002],[-.003,.121,.061,.003]],loin?1:3);
    disque(piece('lcd'),-.0048,.0005,.119,.059,.0028,n);
    const x=-.00496,ar=-.00481;
    // Halo périphérique bleu-vert, par géométrie colorée (pas de shader ajouté).
    anneau(piece('froid'),[[-.00491,.116,.056,.002],[-.00491,.114,.054,.0017],[-.00483,.114,.054,.0017],[-.00483,.116,.056,.002]],loin?1:3);
    // Motifs de diagnostic abstraits : aucun alphabet, chiffre ou logo.
    const formes=['1100110010011100101010011','0110010101000111100010110','1001111000010100011011001','1011000110100011100100110','0101110010001011100011010','1101000101110001001110010'];
    const shift=g%formes.length,barres=7+(g%5);
    if(loin){
      for(let i=0;i<6;i++)bloc(piece((i+shift)%2?'vertDoux':'vert'),x,ar,.052,-.044+i*.0175,.009,.006);
      for(let i=0;i<6;i++)bloc(piece(i<Math.round(barres*6/16)?'vert':'vertDoux'),x,ar,.035,-.045+i*.015,.010,.004);
      bloc(piece('vertDoux'),x,ar,.023,-.010,.084,.0025);
      return pieces;
    }
    // Très fin liseré moulé sur le cadre satiné, et nervures de maintien au dos.
    anneau(piece('liseret'),[[-.01215,.133,.073,.0049],[-.01215,.132,.072,.0046],[-.01201,.132,.072,.0046],[-.01201,.133,.073,.0049]],3);
    for(let i=0;i<4;i++)bloc(piece('boitier'),.0258,.027,.04,-.048+i*.032,.0025,.051);
    const pitch=.00265;
    
    // Six groupes de 5 x 5 points, petits espaces entre les groupes.
    for(let j=0;j<6;j++){const f=formes[(j+shift)%6];for(let r=0;r<5;r++)for(let c=0;c<5;c++){const actif=f[r*5+c]==='1';bloc(piece(actif?((j===0||j===5)?'vertDoux':'vert'):'matrice'),actif?x:-.00488,ar,.059-r*pitch,-.05035+(j*7+c)*pitch,.00189,.00189);}}
    // Repères courts de l'échelle, sans chiffres lisibles.
    for(let i=0;i<16;i++)bloc(piece('vertDoux'),-.00492,ar,.0405,-.049+i*.0063,.00065,i%4===0?.0015:.00065);
    // Barre principale à segments verticaux, double rangée de télémétrie.
    for(let i=0;i<16;i++)bloc(piece(i<barres?'vert':'matrice'),x,ar,.033,-.049+i*.0063,.0045,.007);
    for(let i=0;i<22;i++)bloc(piece(i<10+(g%9)?'vertDoux':'matrice'),x,ar,.023,-.050+i*.0048,.0032,.0027);
    // Deux stries périphériques froides discrètes, hors matrice.
    bloc(piece('reflet'),-.00494,-.00481,.065,0,.098,.00028);
    bloc(piece('reflet'),-.00494,-.00481,.015,0,.098,.00020);
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
