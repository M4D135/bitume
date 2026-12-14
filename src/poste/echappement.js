(function(B){'use strict';
  B.poste=B.poste||{};
  // Collecteur 6-en-1 soudé, montage transversal. Métres et RGB linéaire.
  const TAU=2*Math.PI, P={
    inox:[1.125,[.45,.46,.47]], or:[1.25,[.42,.285,.145]],
    bleu:[1.25,[.13,.185,.29]], violet:[1.25,[.25,.185,.23]],
    soudure:[1.125,[.32,.27,.22]], bride:[1.125,[.26,.28,.29]],
    turbine:[7,[.125,.102,.083]], compresseur:[1.125,[.46,.49,.51]],
    noir:[7,[.025,.028,.03]], support:[7,[.15,.16,.17]],
    vis:[1.25,[.37,.37,.35]]
  };
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const mix=(a,b,t)=>add(mul(a,1-t),mul(b,t));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 156;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  function cadre(w,u){
    const a=u?sub(u,mul(w,dot(w,u))):cross(Math.abs(w[1])<.9?[0,1,0]:[1,0,0],w);
    const v=unit(a);return [v,cross(w,v)];
  }
  function triangle(p,a,b,c,na,nb,nc){
    if(dot(cross(sub(b,a),sub(c,a)),add(add(na,nb),nc))<0)p.tri.push([a,c,b,na,nc,nb]);
    else p.tri.push([a,b,c,na,nb,nc]);
  }
  function quad(p,a,b,c,d,na,nb,nc,nd){triangle(p,a,b,c,na,nb,nc);triangle(p,a,c,d,na,nc,nd);}
  // Anneaux partageant exactement les sommets : aucune fissure aux changements de teinte.
  function surface(choix,rs,inv=false,ferme=false){
    const m=rs.length,n=rs[0].length;
    const ns=rs.map((r,k)=>r.map((v,j)=>{
      const a=rs[ferme?(k+m-1)%m:Math.max(0,k-1)][j],b=rs[ferme?(k+1)%m:Math.min(m-1,k+1)][j];
      const s=sub(r[(j+1)%n],r[(j+n-1)%n]);
      return mul(unit(cross(s,sub(b,a))),inv?-1:1);
    }));
    for(let k=0;k<(ferme?m:m-1);k++){
      const l=(k+1)%m,p=typeof choix==='function'?choix(k):choix;
      for(let j=0;j<n;j++){const h=(j+1)%n;quad(p,rs[k][j],rs[k][h],rs[l][h],rs[l][j],ns[k][j],ns[k][h],ns[l][h],ns[l][j]);}
    }
  }
  function disque(p,r,c,w){for(let j=0;j<r.length;j++)triangle(p,c,r[j],r[(j+1)%r.length],w,w,w);}
  function couronne(p,a,b,w){for(let j=0;j<a.length;j++){let h=(j+1)%a.length;quad(p,a[j],a[h],b[h],b[j],w,w,w,w);}}
  function anneau(c,u,v,n,rx,ry,phase=0,relief=0){
    return Array.from({length:n},(_,j)=>{let a=j*TAU/n+phase,k=1+relief*(.65*Math.sin(7*a+.4)+.35*Math.cos(11*a));return add(c,add(mul(u,rx*k*Math.cos(a)),mul(v,ry*k*Math.sin(a))));});
  }
  // Profil axial extérieur; alésage débouchant facultatif, faces planes aux brides.
  function profil(p,c,w,sections,n,interieur=0,pm=p){
    const [u,v]=cadre(w),cs=sections.map(s=>add(c,mul(w,s[0]))),rs=sections.map((s,i)=>anneau(cs[i],u,v,n,s[1],s[2]||s[1]));
    surface(p,rs);
    const k=rs.length-1;
    if(interieur){let a=anneau(cs[0],u,v,n,interieur,interieur),b=anneau(cs[k],u,v,n,interieur,interieur);surface(pm,[a,b],true);couronne(p,rs[0],a,mul(w,-1));couronne(p,rs[k],b,w);}
    else{disque(p,rs[0],cs[0],mul(w,-1));disque(p,rs[k],cs[k],w);}
  }
  function box(p,c,x,y,z){
    for(const [a,b,d] of [[x,y,z],[y,z,x],[z,x,y]])for(const s of [-1,1]){
      const k=add(c,mul(d,s)),v=mul(unit(d),s);
      const r=[add(k,add(mul(a,-1),mul(b,-1))),add(k,sub(a,b)),add(k,add(a,b)),add(k,sub(b,a))];
      quad(p,...r,v,v,v,v);
    }
  }
  function poutre(p,a,b,l,e){const w=unit(sub(b,a)),[u,v]=cadre(w);box(p,mix(a,b,.5),mul(u,l/2),mul(v,e/2),mul(sub(b,a),.5));}
  function bez(a,b,c,d,t){const s=1-t;return add(add(mul(a,s*s*s),mul(b,3*s*s*t)),add(mul(c,3*s*t*t),mul(d,t*t*t)));}
  function volute(p,c,R,rad,ax,n,m,phase){
    // Volute fermée asymétrique, section croissante vers le bec.
    const rs=[],ns=[];
    for(let i=0;i<n;i++){
      const a=TAU*i/n,aa=a+phase,rr=R*(1+.11*Math.cos(a-.6)),r=rad*(1+.22*Math.sin(a-.7));
      const radial=[0,Math.cos(aa),Math.sin(aa)],centre=add(c,mul(radial,rr)),row=[],norm=[];
      for(let j=0;j<m;j++){const b=j*TAU/m;row.push(add(centre,add(mul(radial,r*Math.cos(b)),[ax*(1+.12*Math.sin(a))*Math.sin(b),0,0])));norm.push(unit(add(mul(radial,Math.cos(b)/r),[Math.sin(b)/ax,0,0])));}
      rs.push(row);ns.push(norm);
    }
    for(let i=0;i<n;i++)for(let j=0;j<m;j++){const k=(i+1)%n,h=(j+1)%m;quad(p,rs[i][j],rs[i][h],rs[k][h],rs[k][j],ns[i][j],ns[i][h],ns[k][h],ns[k][j]);}
  }
  B.poste['echappement']={
    placement:{recul:[1.1,2.4],pas:2.4,souplesse:0,rayon:.58,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(seed(o.graine));
      const pieces=[],mats=Object.create(null),piece=k=>{
        if(!mats[k]){const [mat,couleur]=P[k];mats[k]={nom:'poste-echappement-'+k,tri:[],mat,couleur:couleur.slice(),groupe:'echappement'};pieces.push(mats[k]);}return mats[k];
      };
      const n=loin?6:16,Z=[0,0,1],X=[1,0,0],Y=[0,1,0];
      const ts=loin?[0,.055,.18,.42,.65,.84,.94,1]:[0,.025,.048,.067,.095,.133,.18,.25,.29,.33,.42,.46,.5,.54,.58,.62,.66,.74,.80,.85,.89,.92,.952,.975,1];
      const tons=loin?['bride','or','inox','inox','or','bleu','soudure']:['inox','soudure','or','bleu','violet','or','inox','inox','inox','inox','inox','inox','inox','inox','inox','inox','inox','or','or','violet','bleu','bleu','soudure','inox'];
      for(let i=0;i<6;i++){
        const x=(i-2.5)*.136,ex=(Math.floor(i/2)-1)*.070,ey=i%2?.267:.197;
        const mid=[x*.91+(r()-.5)*.007,(i%2?.232:.122)+(r()-.5)*.012,.025];
        const a=[x,.397,-.219],b=[x,.397,-.111],c=[mid[0]+(x-ex)*.10,mid[1],-.055],d=mid;
        const e=add(d,sub(d,c)),f=[ex,ey,.193],g=[ex,ey,.277];
        const path=t=>t<=.5?bez(a,b,c,d,t*2):bez(d,e,f,g,t*2-1);
        const phase=r()*TAU,decalage=(r()-.5)*.019,rs=[],cs=[],ws=[],us=[],vs=[];
        let u;
        for(let k=0;k<ts.length;k++){
          const t0=ts[k],t=t0+decalage*(t0<.18?Math.sin(Math.PI*t0/.18):t0>.74?Math.sin(Math.PI*(t0-.74)/.26):0),p=path(t),w=unit(sub(path(Math.min(1,t+.0001)),path(Math.max(0,t-.0001))));
          const fr=cadre(w,u);u=fr[0];const v=fr[1];
          let rad=.024;
          if(loin&&k===0)rad=.037;
          if(!loin&&(k===2||k===22))rad+=.0030;
          const relief=!loin&&(k===2||k===22)?.065:0;
          cs.push(p);ws.push(w);us.push(u);vs.push(v);rs.push(anneau(p,u,v,n,rad,rad,phase,relief));
        }
        surface(k=>piece(tons[k]),rs);
        if(loin)disque(piece('bride'),rs[0],cs[0],mul(ws[0],-1));
        else{
          const inn=[0,1,2].map(k=>anneau(cs[k],us[k],vs[k],n,.0206,.0206,phase));
          surface(piece('noir'),inn,true);couronne(piece('inox'),rs[0],inn[0],mul(ws[0],-1));disque(piece('noir'),inn[2],cs[2],mul(ws[2],-1));
          // Brides individuelles à alésage réel et paire de vis six pans.
          profil(piece('bride'),[x,.397,-.239],Z,[[0,.040,.034],[.004,.044,.036],[.022,.044,.036]],12,.0235,piece('noir'));
          for(const s of [-1,1])profil(piece('vis'),[x+s*.037,.397,-.247],Z,[[0,.008],[.009,.008]],6);
        }
        disque(piece('inox'),rs[rs.length-1],g,ws[ws.length-1]);
      }
      // Chambre commune ovale : les six sorties s'enfoncent dans sa face d'entrée.
      const cn=[0,.232,.267],nc=loin?8:24;
      profil(piece('soudure'),cn,Z,loin?[[0,.126,.086],[.105,.050,.044]]:[[0,.126,.086],[.014,.129,.088],[.042,.109,.075],[.081,.063,.050],[.105,.050,.044]],nc);
      const ct=[-.018,.232,.448],cc=[.111,.232,.448];
      volute(piece('turbine'),ct,.064,.043,.039,loin?8:22,loin?6:12,.8);
      volute(piece('compresseur'),cc,.062,.040,.037,loin?8:22,loin?6:12,-.8);
      profil(piece('bride'),[-.005,.232,.448],X,[[0,.048],[.100,.048]],loin?6:16);
      profil(piece('turbine'),[-.125,.232,.448],X,loin?[[0,.056],[.075,.061]]:[[0,.061],[.007,.064],[.016,.056],[.075,.061]],loin?6:20,.034,piece('noir'));
      profil(piece('compresseur'),[.137,.232,.448],X,loin?[[0,.055],[.080,.060]]:[[0,.059],[.038,.052],[.066,.054],[.070,.061],[.080,.061]],loin?6:20,.039,piece('noir'));
      // Bec d'entrée turbine, sortie tangentielle du compresseur.
      if(!loin){
        profil(piece('turbine'),[0,.232,.357],Z,[[0,.049],[.022,.052],[.057,.043]],16);
        profil(piece('compresseur'),[.111,.268,.517],Y,[[0,.035],[.081,.032],[.097,.039],[.104,.039]],16,.025,piece('noir'));
        profil(piece('vis'),[.192,.232,.448],X,[[0,.008],[.015,.008]],10);
        // Ailettes inclinées en retrait de la lèvre, sur le moyeu.
        for(let j=0;j<9;j++){
          const a=j*TAU/9,rad=[0,Math.cos(a),Math.sin(a)],tan=[0,-Math.sin(a),Math.cos(a)],h=[.193,.232,.448];
          const p=add(h,mul(rad,.022)),q=add(h,add(mul(rad,.036),mul(tan,.006)));
          poutre(piece('compresseur'),p,q,.010,.003);
        }
      }
      // Deux pieds en acier, un berceau et ses raidisseurs; appui exactement y=0.
      for(const s of [-1,1]){
        box(piece('support'),[s*.082,.006,.326],[.043,0,0],[0,.006,0],[0,0,.069]);
        poutre(piece('support'),[s*.082,.012,.326],[s*.066,.159,.315],.027,.016);
        if(!loin){poutre(piece('support'),[s*.116,.012,.366],[s*.072,.128,.321],.021,.010);for(const z of [.282,.370])profil(piece('vis'),[s*.082,.012,z],Y,[[0,.009],[.008,.009]],6);}
      }
      if(!loin)box(piece('support'),[0,.147,.319],[.090,0,0],[0,.009,0],[0,0,.026]);
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
