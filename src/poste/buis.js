(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = 2 * Math.PI;
  const add = (a,b) => a.map((v,i) => v+b[i]);
  const sub = (a,b) => a.map((v,i) => v-b[i]);
  const mul = (a,s) => a.map(v => v*s);
  const dot = (a,b) => a.reduce((s,v,i) => s+v*b[i],0);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a,1/Math.hypot(...a));
  const mix = (a,b,t) => add(a,mul(sub(b,a),t));
  const phi = (1+Math.sqrt(5))/2;
  const ico = [[-1,phi,0],[1,phi,0],[-1,-phi,0],[1,-phi,0],[0,-1,phi],[0,1,phi],[0,-1,-phi],[0,1,-phi],[phi,0,-1],[phi,0,1],[-phi,0,-1],[-phi,0,1]].map(unit);
  const facesIco = [[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]];
  const palettes = {
    printemps: [[.024,.049,.012],[.035,.076,.017],[.053,.111,.025],[.075,.149,.032],[.114,.206,.041],[.172,.271,.063]],
    ete: [[.018,.038,.009],[.027,.058,.013],[.041,.086,.018],[.055,.112,.024],[.072,.141,.029],[.098,.177,.038]],
    automne: [[.023,.040,.011],[.034,.061,.014],[.047,.084,.019],[.068,.110,.026],[.093,.138,.033],[.132,.155,.040]],
    hiver: [[.024,.033,.011],[.037,.048,.014],[.056,.067,.020],[.077,.087,.025],[.107,.106,.032],[.139,.119,.040]]
  };
  function seed(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g >>> 0;
    if (typeof g !== 'string') return 44;
    let h = 2166136261;
    for (let i=0;i<g.length;i++) h=Math.imul(h^g.charCodeAt(i),16777619);
    return h>>>0;
  }
  function rng(s) {
    return () => {
      s=(s+0x6d2b79f5)>>>0;
      let t=Math.imul(s^(s>>>15),1|s);
      t^=t+Math.imul(t^(t>>>7),61|t);
      return ((t^(t>>>14))>>>0)/4294967296;
    };
  }
  function frame(w) {
    const u=unit(cross(w,Math.abs(w[1])<.9?[0,1,0]:[1,0,0]));
    return [u,cross(w,u)];
  }
  // Chaque composante est un volume fermé. Normales pondérées par angle,
  // calculées indépendamment pour les feuilles, les rameaux et les bouquets.
  function mesh(piece,p,f) {
    const center=mul(p.reduce(add,[0,0,0]),1/p.length);
    const n=p.map(()=>[0,0,0]);
    const faces=f.map(t=>{
      const a=t.slice();
      let v=cross(sub(p[a[1]],p[a[0]]),sub(p[a[2]],p[a[0]]));
      if(dot(v,sub(p[a[0]],center))<0){[a[1],a[2]]=[a[2],a[1]];v=mul(v,-1);}
      v=unit(v);
      for(let i=0;i<3;i++){
        const j=a[i],u=sub(p[a[(i+1)%3]],p[j]),w=sub(p[a[(i+2)%3]],p[j]);
        n[j]=add(n[j],mul(v,Math.atan2(Math.hypot(...cross(u,w)),dot(u,w))));
      }
      return a;
    });
    const normals=n.map(unit);
    for(const a of faces)(typeof piece==='function'?piece():piece).tri.push([...a.map(i=>p[i]),...a.map(i=>normals[i])]);
  }
  function tige(piece,a,b,r) {
    const [u,v]=frame(unit(sub(b,a))),p=[],f=[[0,2,1],[3,4,5]];
    for(let k=0;k<2;k++)for(let j=0;j<3;j++){
      const ang=j*TAU/3,rr=r*(k?.54:1);
      const d=add(mul(u,Math.cos(ang)*rr),mul(v,Math.sin(ang)*rr));
      const q=add(k?b:a,d);q[1]=Math.max(0,q[1]);p.push(q);
    }
    for(let j=0;j<3;j++){const k=(j+1)%3;f.push([j,k,k+3],[j,k+3,j+3]);}
    mesh(piece,p,f);
  }
  // Enveloppe continue, asymétrique et bosselée à plusieurs échelles.
  // Les deux LOD utilisent exactement la même fonction de forme.
  function couronne(g,phase,ex,ez) {
    const verts=ico.slice();let faces=facesIco;
    for(let i=0;i<2;i++){
      const cache=new Map(),f=[];
      const mid=(j,k)=>{
        const key=Math.min(j,k)+','+Math.max(j,k);
        if(!cache.has(key)){cache.set(key,verts.length);verts.push(unit(add(verts[j],verts[k])));}
        return cache.get(key);
      };
      for(const [a,b,c] of faces){const ab=mid(a,b),bc=mid(b,c),ca=mid(c,a);f.push([a,ab,ca],[b,bc,ab],[c,ca,bc],[ab,bc,ca]);}
      faces=f;
    }
    const r=rng(g^0xc4d0731c),p1=r()*TAU,p2=r()*TAU;
    const p=verts.map(([x,y,z])=>{
      const a=Math.atan2(z,x),q=Math.sqrt(x*x+z*z);
      const lobe=1+.095*Math.sin(3*a+phase)*q+.074*Math.sin(5*a+2.7*y+p1)*q
        +.10*Math.sin(7*x+5*y-6*z+p2)*Math.cos(5*z+4*y)
        +.048*Math.sin(29*x-19*y+21*z+p1)*Math.sin(17*x+23*y-13*z+p2);
      const largeur=1-.14*y+.06*Math.sin(4*y+p2);
      return [.72*ex*x*lobe*largeur+.065*y, .79+.63*y*lobe, .67*ez*z*lobe*largeur-.035*y];
    });
    return {p,faces};
  }
  // Un limbe fermé à quatre faces : la nervure et le revers ont deux
  // diagonales différentes. Le pli du bord sépare leurs normales, les
  // deux faces de chaque côté partagent une normale le long de la nervure.
  function feuille(piece,c,d,n,l,w) {
    const u=unit(sub(d,mul(n,dot(d,n)))),v=cross(n,u);
    const p=[add(c,add(mul(u,-l*.5),mul(n,l*.045))),add(c,add(mul(u,l*.5),mul(n,l*.045))),add(c,add(mul(u,.055*l),mul(v,w*.5))),add(c,add(mul(u,.055*l),mul(v,-w*.5)))];
    const f=[[0,2,1],[0,1,3],[2,0,3],[2,3,1]];
    const center=mul(p.reduce(add,[0,0,0]),.25);
    for(let i=0;i<4;i+=2){
      const fs=f.slice(i,i+2).map(t=>{
        let nn=cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]]));
        if(dot(nn,sub(p[t[0]],center))<0){[t[1],t[2]]=[t[2],t[1]];nn=mul(nn,-1);}
        return [t,unit(nn)];
      });
      const mid=unit(add(fs[0][1],fs[1][1]));
      for(const [t,nn] of fs)piece.tri.push([...t.map(j=>p[j]),...t.map(j=>fs.every(([a])=>a.includes(j))?mid:nn)]);
    }
  }
  // Certains limbes extérieurs ont un contour hexagonal arrondi, plutôt
  // qu'un losange. Deux nappes orientées, avec pli périphérique net.
  function feuilleOvale(piece,c,d,n,l,w) {
    const u=unit(sub(d,mul(n,dot(d,n)))),v=cross(n,u);
    const xy=[[-.5,0],[-.23,.43],[.19,.50],[.5,0],[.19,-.50],[-.23,-.43]];
    const p=xy.map(([x,y],i)=>add(c,add(add(mul(u,x*l),mul(v,y*w)),mul(n,(i===0||i===3)?l*.075:0))));
    const faces=[[0,1,2],[0,2,3],[0,3,4],[0,4,5],[0,5,1],[1,5,4],[1,4,2],[2,4,3]];
    const center=mul(p.reduce(add,[0,0,0]),1/6);
    for(let i=0;i<8;i+=4){
      const nrm=p.map(()=>[0,0,0]);
      const fs=faces.slice(i,i+4).map(t=>{
        let nn=cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]]));
        if(dot(nn,sub(p[t[0]],center))<0){[t[1],t[2]]=[t[2],t[1]];nn=mul(nn,-1);}
        nn=unit(nn);for(const j of t)nrm[j]=add(nrm[j],nn);return t;
      });
      for(const t of fs)piece.tri.push([...t.map(j=>p[j]),...t.map(j=>unit(nrm[j]))]);
    }
  }
  function bourgeon(piece,c,n,taille) {
    const [u,v]=frame(n);
    const p=[add(c,mul(n,taille)),add(c,mul(n,-taille*.5)),add(c,mul(u,taille*.65)),add(c,mul(v,taille*.65)),add(c,mul(u,-taille*.65)),add(c,mul(v,-taille*.65))];
    const f=[];for(let i=0;i<4;i++){const j=2+i,k=2+(i+1)%4;f.push([0,j,k],[1,k,j]);}
    mesh(piece,p,f);
  }
  B.poste['buis']={
    placement:{recul:[1.2,5.5],pas:2.2,souplesse:.20,rayon:1.04,raccord:0},
    creer(options) {
      const o=options&&typeof options==='object'?options:{};
      const g=seed(o.graine),loin=o.niveau===1;
      const saison=typeof o.saison==='string'&&Object.hasOwn(palettes,o.saison)?o.saison:'automne';
      const palette=palettes[saison],pieces=[],index=Object.create(null);
      const piece=(nom,mat,couleur)=>{
        if(!index[nom]){index[nom]={nom:'poste-buis-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:'buis'};pieces.push(index[nom]);}
        return index[nom];
      };
      const bois=piece('bois',26,[.083,.062,.032]);
      const coeur=i=>piece('coeur-'+i,27,palette[1].map((c,k)=>c*(.82+.14*i)+(k===0?.002*i:0)));
      const limbe=i=>piece('limbe-'+i,27,palette[i]);
      const tirage=(f,i)=>rng(g^Math.imul(f,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
      const global=tirage(1,0),phase=global()*TAU,ex=.91+.12*global(),ez=.85+.13*global();
      const racines=[];
      for(let i=0;i<4;i++){
        const a=phase+i*TAU/4,base=[.045*Math.cos(a),0,.045*Math.sin(a)];
        const haut=[.13*Math.cos(a),.28+.05*global(),.13*Math.sin(a)];
        racines.push(haut);
        if(!loin||i<2)tige(bois,base,haut,.026);
      }
      const crown=couronne(g,phase,ex,ez);
      const couleurR=tirage(5,0);
      mesh(()=>coeur(Math.min(3,Math.floor(couleurR()*4))),crown.p,crown.faces);
      if(!loin){
        // Bois visible au pied et entre les feuilles les plus basses.
        for(let i=0;i<16;i++){
          const r=tirage(2,i),az=phase+i*2.39996323;
          const h=.38+.64*r(),rad=.24+.25*r();
          const fin=[rad*Math.cos(az),h,rad*Math.sin(az)];
          const start=racines[i%4],coude=mix(start,fin,.57);coude[1]-=.055;
          tige(bois,start,coude,.009);tige(bois,coude,fin,.005);
        }
        // Echantillonnage stratifié des facettes : les limbes sont implantés
        // sur la surface et se recouvrent, plutôt que de flotter autour.
        for(let i=0;i<328;i++){
          const r=tirage(4,i),idx=Math.floor((i+r())*crown.faces.length/328);
          const [a,b,c]=crown.faces[idx].map(j=>crown.p[j]);
          let n=unit(cross(sub(b,a),sub(c,a)));
          let s=.16+.62*r(),t=.16+.62*r();if(s+t>.92){s=1-s;t=1-t;}
          const pos=add(a,add(mul(sub(b,a),s),mul(sub(c,a),t)));
          if(dot(n,sub(pos,[0,.79,0]))<0)n=mul(n,-1);
          const [u,v]=frame(n),ang=r()*TAU;
          const d=add(mul(u,Math.cos(ang)),mul(v,Math.sin(ang)));
          for(const sens of [-1,1]){
            const l=.073+.044*r(),w=l*(.60+.17*r());
            const pc=add(pos,add(mul(d,sens*l*.32),mul(n,.010+.025*r())));
            const norm=unit(add(n,add(mul(d,sens*(.14+.37*r())),mul(v,.62*(r()-.5)))));
            const teinte=1+Math.floor(r()*5);
            (i%10===0?feuilleOvale:feuille)(limbe(teinte),pc,mul(d,sens),norm,l,w);
          }
        }
      }
      // Fleurs discrètes jaunâtres au printemps, capsules vertes en été,
      // puis brunies à l'automne. Le buis reste feuillé en hiver.
      if(saison!=='hiver'){
        const fleurs=saison==='printemps',couleur=fleurs?[.23,.26,.055]:saison==='ete'?[.084,.13,.025]:[.11,.075,.031];
        const p=piece(fleurs?'fleurs':'capsules',27,couleur);
        for(let i=0;i<(loin?1:11);i++){
          const r=tirage(6,i),f=crown.faces[Math.floor(r()*crown.faces.length)];
          const [a,b,d]=f.map(j=>crown.p[j]);
          const u=.18+.28*r(),v=.18+.28*r();
          const c=add(a,add(mul(sub(b,a),u),mul(sub(d,a),v))),n=unit(sub(c,[0,.79,0]));
          bourgeon(p,add(c,mul(n,.021)),n,fleurs?.009:.012);
        }
      }
      // Hauteur nominale conservée entre niveaux, assise à y=0. Transformation
      // affine appliquée aussi aux normales (inverse transposée).
      let max=0;
      for(const p of pieces)for(const t of p.tri)for(let k=0;k<3;k++)max=Math.max(max,t[k][1]);
      const sy=1.5/max,vent=typeof o.vent==='number'&&Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent))*.035:0;
      // Chaque sommet peut être partagé : transformer une seule fois.
      const sommets=new Set(),normales=new Set();
      for(const p of pieces)for(const t of p.tri)for(let k=0;k<3;k++){
        const v=t[k],n=t[k+3];
        if(!sommets.has(v)){sommets.add(v);v[1]*=sy;v[0]+=vent*v[1];}
        if(!normales.has(n)){normales.add(n);const u=unit([n[0],n[1]/sy-vent*n[0],n[2]]);n.splice(0,3,...u);}
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
