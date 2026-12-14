(function(B){'use strict';B.poste=B.poste||{};
  // Arc de 4 m mesuré sur l'axe du vibreur ; côté chaussée : z négatif.
  const NOM='vibreur-courbe-c', R=12;
  const palette={
    rouge:[18.125,[.35,.043,.028]], rougeUse:[18.125,[.33,.042,.029]],
    rougePoussiere:[18.125,[.375,.054,.035]], rougeGomme:[18.125,[.31,.039,.027]],
    ivoire:[18.125,[.61,.53,.43]], ivoireUse:[18.125,[.58,.505,.408]],
    ivoirePoussiere:[18.125,[.64,.555,.45]], ivoireGomme:[18.125,[.55,.47,.38]],
    beton:[23,[.23,.20,.17]], eclat:[23,[.35,.30,.24]],
    granulat:[23,[.43,.37,.31]], pore:[23,[.13,.105,.087]]
  };
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const h=Math.hypot(...a);return a.map(v=>v/h);};
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 471;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  function arc(s,y,z){const a=s/R;return [(R-z)*Math.sin(a),y,R-(R-z)*Math.cos(a)];}
  const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  function creer(o){
    o=o&&typeof o==='object'?o:{};
    const loin=o.niveau===1,g=seed(o.graine),pieces=[],parNom=Object.create(null);
    function piece(k){if(!parNom[k]){const [mat,couleur]=palette[k];parNom[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(parNom[k]);}return parNom[k];}
    // Les six blocs sont des volumes fermés. La peau est répartie par matière,
    // sans plaques superposées ni z-fighting ; les éclats entament réellement le relief.
    for(let bloc=0;bloc<6;bloc++){
      const rand=rng(g^Math.imul(bloc+1,0x9e3779b1));
      const debut=-2+bloc*.7,fin=Math.min(2,debut+.7),jeu=.007+rand()*.003;
      const s0=debut+(bloc?jeu/2:0),s1=fin-(bloc<5?jeu/2:0);
      const n=loin?3:12;
      const profil=loin?[[-.45,.014],[-.425,.034],[-.05,.062],[.39,.093],[.45,.051]]:
        [[-.45,.014],[-.437,.027],[-.415,.037],[-.31,.044],[-.17,.053],[.01,.066],[.17,.078],[.32,.088],[.418,.093],[.45,.051]];
      const m=profil.length-1,pts=[],faces=[];
      const id=(i,j)=>i*(m+1)+j;
      const face=(a,b,c,k)=>faces.push([a,b,c,k]);
      const phase=rand()*6.28318530718;
      const couleur=bloc%2?'ivoire':'rouge';
      const hauteur=(i,j)=>{
        const h=profil[j][1];
        const bord=i===0||i===n;
        const coin=!loin&&(j===0||j===1||j===m||j===m-1)&&rand()<.28?rand()*.005:0;
        return Math.max(.004,h+(loin?.0007:.0026)*(rand()-.5)-(bord?(loin?.006:.006+rand()*.004):0)-coin+.0015*Math.sin(phase+i*.87+j*.71));
      };
      for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
        let t=i/n;
        if(!loin){if(i===1)t=.035;else if(i===n-1)t=.965;else if(i>1&&i<n-1)t+=(rand()-.5)*.032;}
        let s=s0+(s1-s0)*t,z=profil[j][0];
        if(!loin&&j>1&&j<m-1)z+=(rand()-.5)*.018;
        if(!loin&&i>0&&i<n&&(j===0||j===m))z+=(j===0?1:-1)*rand()*(rand()<.26?.013:.003);
        if(!loin&&(i===0||i===n)&&j!==0&&j!==m)s+=(i===0?1:-1)*rand()*(rand()<.25?.008:.0015);
        pts.push(arc(s,hauteur(i,j),z));
      }
      let ecailles=0;
      function peau(a,b,c,i,j){
        const bord=i===0||i===n-1||j===0||j===m-1;
        const usure=.5+.5*Math.sin(i*.72+j*.43+phase);
        const trace=Math.abs(j-(m*.29+.6*Math.sin(i*.34+phase)))<.7;
        const tirage=rand();
        let k=couleur;
        if(tirage<.07&&trace)k+='Gomme';
        else if(tirage<.09+.07*usure)k+='Use';
        else if(tirage>.97)k+='Poussiere';
        if(loin||ecailles>=26||rand()>(bord?.23:.105)){face(a,b,c,k);return;}
        // Triangle évidé en petite écaille irrégulière, parois de peinture et fond minéral.
        const pa=pts[a],pb=pts[b],pc=pts[c];
        const centre=pa.map((v,l)=>(v+pb[l]+pc[l])/3);
        const p=pts.length;
        const taille=bord?.38+rand()*.44:.14+rand()*.37;
        ecailles++;
        const profondeur=.0008+rand()*.0022;
        const coins=[pa,pb,pc].map(v=>mix(centre,v,taille*(.68+.32*rand())));
        for(let l=0;l<3;l++)for(const d of [2,1]){
          const q=mix(coins[l],coins[(l+d)%3],.12+.20*rand());
          q[1]-=profondeur*(.8+.4*rand());pts.push(q);
        }
        for(let l=0;l<3;l++){
          const u=[a,b,c][l],v=[a,b,c][(l+1)%3],h=p+2*l,w=p+2*((l+1)%3);
          face(u,v,w,k);face(u,w,h+1,k);face(u,h+1,h,k);
        }
        const q=pts.length;
        const fond=pts[p].map((_,l)=>pts.slice(p,p+6).reduce((a,v)=>a+v[l],0)/6);
        fond[1]+=(rand()-.55)*.0015;pts.push(fond);
        for(let l=0;l<6;l++)face(p+l,p+(l+1)%6,q,l===2?'pore':l===4?'granulat':l%2?'beton':'eclat');
      }
      for(let i=0;i<n;i++)for(let j=0;j<m;j++){
        const a=id(i,j),b=id(i+1,j),c=id(i,j+1),d=id(i+1,j+1);
        if((i+j)%2){peau(a,c,d,i,j);peau(a,d,b,i,j);}else{peau(a,c,b,i,j);peau(b,c,d,i,j);}
      }
      const tour=[];
      for(let i=0;i<n;i++)tour.push(id(i,0));
      for(let j=0;j<m;j++)tour.push(id(n,j));
      for(let i=n;i>0;i--)tour.push(id(i,m));
      for(let j=m;j>0;j--)tour.push(id(0,j));
      const bas=pts.length;
      for(const i of tour){const p=pts[i];pts.push([p[0],0,p[2]]);}
      const centre=pts.length;pts.push(arc((s0+s1)/2,0,0));
      for(let i=0;i<tour.length;i++){
        const j=(i+1)%tour.length,a=tour[i],b=tour[j],c=bas+i,d=bas+j;
        const k=loin?'beton':rand()<.07?'eclat':'beton';
        face(a,b,d,k);face(a,d,c,k);face(c,d,centre,'beton');
      }
      // Normales pondérées par angle, lissées entre faces contiguës, mais
      // discontinuité contrôlée au dessous et aux rares plis très aigus.
      const sommes=pts.map(()=>[0,0,0]);
      const directions=faces.map(([a,b,c])=>{
        const ids=[a,b,c],normal=unit(cross(sub(pts[b],pts[a]),sub(pts[c],pts[a])));
        for(let j=0;j<3;j++){
          const i=ids[j],u=sub(pts[ids[(j+1)%3]],pts[i]),v=sub(pts[ids[(j+2)%3]],pts[i]);
          const angle=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v));
          for(let l=0;l<3;l++)sommes[i][l]+=normal[l]*angle;
        }
        return normal;
      });
      const lisses=sommes.map(unit);
      faces.forEach(([a,b,c,k],i)=>{
        const f=directions[i];
        const normale=j=>f[1]<-.99||dot(f,lisses[j])<.08?f:lisses[j];
        piece(k).tri.push([pts[a],pts[b],pts[c],normale(a),normale(b),normale(c)]);
      });
    }
    return pieces;
  }
  B.poste[NOM]={placement:{recul:[0,.02],pas:4,souplesse:0,rayon:2.2,raccord:0},creer};
})(globalThis.BITUME=globalThis.BITUME||{});
