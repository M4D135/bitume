(function(B){'use strict';B.poste=B.poste||{};
  // Arc de 4 m mesure sur l'axe, rayon 12 m. La route est du cote z negatif.
  const NOM='vibreur-courbe-d', R=12;
  const palette={beton:[23,[.215,.191,.157]],rouge:[18.125,[.365,.029,.022]],
    rougePasse:[18.125,[.321,.034,.027]],blanc:[18.125,[.69,.61,.49]],
    blancPasse:[18.125,[.63,.555,.443]],eclat:[23,[.245,.217,.177]],granulat:[23,[.145,.128,.108]],
    poussiereRouge:[18.125,[.30,.073,.043]],poussiereBlanche:[18.125,[.52,.445,.34]],gomme:[7.25,[.13,.098,.075]]};
  const add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]);
  const mul=(a,s)=>a.map(x=>x*s), dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 564;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  const pos=(s,y,z)=>[(R-z)*Math.sin(s/R),y,R-(R-z)*Math.cos(s/R)];
  // Profil bas cote piste, rampe de beton et chanfrein de la rive haute.
  const profil=[[-.45,.017],[-.432,.031],[-.36,.044],[-.18,.058],[0,.075],[.18,.091],[.36,.107],[.432,.112],[.45,.082]];
  function hauteur(z){for(let i=1;i<profil.length;i++)if(z<=profil[i][0]){const [a,b]=profil[i-1],[c,d]=profil[i];return b+(d-b)*(z-a)/(c-a);}return .082;}
  // Normales ponderees par angle; on garde un pli franc entre dessus,
  // chant et dessous. Pas de lissage entre deux volumes independants.
  function mesh(piece,p,faces){
    const n=faces.map(([a,b,c])=>unit(cross(sub(p[b],p[a]),sub(p[c],p[a]))));
    const adj=p.map(()=>[]);
    faces.forEach((f,i)=>{for(let j=0;j<3;j++){
      const a=f[j],u=sub(p[f[(j+1)%3]],p[a]),v=sub(p[f[(j+2)%3]],p[a]);
      adj[a].push([i,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))]);
    }});
    faces.forEach((f,i)=>{
      const ns=f.slice(0,3).map(a=>unit(adj[a].reduce((v,[j,w])=>
        faces[j][3]===f[3]&&dot(n[i],n[j])>.66?add(v,mul(n[j],w)):v,[0,0,0])));
      piece.tri.push([p[f[0]],p[f[1]],p[f[2]],...ns]);
    });
  }
  // Grille superieure orientee +y; boucle de perimetre dans le meme sens.
  function volume(piece,grille,bas,fin){
    const n=grille.length,m=grille[0].length,p=grille.flat(),f=[],per=[];
    for(let i=0;i<n-1;i++)for(let j=0;j<m-1;j++){
      const a=i*m+j,b=a+m,c=b+1,d=a+1;
      f.push([a,d,c,0],[a,c,b,0]);
    }
    const tops=f.map(t=>t.slice(0,3).map(i=>p[i]));
    for(let j=0;j<m;j++)per.push(j);
    for(let i=1;i<n;i++)per.push(i*m+m-1);
    for(let j=m-2;j>=0;j--)per.push((n-1)*m+j);
    for(let i=n-2;i>0;i--)per.push(i*m);
    const k=p.length;
    if(fin){
      p.push(...p.slice().map(bas));
      for(const [a,b,c] of f.slice())f.push([a+k,c+k,b+k,2]);
      for(let j=0;j<per.length;j++){const a=per[j],b=per[(j+1)%per.length];f.push([b,a,a+k,1],[b,a+k,b+k,1]);}
    }else{
      p.push(...per.map(a=>bas(p[a])));
      const centre=p.length; p.push(mul(per.reduce((s,_,i)=>add(s,p[k+i]),[0,0,0]),1/per.length));
      for(let j=0;j<per.length;j++){const l=(j+1)%per.length,a=per[j],b=per[l];f.push([b,a,k+j,1],[b,k+j,k+l,1],[k+l,k+j,centre,2]);}
    }
    mesh(piece,p,f);return tops;
  }
  // Micro-lacune de pigment / granulat a nu, ajustee dans une vraie face
  // de la couche, sans carte d'image ni quadrilatere flottant.
  function ecaille(piece,tri,r,taille,allonge,relief,fixe){
    const [a,b,c]=tri,n=unit(cross(sub(b,a),sub(c,a)));
    const u=unit(sub([1,0,0],mul(n,n[0]))),v=cross(n,u);
    const w=.23+.17*r(),t=.23+.17*r(),centre=add(mul(a,1-w-t),add(mul(b,w),mul(c,t)));
    const nb=fixe||5+Math.floor(r()*2),phase=r()*6.28318530718, offsets=[];
    let limite=1;
    for(let j=0;j<nb;j++){
      const angle=phase+j*2*Math.PI/nb,rad=taille*(.65+.35*r());
      const d=add(mul(u,rad*Math.cos(angle)*allonge),mul(v,rad*Math.sin(angle)));
      offsets.push(d);
      for(let k=0;k<3;k++){
        const e=tri[k],dir=sub(tri[(k+1)%3],e),marge=dot(cross(dir,sub(centre,e)),n);
        const perte=-dot(cross(dir,d),n);if(perte>0)limite=Math.min(limite,.82*marge/perte);
      }
    }
    const bord=offsets.map(d=>add(centre,mul(d,limite)));
    const p=bord.map(x=>add(x,mul(n,-.00015))).concat(bord.map(x=>add(x,mul(n,relief*.65))));
    const f=[];p.push(add(centre,mul(n,-.00015)),add(centre,mul(n,relief)));
    for(let i=0;i<nb;i++){
      const j=(i+1)%nb;f.push([2*nb,j,i,2],[2*nb+1,i+nb,j+nb,0],[i,j,j+nb,1],[i,j+nb,i+nb,1]);
    }
    mesh(piece,p,f);
  }
  B.poste[NOM]={placement:{recul:[0,.025],pas:4,souplesse:0,rayon:2.13,raccord:4},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,g=seed(o.graine);
      const pieces=[],table=Object.create(null);
      function piece(k){if(!table[k]){const [mat,couleur]=palette[k];table[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(table[k]);}return table[k];}
      // Cinq blocs de 70 cm et la coupe de raccord de 50 cm. Le joint
      // laisse 6 a 9 mm entre blocs; le pigment s'arrete avant leurs aretes.
      for(let k=0;k<6;k++){
        const r=rng(g^Math.imul(k+1,0x9e3779b1)),s0=-2+k*.7+(k?.0035:0),s1=k===5?2:-2+(k+1)*.7-.0035;
        const n=loin?3:9,m=loin?5:9,grille=[];
        const lignes=loin?[-.45,-.432,0,.432,.45]:profil.map(x=>x[0]);
        for(let i=0;i<n;i++){
          const t=loin?i/2:i===0?0:i===n-1?1:.014+(i-1)/6*.972;
          const ligne=[];
          for(let j=0;j<m;j++){
            let z=lignes[j];
            // Les pertes de peinture sont irregulieres, surtout au passage des pneus.
            if(j===1)z+=.002+.016*r()+(r()<.27?.039*r():0);
            else if(j===m-2)z-=.001+.011*r()+(r()<.23?.027*r():0);
            else if(!loin&&i>0&&i<n-1&&(j===0||j===m-1)&&r()<.40)z+=(j===0?1:-1)*(.002+.012*r());
            let s=s0+(s1-s0)*t;
            if(!loin&&(i===1||i===n-2))s+=(i===1?1:-1)*.005*r();
            const y=hauteur(z)+(r()-.5)*(loin?.0012:.0032)-((i===0||i===n-1)? .0035+.002*r():0);
            ligne.push(pos(s,y,z));
          }
          grille.push(ligne);
        }
        const beton=volume(piece('beton'),grille,p=>[p[0],0,p[2]],false);
        const teinte=k%2?(k===3?'blancPasse':'blanc'):(k===2?'rougePasse':'rouge');
        const peau=grille.slice(loin?0:1,loin?n:n-1).map(l=>l.slice(1,-1).map(p=>add(p,[0,.00165,0])));
        const dessus=volume(piece(teinte),peau,p=>sub(p,[0,.00165,0]),true);
        if(loin)continue;
        // Granulats sombres visibles sur les chanfreins non peints.
        for(let j=0;j<2;j++){
          const i=1+Math.floor(r()*6),col=j?7:0;
          ecaille(piece('granulat'),beton[(i*8+col)*2+(r()<.5?0:1)],r,.004+.006*r(),1.7,.00045,5);
        }
        // Ecailles asymetriques de 1 a 5 cm, poussiere liee aux zones de roulement.
        for(let j=0;j<12;j++){
          const rang=Math.floor(r()*6),col=j<6?Math.floor(r()*2):j<8?4+Math.floor(r()*2):Math.floor(r()*3);
          const tri=dessus[(rang*6+col)*2+(r()<.5?0:1)];
          const cle=j<8?'eclat':j<11?(k%2?'poussiereBlanche':'poussiereRouge'):'gomme';
          ecaille(piece(cle),tri,r,j<8?.005+.018*r():.010+.014*r(),j>=8?3.5+2*r():1.1+.8*r(),.00016+.00042*r());
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
