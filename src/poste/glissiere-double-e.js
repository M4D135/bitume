(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='glissiere-double-e';
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>a.map(v=>v/Math.hypot(...a));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 660;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  function face(p,a,b,c,na,nb,nc){const n=unit(cross(sub(b,a),sub(c,a)));p.tri.push([a,b,c,na||n,nb||n,nc||n]);}
  function quad(p,a,b,c,d,na,nb,nc,nd){face(p,a,b,c,na,nb,nc);face(p,a,c,d,na,nc,nd);}
  // Prisme vertical. Contour x,z antihoraire, dessus a normale +y.
  // Les trois rectangles du H sont reunis en un seul contour sans faces internes.
  function prisme(p,contour,y0,y1,triangles){
    const a=contour.map(([x,z])=>[x,y0,z]),b=contour.map(([x,z])=>[x,y1,z]);
    for(let i=0;i<a.length;i++){let j=(i+1)%a.length;quad(p,a[i],b[i],b[j],a[j]);}
    for(const [i,j,k] of triangles){face(p,a[i],a[j],a[k]);face(p,b[k],b[j],b[i]);}
  }
  function boite(p,x0,x1,y0,y1,z0,z1){prisme(p,[[x0,z0],[x1,z0],[x1,z1],[x0,z1]],y0,y1,[[0,1,2],[0,2,3]]);}
  function poteau(p,x,z){
    const c=[[-.064,-.074],[.064,-.074],[.064,-.048],[.014,-.048],[.014,.048],[.064,.048],[.064,.074],[-.064,.074],[-.064,.048],[-.014,.048],[-.014,-.048],[-.064,-.048]].map(([a,b])=>[a+x,b+z]);
    prisme(p,c,0,.910,[[0,1,2],[0,2,3],[0,3,10],[0,10,11],[10,3,4],[10,4,9],[7,8,9],[7,9,4],[7,4,5],[7,5,6]]);
  }
  // Tole continue de 3.2 mm. Les extremites restent strictement invariantes.
  const PROFIL=[[-.151,.003],[-.142,-.013],[-.114,-.049],[-.085,-.073],[-.058,-.068],[-.026,-.024],[0,.001],[.026,-.024],[.058,-.068],[.085,-.073],[.114,-.049],[.142,-.013],[.151,.003]];
  function lisse(p,h,loin,r){
    const profil=loin?[PROFIL[0],PROFIL[3],PROFIL[6],PROFIL[9],PROFIL[12]]:PROFIL;
    const xs=loin?[-2,0,2]:[-2,-1.53,-1,-.30,.42,1,1.54,2];
    const n=profil.length, m=xs.length;
    const avant=xs.map((x,i)=>{
      const fixe=i===0||i===m-1||(!loin&&(i===1||i===m-2));
      const bosse=fixe?0:(r()-.53)*(loin?.012:.040);
      const torsion=fixe?0:(r()-.5)*.012;
      return profil.map(([y,z])=>[x,h+y,z+bosse*(.38+.62*Math.cos(y*10))+torsion*y/.151]);
    });
    const arriere=avant.map(l=>l.map(([x,y,z])=>[x,y,z+.0032]));
    const normales=avant.map((l,i)=>l.map((v,j)=>{
      const dx=(i===0||i===m-1)?[1,0,0]:sub(avant[i+1][j],avant[i-1][j]);
      const dy=sub(l[Math.min(n-1,j+1)],l[Math.max(0,j-1)]);
      return unit(cross(dy,dx));
    }));
    for(let i=0;i<m-1;i++){
      for(let j=0;j<n-1;j++){
        const a=avant[i][j],b=avant[i][j+1],c=avant[i+1][j+1],d=avant[i+1][j];
        const pli=(k,l)=>{
          const v=normales[k][l];if(!loin)return v;
          const dx=k===0||k===m-1?[1,0,0]:sub(avant[k+1][l],avant[k-1][l]);
          const nface=unit(cross(sub(avant[k][j+1],avant[k][j]),dx));
          return unit(v.map((q,axe)=>.43*q+.57*nface[axe]));
        };
        const na=pli(i,j),nb=pli(i,j+1),nc=pli(i+1,j+1),nd=pli(i+1,j);
        const inv=v=>v.map(k=>-k);
        quad(p,a,b,c,d,na,nb,nc,nd);
        quad(p,arriere[i][j],arriere[i+1][j],arriere[i+1][j+1],arriere[i][j+1],inv(na),inv(nd),inv(nc),inv(nb));
      }
      quad(p,avant[i][0],avant[i+1][0],arriere[i+1][0],arriere[i][0]);
      quad(p,avant[i][n-1],arriere[i][n-1],arriere[i+1][n-1],avant[i+1][n-1]);
    }
    for(let j=0;j<n-1;j++){
      quad(p,avant[0][j],arriere[0][j],arriere[0][j+1],avant[0][j+1]);
      quad(p,avant[m-1][j],avant[m-1][j+1],arriere[m-1][j+1],arriere[m-1][j]);
    }
    // Interpolation du profil reel pour assoir les boulons sans flottement.
    return (x,y)=>{
      let i=0,j=0;while(i<m-2&&x>xs[i+1])i++;while(j<n-2&&y>profil[j+1][0])j++;
      const t=(x-xs[i])/(xs[i+1]-xs[i]),u=(y-profil[j][0])/(profil[j+1][0]-profil[j][0]);
      const a=avant[i][j][2],b=avant[i+1][j][2],c=avant[i+1][j+1][2],d=avant[i][j+1][2];
      return u>=t?a+(d-a)*u+(c-d)*t:a+(b-a)*t+(c-b)*u;
    };
  }
  // Tete bombee avec six pans et chanfrein, axe z, arriere noye dans la tole.
  function boulon(p,x,y,z,r,angle){
    const ring=(rayon,zz)=>Array.from({length:6},(_,i)=>{const a=angle+i*Math.PI/3;return [x+rayon*Math.cos(a),y+rayon*Math.sin(a),zz];});
    const a=ring(r,z+.003),b=ring(r,z-.013),c=ring(r*.69,z-.019);
    for(let i=0;i<6;i++){const j=(i+1)%6;quad(p,a[i],b[i],b[j],a[j]);quad(p,b[i],c[i],c[j],b[j]);}
    for(let i=1;i<5;i++){face(p,a[0],a[i],a[i+1]);face(p,c[0],c[i+1],c[i]);}
  }
  B.poste[NOM]={placement:{recul:[.55,1.2],pas:4,souplesse:0,rayon:2.08,raccord:4},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(seed(o.graine)),pieces=[];
      const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
      const bas=piece('lisse-basse',1.125,[.312,.267,.229]),haut=piece('lisse-haute',1.125,[.34,.29,.25]);
      const supports=piece('poteaux-h',1.125,[.178,.157,.137]),entre=piece('entretoises',1.125,[.205,.178,.153]);
      const attaches=loin?null:piece('boulons',1.125,[.40,.35,.30]);
      for(const [p,h] of [[bas,.45],[haut,.80]]){
        const surface=lisse(p,h,loin,r);
        for(const x of [-1,1]){
          boite(entre,x-.063,x+.063,h-.055,h+.055,surface(x,0)+.002,.154);
          if(attaches)boulon(attaches,x,h,surface(x,0)-.001,.0155,r()*Math.PI);
        }
        if(attaches)for(const x of [-1.91,1.91])for(const y of [-.085,.085])boulon(attaches,x,h+y,surface(x,y)-.001,.0125,r()*Math.PI);
      }
      for(const x of [-1,1])poteau(supports,x,.221+(r()-.5)*.004);
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
