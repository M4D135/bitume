(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='echappement-chrome-e', TAU=2*Math.PI;
  const palette={
    chrome:[1.25,[.53,.55,.57]], levre:[1.25,[.68,.67,.64]],
    bleu:[1.25,[.22,.31,.43]], violet:[1.25,[.34,.29,.35]],
    paille:[1.25,[.46,.39,.29]], transition:[1.25,[.49,.46,.41]], soudure:[1.125,[.37,.32,.28]],
    collier:[1.125,[.34,.35,.36]], vis:[1.125,[.48,.49,.50]],
    suie:[7,[.012,.013,.015]]
  };
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const l=Math.hypot(...a);return a.map(v=>v/l);};
  const centre=(x,s)=>{
    const t=x<=-.08?(x+.30)/.22:(x+.08)/.38;
    return x<=-.08?[.073+.002*t,s*(.099-.005*t)]:[.075-.039*t,s*(.094-.041*t)];
  };
  function hash(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g!=='string')return 46;
    let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);
    return h>>>0;
  }
  // Deux sorties vers -x, longueur 600 mm, ancrage y=0. LOD fixe : 2176/344.
  B.poste[NOM]={placement:{recul:[0,0],pas:.65,souplesse:0,rayon:.33,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1;
      const pieces=[], index=Object.create(null), n=loin?8:24, seed=hash(o.graine);
      function piece(k){
        if(!index[k]){const [mat,couleur]=palette[k];index[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(index[k]);}
        return index[k];
      }
      function tri(k,a,b,c,na,nb,nc){piece(k).tri.push([a,b,c,na,nb,nc]);}
      // Anneaux en x croissant. Chaque ligne décrit la couleur du segment suivant.
      // Les anneaux partagés entre couleurs restent jointifs (aucun capuchon interne).
      const profil=loin?[
        [-.30,.038,'bleu'],[-.245,.037,'transition',3],[-.08,.036,'chrome'],
        [.031,.036,'collier'],[.047,.0415,'collier'],[.063,.036,'chrome'],[.30,.036]
      ]:[
        [-.30,.037,'levre'],[-.296,.039,'bleu'],[-.278,.039,'bleu'],
        [-.254,.038,'violet',3],[-.231,.037,'paille',3],[-.209,.036,'chrome',3],
        [-.150,.036,'soudure',1],[-.146,.0378,'soudure',2],[-.142,.0385,'soudure',2],[-.138,.0378,'soudure',2],[-.134,.036,'chrome',1],
        [-.08,.036,'chrome'],[.031,.036,'collier'],[.034,.041,'collier'],
        [.038,.0415,'collier'],[.056,.0415,'collier'],[.060,.041,'collier'],
        [.063,.036,'chrome'],[.30,.036]
      ];
      function anneaux(p,s,phase){return p.map(([x,r,k,onde])=>Array.from({length:n},(_,j)=>{
        const a=j*TAU/n, vague=onde?Math.sin(9*a+phase):0;
        const xx=x+(onde===3?.0028*Math.sin(2*a+phase)+.0014*Math.cos(5*a-phase):onde?.0019*vague:0), rr=r+(onde===2?.00085*Math.cos(9*a+phase+(x+.142)*180):0);
        const [y,z]=centre(xx,s);
        return [xx,y+rr*Math.cos(a),z+rr*Math.sin(a)];
      }));}
      function normales(p,inverse){return p.map((ring,i)=>ring.map((v,j)=>{
        const tangent=sub(ring[(j+1)%n],ring[(j+n-1)%n]);
        const axe=sub(p[Math.min(i+1,p.length-1)][j],p[Math.max(i-1,0)][j]);
        const u=unit(cross(tangent,axe));return inverse?u.map(v=>-v):u;
      }));}
      function peau(p,norm,k,inverse){
        for(let i=0;i<p.length-1;i++)for(let j=0;j<n;j++){
          const l=(j+1)%n,a=p[i][j],b=p[i][l],c=p[i+1][l],d=p[i+1][j];
          const A=norm[i][j],B=norm[i][l],C=norm[i+1][l],D=norm[i+1][j];
          if(inverse){tri(k(i),a,c,b,A,C,B);tri(k(i),a,d,c,A,D,C);}
          else{tri(k(i),a,b,c,A,B,C);tri(k(i),a,c,d,A,C,D);}
        }
      }
      function bord(ext,int,avant){
        const normal=[avant?1:-1,0,0];
        for(let j=0;j<n;j++){
          const l=(j+1)%n,a=ext[j],b=ext[l],c=int[l],d=int[j];
          if(avant){tri('levre',a,b,c,normal,normal,normal);tri('levre',a,c,d,normal,normal,normal);}
          else{tri('levre',a,c,b,normal,normal,normal);tri('levre',a,d,c,normal,normal,normal);}
        }
      }
      // Petits prismes de fixation fermés, avec des arêtes nettes aux faces planes.
      function prisme(k,x,y,z,rx,rz,h,m,phase){
        const p=Array.from({length:m},(_,j)=>{const a=phase+j*TAU/m;return [x+rx*Math.cos(a),y,z+rz*Math.sin(a)];});
        const q=p.map(v=>[v[0],v[1]+h,v[2]]);
        function face(a,b,c){const N=unit(cross(sub(b,a),sub(c,a)));tri(k,a,b,c,N,N,N);}
        for(let j=0;j<m;j++){const l=(j+1)%m;face(p[j],q[j],q[l]);face(p[j],q[l],p[l]);}
        for(let j=1;j<m-1;j++){face(p[0],p[j],p[j+1]);face(q[0],q[j+1],q[j]);}
      }
      for(const s of [-1,1]){
        const phase=((seed^Math.imul(s,0x9e3779b1))>>>0)/4294967296*TAU;
        const ext=anneaux(profil,s,phase);
        const int=anneaux([[-.30,.032],[-.08,.031],[.30,.031]],s,0);
        peau(ext,normales(ext,false),i=>profil[i][2],false);
        peau(int,normales(int,true),()=> 'suie',true);
        bord(ext[0],int[0],false);bord(ext[ext.length-1],int[int.length-1],true);
        const [y,z]=centre(.047,s);
        prisme('collier',.047,y+.0375,z,.014,.011,.010,4,Math.PI/4);
        if(!loin)prisme('vis',.047,y+.047,z,.0055,.0055,.004,6,phase);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
