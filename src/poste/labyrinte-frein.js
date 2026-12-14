(function(B){'use strict';B.poste=B.poste||{};
  const NOM='labyrinte-frein', TAU=2*Math.PI;
  const add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]);
  const mul=(a,s)=>a.map(x=>x*s), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const tri=(p,a,b,c,na,nb,nc)=>p.tri.push([a,b,c,na,nb,nc]);
  function quad(p,a,b,c,d,na,nb,nc,nd){tri(p,a,b,c,na,nb,nc);tri(p,a,c,d,na,nc,nd);}
  function repere(w){const u=unit(cross([0,1,0],w)),v=cross(w,u);return [u,v];}
  function anneau(c,u,v,r,n){return Array.from({length:n},(_,i)=>{
    const a=TAU*i/n+Math.PI/2, d=add(mul(u,Math.cos(a)),mul(v,Math.sin(a)));
    return {p:add(c,mul(d,r)),d};
  });}
  // Coque creuse : normales inversées côté air, deux lèvres annulaires fermées.
  function conduit(p,sections,n){
    const rings=sections.map(({c,w,ext,int})=>{const [u,v]=repere(w);return {w,a:anneau(c,u,v,ext,n),b:anneau(c,u,v,int,n)};});
    for(let k=0;k<rings.length;k++)for(const face of ['a','b'])for(let i=0;i<n;i++){
      const q=rings[k][face][i], avant=rings[Math.max(0,k-1)][face][i], apres=rings[Math.min(rings.length-1,k+1)][face][i];
      q.d=unit(cross(cross(rings[k].w,q.d),sub(apres.p,avant.p)));
    }
    for(let k=0;k<rings.length-1;k++)for(let i=0;i<n;i++){
      const j=(i+1)%n, A=rings[k], C=rings[k+1];
      const a=A.a[i],b=A.a[j],c=C.a[j],d=C.a[i];
      quad(p,a.p,b.p,c.p,d.p,a.d,b.d,c.d,d.d);
      const e=A.b[i],f=C.b[i],g=C.b[j],h=A.b[j];
      quad(p,e.p,f.p,g.p,h.p,...[e,f,g,h].map(q=>mul(q.d,-1)));
    }
    for(const k of [0,rings.length-1]){
      const R=rings[k], premier=k===0, m=mul(R.w,premier?-1:1);
      for(let i=0;i<n;i++){
        const j=(i+1)%n, a=R.a[i].p,b=R.a[j].p,c=R.b[j].p,d=R.b[i].p;
        if(premier)quad(p,a,d,c,b,m,m,m,m);else quad(p,a,b,c,d,m,m,m,m);
      }
    }
  }
  // Cylindre plein avec chant lissé et deux faces d'extrémité planes.
  function cyl(p,a,b,r,n,u){
    const w=unit(sub(b,a)), v=cross(w,u), A=anneau(a,u,v,r,n),B=anneau(b,u,v,r,n),m=mul(w,-1);
    for(let i=0;i<n;i++){
      const j=(i+1)%n;quad(p,A[i].p,A[j].p,B[j].p,B[i].p,A[i].d,A[j].d,B[j].d,B[i].d);
    }
    for(let i=1;i<n-1;i++){tri(p,A[0].p,A[i+1].p,A[i].p,m,m,m);tri(p,B[0].p,B[i].p,B[i+1].p,w,w,w);}
  }
  function boite(p,c,s,angle=0){
    const cos=Math.cos(angle),sin=Math.sin(angle);
    const v=Array.from({length:8},(_,i)=>{const [x,y,z]=s.map((d,k)=>d*(i&(1<<k)?1:-1)/2);return add(c,[x*cos-z*sin,y,x*sin+z*cos]);});
    for(const f of [[0,4,6,2],[1,3,7,5],[0,1,5,4],[2,6,7,3],[0,2,3,1],[4,5,7,6]]){
      const [a,b,c,d]=f.map(i=>v[i]), n=unit(cross(sub(b,a),sub(c,a)));quad(p,a,b,c,d,n,n,n,n);
    }
  }
  function hash(x){if(typeof x==='number'&&Number.isFinite(x))return x>>>0;if(typeof x!=='string')return 46;let h=2166136261;for(let i=0;i<x.length;i++)h=Math.imul(h^x.charCodeAt(i),16777619);return h>>>0;}
  // Cubiques d'Hermite : raccords C1, entrée/sortie dans l'axe longitudinal.
  const Y=[.085,.085,.101,.105,.067,.042],Z=[-.075,-.075,.005,.075,.035,.065];
  function courbe(t){
    const k=Math.min(4,Math.floor(t)),s=t-k,s2=s*s,s3=s2*s;
    function h(a){const p=a[k],q=a[k+1],m=k?(a[k+1]-a[k-1])/2:0,n=k<4?(a[k+2]-a[k])/2:0;
      return [(2*s3-3*s2+1)*p+(s3-2*s2+s)*m+(-2*s3+3*s2)*q+(s3-s2)*n,
        (6*s2-6*s)*p+(3*s2-4*s+1)*m+(-6*s2+6*s)*q+(3*s2-2*s)*n];}
    const [y,dy]=h(Y),[z,dz]=h(Z);return {c:[.34-.132*t,y,z],w:unit([-.132,dy,dz])};
  }
  function section(t){const u=Math.min(1,t/.48),f=1-u*u*(3-2*u);return {...courbe(t),ext:.042+.008*f,int:.04+.007*f};}
  B.poste[NOM]={placement:{recul:[0,0],pas:.72,souplesse:0,rayon:.38,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,pieces=[];
      const graine=hash(o.graine), patine=((graine^graine>>>16)>>>0)%97/96;
      const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
      const tube=piece('conduit',7.125,[.035+.008*patine,.039+.007*patine,.043+.006*patine]);
      const ts=loin?[0,1,2,3,4,5]:[0,.10,.26,.48,.75,1,1.33,1.67,2,2.5,3,3.5,4,4.25,4.5,5];
      conduit(tube,ts.map(section),loin?6:16);
      const f=typeof o.deflecteur==='number'&&Number.isFinite(o.deflecteur)?Math.max(0,Math.min(1,o.deflecteur)):.68;
      const angle=(18+57*f)*Math.PI/180, w=[Math.cos(angle),0,Math.sin(angle)],c=[.302,.085,-.075];
      const papillon=piece('deflecteur-mobile',1.125,[.27,.29,.31]);
      cyl(papillon,add(c,mul(w,-.0015)),add(c,mul(w,.0015)),.038,loin?4:12,[0,1,0]);
      const axe=piece('axe',1.25,[.49,.51,.53]);
      cyl(axe,[c[0],.035,c[2]],[c[0],.137,c[2]],.0035,loin?6:8,[1,0,0]);
      if(!loin){
        const col=piece('colliers',1.125,[.34,.36,.38]);
        for(const t of [.75,4.5])conduit(col,[t-.035,t+.035].map(k=>({...courbe(k),ext:.046,int:.0415})),16);
        const p=piece('pattes',17,[.10,.105,.11]);
        for(const t of [.75,4.5]){const {c}=courbe(t);boite(p,add(c,[0,0,.048]),[.018,.012,.020]);}
        const levier=piece('commande',17,[.16,.125,.075]);
        boite(levier,add([c[0],.139,c[2]],mul(w,-.012)),[.032,.004,.011],angle);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
