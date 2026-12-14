(function(B){'use strict';
  B.poste=B.poste||{};
  // Bornes françaises génériques, sans inscription. x : route, z : profondeur.
  const NOM='borne-route', TAU=2*Math.PI;
  const palettes={
    blanc:[18.125,[.70,.68,.62]], rouge:[17,[.36,.044,.032]],
    ciment:[23,[.39,.365,.325]], poussiere:[18.125,[.52,.48,.41]],
    terre:[7,[.23,.20,.153]], mousse:[7,[.105,.132,.068]],
    eclat:[23,[.55,.51,.445]], rose:[18.125,[.40,.072,.054]],
    creux:[7,[.19,.17,.14]], voile:[18.125,[.58,.55,.48]]
  };
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 92;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^s>>>15,1|s);t^=t+Math.imul(t^t>>>7,61|t);return ((t^t>>>14)>>>0)/4294967296;};}
  // Profils [hauteur, demi-largeur, demi-profondeur, matière au-dessus].
  // Le bourrelet supérieur de la kilométrique est bombé seulement en x.
  const profils=[
    [[0,.205,.135,'ciment'],[.045,.207,.136,'ciment'],[.085,.202,.127,'voile'],[.125,.201,.126,'blanc'],[.54,.195,.122,'rouge'],[.61,.189,.120,'rouge'],[.69,.165,.118,'rouge'],[.755,.115,.115,'rouge'],[.79,.035,.108,'rouge'],[.80,.012,.100,'rouge']],
    [[0,.133,.107,'ciment'],[.035,.135,.109,'ciment'],[.075,.128,.100,'voile'],[.112,.127,.099,'blanc'],[.35,.122,.094,'rouge'],[.46,.117,.091,'rouge'],[.48,.102,.077,'rouge']],
    [[0,.110,.110,'ciment'],[.040,.115,.115,'ciment'],[.070,.111,.111,'voile'],[.108,.110,.110,'blanc'],[.29,.106,.106,'rouge'],[.39,.105,.105,'rouge'],[.42,.091,.091,'rouge'],[.435,.065,.065,'rouge']]
  ];
  const simplifications=[[0,2,3,4,6,9],[0,2,3,4,6],[0,2,3,4,6,7]];
  const placement={recul:[.22,.85],pas:18,souplesse:0,rayon:.28,raccord:0};
  function creer(options){
    const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), r=rng(s), loin=o.niveau===1;
    // Variante explicite 0/1/2 ; sinon choix reproductible par graine.
    const modele=Number.isInteger(o.variante)&&o.variante>=0&&o.variante<3?o.variante:s%3;
    const pieces=[], index=Object.create(null);
    function piece(k){if(!index[k]){const [mat,couleur]=palettes[k];index[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(index[k]);}return index[k];}
    const largeur=.94+.12*r(), profondeur=.95+.10*r(), h=.96+.08*r(), inclX=.035*(r()-.5), inclZ=.035*(r()-.5);
    const rotation=.14*(r()-.5), co=Math.cos(rotation), si=Math.sin(rotation);
    const transformer=(x,y,z)=>[x*co-z*si+inclX*y,y,z*co+x*si+inclZ*y];
    const prof=profils[modele], p=loin?simplifications[modele].map(i=>prof[i]):prof;
    const coins=loin?2:4, n=modele===2?(loin?10:24):4*coins;
    const phase=r()*TAU;
    const anneaux=p.map(([y,rx,rz,k],i)=>{
      const a=[];rx*=largeur;rz*=profondeur;
      for(let j=0;j<n;j++){
        let x,z;
        if(modele===2){const t=j*TAU/n;x=rx*Math.cos(t);z=rz*Math.sin(t);}
        else{
          const coin=Math.floor(j/coins), t=(coin+(j%coins)/(coins-1))*Math.PI/2;
          const b=Math.min(.019,rx*.48,rz*.28);
          x=(coin===0||coin===3?1:-1)*(rx-b)+b*Math.cos(t);
          z=(coin<2?1:-1)*(rz-b)+b*Math.sin(t);
        }
        const t=j*TAU/n, usure=loin||i===0||i===p.length-1?0:.0015*Math.sin(5*t+phase)+.001*Math.cos(3*t-phase);
        const lisiere=k==='voile'||(k==='blanc'&&y<.15)?(.007*Math.sin(3*t+phase)+.003*Math.cos(7*t+phase)):0;
        a.push(transformer(x*(1+usure/rx),y*h+(loin?0:lisiere),z*(1+usure/rz)));
      }
      return a;
    });
    const faces=[], dessus=[], norm=anneaux.map(a=>a.map(()=>[0,0,0]));
    function face(k,ids){
      const v=ids.map(([i,j])=>anneaux[i][j]), fn=unit(cross(sub(v[1],v[0]),sub(v[2],v[0])));
      faces.push({k,ids,v,fn});
      for(let q=0;q<3;q++){
        const [i,j]=ids[q], a=sub(v[(q+1)%3],v[q]),b=sub(v[(q+2)%3],v[q]);
        norm[i][j]=add(norm[i][j],mul(fn,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));
      }
    }
    for(let i=0;i<p.length-1;i++)for(let j=0;j<n;j++){
      const k=(j+1)%n, mat=p[i][3];
      face(mat,[[i,j],[i+1,j],[i+1,k]]);face(mat,[[i,j],[i+1,k],[i,k]]);
    }
    // Faces de fermeture à pli net, extérieur seulement, pas de capuchons internes.
    for(const i of [0,p.length-1]){
      const y=p[i][0]*h, c=transformer(0,y,0), nr=i?[0,1,0]:[0,-1,0];
      for(let j=0;j<n;j++){
        let a=anneaux[i][j], b=anneaux[i][(j+1)%n];if(i)[a,b]=[b,a];
        piece(p[i][3]).tri.push([c,a,b,nr,nr,nr]);
        if(i)dessus.push({k:p[i][3],v:[c,a,b],fn:nr});
      }
    }
    const nr=norm.map(a=>a.map(unit));
    for(const f of faces){
      const ns=f.ids.map(([i,j])=>nr[i][j]);f.ns=ns;
      piece(f.k).tri.push([...f.v,...ns]);
    }
    // Patines conformes aux faces, à 0,18-0,32 mm de la surface : éclats
    // irréguliers, coulures verticales et voile terreux au pied. Aucun UV/texture.
    function tache(f,k,u,v,du,dv,nb,relief){
      const [a,b,c]=f.v, ab=sub(b,a),ac=sub(c,a);
      function point(x,y){return add(add(add(a,mul(ab,x)),mul(ac,y)),mul(f.fn,relief));}
      const centre=point(u,v), bord=[], normales=[];
      const normale=(x,y)=>f.ns?unit(add(add(mul(f.ns[0],1-x-y),mul(f.ns[1],x)),mul(f.ns[2],y))):f.fn;
      const nc=normale(u,v);
      const uu=dot(ab,ab), vv=dot(ac,ac), uv=dot(ab,ac), det=uu*vv-uv*uv;
      const vertical=sub([0,1,0],mul(f.fn,f.fn[1]));
      const axe=Math.hypot(...vertical)>.01?unit(vertical):unit(ab), cote=cross(axe,f.fn);
      const phi=(r()-.5)*1.6, d1=add(mul(cote,Math.cos(phi)),mul(axe,Math.sin(phi))), d2=cross(f.fn,d1);
      for(let j=0;j<nb;j++){
        const angle=TAU*j/nb, rad=.55+.45*r();
        const delta=add(mul(d1,Math.cos(angle)*du*rad),mul(d2,Math.sin(angle)*dv*rad));
        const a=dot(delta,ab),b=dot(delta,ac),dx=(a*vv-b*uv)/det,dy=(b*uu-a*uv)/det;
        let t=1;
        if(dx<0)t=Math.min(t,(u-.004)/-dx);
        if(dy<0)t=Math.min(t,(v-.004)/-dy);
        if(dx+dy>0)t=Math.min(t,(.996-u-v)/(dx+dy));
        const x=u+dx*t,y=v+dy*t;bord.push(point(x,y));normales.push(normale(x,y));
      }
      for(let j=0;j<nb;j++){
        let b=bord[j],c=bord[(j+1)%nb],nb1=normales[j],nb2=normales[(j+1)%nb];const face=cross(sub(b,centre),sub(c,centre));
        if(Math.hypot(...face)<1e-10)continue;if(dot(face,f.fn)<0){[b,c]=[c,b];[nb1,nb2]=[nb2,nb1];}
        piece(k).tri.push([centre,b,c,nc,nb1,nb2]);
      }
    }
    if(!loin){
      let restant=1800-pieces.reduce((n,p)=>n+p.tri.length,0);
      const candidats=[...faces,...dessus];
      // Mélange reproductible : le plafond ne prive pas systématiquement le chapeau d'usure.
      for(let j=candidats.length-1;j>0;j--){const k=Math.floor(r()*(j+1));[candidats[j],candidats[k]]=[candidats[k],candidats[j]];}
      for(const f of candidats){
        const area=Math.hypot(...cross(sub(f.v[1],f.v[0]),sub(f.v[2],f.v[0])))/2;
        if(area<.00015)continue;
        const rouge=f.k==='rouge', bas=f.k==='voile'||f.k==='ciment';
        const nombre=Math.min(5,Math.ceil(area*(bas?190:95)));
        for(let q=0;q<nombre&&restant>=5;q++,restant-=5){
          const u=.13+.63*r(),v=.12+(.83-u)*r();
          const tir=r(), k=bas?(tir<.50?'terre':tir<.80?'poussiere':'mousse'):
            rouge?(tir<.52?'rose':tir<.89?'eclat':'creux'):(tir<.46?'voile':tir<.72?'poussiere':tir<.91?'eclat':'creux');
          const taille=.003+.012*r(), facteur=bas?1.8:rouge?1.1:.8;
          const coulure=!bas&&!rouge&&k==='voile';
          tache(f,k,u,v,taille*(coulure?.56:facteur),taille*(coulure?2.7:.45+1.4*r()),5,.00018+.00013*r());
        }
      }
    }else{
      // Taches larges uniquement au LOD, sans bruit subpixel.
      const candidats=faces.filter(f=>f.k==='ciment'||f.k==='blanc');
      for(let j=0;j<4;j++){
        const f=candidats[Math.floor(r()*candidats.length)];
        tache(f,j%2?'poussiere':'terre',.32,.30,.016,.018,4,.00024);
      }
    }
    return pieces;
  }
  B.poste[NOM]={placement,creer};
})(globalThis.BITUME=globalThis.BITUME||{});
