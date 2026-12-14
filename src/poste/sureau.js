(function(B){'use strict';B.poste=B.poste||{};
  const TAU=2*Math.PI, add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const radial=a=>[Math.cos(a),0,Math.sin(a)], up=[0,1,0];
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  function frame(w,ref){const u=unit(cross(ref||(Math.abs(w[1])<.9?up:[1,0,0]),w));return [u,cross(w,u)];}
  const couleurs={printemps:[[.073,.155,.029],[.118,.224,.048],[.042,.099,.022]],ete:[[.037,.105,.019],[.065,.149,.032],[.025,.071,.016]],automne:[[.105,.137,.028],[.237,.188,.041],[.064,.095,.023]]};
  B.poste['sureau']={placement:{recul:[1.6,6],pas:2.7,souplesse:.72,rayon:2.1,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), loin=o.niveau===1;
    const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
    const vent=Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
    const pieces=[], registre=Object.create(null), r=rng(s);
    function piece(nom,mat,couleur){if(!registre[nom]){registre[nom]={nom:'poste-sureau-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:'sureau'};pieces.push(registre[nom]);}return registre[nom];}
    const bois=piece('tronc',26,[.083,.065,.044]), rameau=piece('rameaux',26,[.115,.102,.069]);
    const courbe=p=>[p[0]+vent*.17*(p[1]/3)**2,p[1],p[2]+vent*.065*(p[1]/3)**2];
    // Maillage fermé orienté par volume signé ; normales pondérées par angle.
    function mesh(p,p0,f0){const v=p0.map(courbe),f=f0.map(x=>x.slice()), origin=v[0];
      let vol=0;for(const [a,b,c] of f)vol+=dot(sub(v[a],origin),cross(sub(v[b],origin),sub(v[c],origin)));
      if(vol<0)for(const t of f)[t[1],t[2]]=[t[2],t[1]];
      const n=v.map(()=>[0,0,0]), faces=[];
      for(const t of f){const fn=unit(cross(sub(v[t[1]],v[t[0]]),sub(v[t[2]],v[t[0]])));faces.push(fn);
        for(let j=0;j<3;j++){const i=t[j],a=sub(v[t[(j+1)%3]],v[i]),b=sub(v[t[(j+2)%3]],v[i]);n[i]=add(n[i],mul(fn,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));}}
      const ns=n.map(unit);f.forEach((t,i)=>{const fn=faces[i];p.tri.push([...t.map(j=>v[j]),...t.map(j=>dot(ns[j],fn)>1e-6?ns[j]:fn)]);});
    }
    function tube(p,pts,radii,n,sol=false){const v=[],f=[],w0=unit(sub(pts[pts.length-1],pts[0])),ref=Math.abs(w0[1])>.75?[1,0,0]:up;
      for(let j=0;j<pts.length;j++){const w=sol&&j===0?up:unit(sub(pts[Math.min(j+1,pts.length-1)],pts[Math.max(0,j-1)]));const [u,z]=frame(w,ref);
        for(let i=0;i<n;i++){const a=i*TAU/n;v.push(add(pts[j],add(mul(u,radii[j]*Math.cos(a)),mul(z,radii[j]*Math.sin(a)))));}}
      for(let j=0;j<pts.length-1;j++)for(let i=0;i<n;i++){const a=j*n+i,b=j*n+(i+1)%n;f.push([a,b,b+n],[a,b+n,a+n]);}
      const top=(pts.length-1)*n;for(let i=1;i<n-1;i++)f.push([0,i+1,i],[top,top+i,top+i+1]);mesh(p,v,f);
    }
    // Fuseau à section triangulaire : pédoncules et rameaux distants.
    function fuseau(p,a,b,rayon){const [u,v]=frame(unit(sub(b,a))),c=mix(a,b,.30),pts=[a,b],f=[];
      for(let i=0;i<3;i++){const t=i*TAU/3;pts.push(add(c,add(mul(u,rayon*Math.cos(t)),mul(v,rayon*Math.sin(t)))));}
      for(let i=0;i<3;i++){const j=2+i,k=2+(i+1)%3;f.push([0,k,j],[1,j,k]);}mesh(p,pts,f);
    }
    // Folioles opposées, nervure bombée, marge asymétrique à petites dents.
    function feuille(p,a,b,w,roulis){const d=unit(sub(b,a)), h=unit(cross(d,Math.abs(d[1])<.94?up:[1,0,0])), n=cross(h,d);
      const u=add(mul(h,Math.cos(roulis)),mul(n,Math.sin(roulis))), v=cross(u,d);
      const pt=(t,k)=>add(mix(a,b,t),mul(u,k*w));
      const pts=[a,pt(.27,.90),pt(.44,.77),pt(.67,.89),b,pt(.70,-.82),pt(.47,-.72),pt(.25,-.85)];
      const c=mix(a,b,.43);pts.push(add(c,mul(v,w*.18)),add(c,mul(v,-w*.055)));
      const f=[];for(let i=0;i<8;i++){const j=(i+1)%8;f.push([8,i,j],[9,j,i]);}mesh(p,pts,f);
    }
    function grain(p,c,rx,ry,rz,a){const u=radial(a),v=radial(a+Math.PI/2),pts=[add(c,[0,ry,0]),add(c,[0,-ry,0]),add(c,mul(u,rx)),add(c,mul(v,rz)),add(c,mul(u,-rx)),add(c,mul(v,-rz))],f=[];
      for(let i=0;i<4;i++){const j=2+i,k=2+(i+1)%4;f.push([0,j,k],[1,k,j]);}mesh(p,pts,f);
    }
    function compose(a,az,taille,i){if(saison==='hiver'||(saison==='automne'&&i%13===4))return;
      const q=rng(s^Math.imul(i+1,0x85ebca6b)),d=unit(add(radial(az),[0,-.72+1.30*q(),0])),u=radial(az+Math.PI/2),b=add(a,mul(d,taille));
      const pal=couleurs[saison], nom='feuille'+(i%3), p=piece(nom,27,pal[i%3]);
      if(loin){
        // Silhouette continue de trois folioles : la base touche le rameau.
        const v0=unit(cross(u,d)), roll=(q()-.5)*2.1, side=add(mul(u,Math.cos(roll)),mul(v0,Math.sin(roll))),v=unit(cross(side,d)), pts=[a,add(mix(a,b,.56),mul(side,taille*.59)),add(mix(a,b,.69),mul(side,taille*.18)),b,add(mix(a,b,.69),mul(side,-taille*.18)),add(mix(a,b,.56),mul(side,-taille*.59))];
        const c=mix(a,b,.50);pts.push(add(c,mul(v,.025)),add(c,mul(v,-.009)));
        const f=[];for(let j=0;j<6;j++){const k=(j+1)%6;f.push([6,j,k],[7,k,j]);}mesh(p,pts,f);return;
      }
      fuseau(rameau,a,b,.0028);
      const paires=[.30,.59];for(const t of paires)for(const signe of [-1,1]){
        const c=mix(a,b,t), l=taille*(.47+(1-t)*.18), fin=add(c,add(mul(u,signe*l*.91),add(mul(d,l*.54),[0,.21*(q()-.55),0])));
        feuille(p,c,fin,l*.38,(q()-.5)*2.1);}
      const debut=mix(a,b,.65);feuille(p,debut,add(b,mul(d,taille*.14)),taille*.16,(q()-.5)*1.8);
    }
    function bouquet(a,az,i){if(saison==='hiver')return;const q=rng(s^Math.imul(i+1,0x9e3779b1)),print=saison==='printemps';
      const p=piece(print?'ombelles':'baies',print?27:17,print?[.83,.81,.70]:[.014,.009,.025]);
      const autre=piece(print?'fleur-creme':'baies-mures',print?27:17,print?[.65,.65,.53]:[.025,.016,.034]);
      const ped=piece(print?'pedoncules-verts':'pedoncules-pourpres',26,print?[.082,.141,.032]:[.13,.043,.039]);
      const c=add(a,[.045*Math.cos(az),print?.085:-.085,.045*Math.sin(az)]);
      fuseau(ped,a,c,.006);const n=loin?2:10;
      for(let j=0;j<n;j++){const theta=az+j*2.39996323,rr=(loin?.065:print?.115:.065)*Math.sqrt((j+.6)/n), hauteur=print?.016+.025*q()+.030*Math.sin(theta):-.025-.055*q();
        const b=add(c,add(mul(radial(theta),rr),[0,hauteur,0]));
        if(!loin&&j%4===0)fuseau(ped,c,b,.0027);
        const rayon=print?(loin?.068:.026+.012*q()):(loin?.030:.009+.004*q());
        if(loin){fuseau(j%3? p:autre,add(b,[0,-rayon*.52,0]),add(b,[0,rayon*.52,0]),rayon);}else grain(j%3?p:autre,b,rayon,rayon*(print?.28:.93),rayon*.92,theta);
      }
    }
    const phase=r()*TAU;
    for(let i=0;i<6;i++){
      const az=phase+i*2.39996323+.48*(r()-.5),d=radial(az),cote=radial(az+Math.PI/2),h=i===0?2.87:2.17+.59*r(),ecart=i===0?.32:.70+.28*r();
      const a=mul(d,.13+.14*r()),b=add(mul(d,ecart*.25),[0,h*.32,0]),c=add(mul(d,ecart*.70),[0,h*.72,0]),fin=add(add(mul(d,ecart),mul(cote,.13*(r()-.5))),[0,h,0]);
      const rayon=.037+.014*r();tube(bois,loin?[a,c,fin]:[a,b,c,fin],loin?[rayon,.021,.005]:[rayon,.031,.018,.004],loin?3:5,true);
      for(let j=0;j<3;j++){
        const t=.25+j*.24+.13*r(),an=az+(j===0?-1:j===1?1:-.32)*( .68+.7*r()),dir=radial(an);
        const depart=t<.32?mix(a,b,t/.32):t<.72?mix(b,c,(t-.32)/.4):mix(c,fin,(t-.72)/.28);
        const len=(.63-.105*j)*(.73+.50*r()),bout=add(depart,add(mul(dir,len),[0,.045+.28*r(),0]));
        const milieu=add(mix(depart,bout,.52),[0,.09,0]);
        const angle=an+.75*(r()-.5), taille=.49+.12*r(), taille2=.50+.12*r();
        if(loin){if(j===0&&i%2===0)continue;fuseau(rameau,depart,bout,.012);}else tube(rameau,[depart,milieu,bout],[.013,.008,.0025],3);
        compose(bout,angle,taille*(loin?1.20:1),i*6+j*2);
        if(!loin)compose(j===2?mix(c,fin,.78):milieu,an+(j%2?-.95:.95),taille2,i*6+j*2+1);
      }
      if(!loin||i!==5)bouquet(fin,az,i);
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
