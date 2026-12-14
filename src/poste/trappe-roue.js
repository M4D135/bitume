(function(B){'use strict';B.poste=B.poste||{};
  // Trappe latérale fermée, face extérieure +z, centre à y=.25 m.
  const T=2*Math.PI, NOM='trappe-roue';
  const unit=v=>{const h=Math.hypot(...v);return v.map(x=>x/h);};
  const add=(a,b)=>a.map((x,i)=>x+b[i]);
  const sub=(a,b)=>a.map((x,i)=>x-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function emit(p,a,b,c,na,nb,nc){p.tri.push([a,b,c,na,nb,nc]);}
  function quad(p,a,b,c,d,na,nb,nc,nd){emit(p,a,b,c,na,nb,nc);emit(p,a,c,d,na,nc,nd);}
  const point=(v,z)=>[v[0],v[1]+.25,z];
  const ring=(n,r,phase=0)=>Array.from({length:n},(_,i)=>[r*Math.cos(phase+i*T/n),r*Math.sin(phase+i*T/n)]);
  function gasket(p,n,profile){
    const m=profile.length, xyz=[], ns=[];
    for(let k=0;k<m;k++){
      const a=profile[(k+m-1)%m],b=profile[k],c=profile[(k+1)%m];
      const v=unit(add(unit([b[1]-a[1],a[0]-b[0]]),unit([c[1]-b[1],b[0]-c[0]])));
      xyz.push(ring(n,b[0]).map(q=>point(q,b[1])));
      ns.push(ring(n,1).map(q=>[v[0]*q[0],v[0]*q[1],v[1]]));
    }
    for(let k=0;k<m;k++)for(let i=0;i<n;i++){
      const j=(i+1)%n,l=(k+1)%m;
      quad(p,xyz[k][i],xyz[k][j],xyz[l][j],xyz[l][i],ns[k][i],ns[k][j],ns[l][j],ns[l][i]);
    }
  }
  // Polygone convexe antihoraire. Arêtes droites nettes; arc lissé.
  // Le retrait du dernier anneau réalise un vrai chanfrein, pas une texture.
  function slab(p,poly,levels,smooth){
    const m=poly.length, normals=poly.map((a,i)=>{const b=poly[(i+1)%m];return unit([b[1]-a[1],a[0]-b[0]]);});
    const layers=levels.map(([z,inset])=>poly.map((v,i)=>{
      const a=normals[(i+m-1)%m],b=normals[i],bis=add(a,b),d=inset/(1+dot(a,b));
      return point(sub(v,bis.map(x=>x*d)),z);
    }));
    const bottom=layers[0],top=layers[layers.length-1],down=[0,0,-1],up=[0,0,1];
    for(let i=1;i<m-1;i++){emit(p,bottom[0],bottom[i+1],bottom[i],down,down,down);emit(p,top[0],top[i],top[i+1],up,up,up);}
    for(let k=0;k<layers.length-1;k++)for(let i=0;i<m;i++){
      const j=(i+1)%m,a=layers[k][i],b=layers[k][j],c=layers[k+1][j],d=layers[k+1][i];
      const f=unit(cross(sub(b,a),sub(d,a)));
      const n=v=>{if(!smooth(v))return f;const e=unit(add(normals[(v+m-1)%m],normals[v]));return unit([e[0]*Math.hypot(f[0],f[1]),e[1]*Math.hypot(f[0],f[1]),f[2]]);};
      quad(p,a,b,c,d,n(i),n(j),n(j),n(i));
    }
  }
  function quarter(k,n,gap,r){
    const d=Math.asin(gap/r),a=k*T/4,poly=[[gap,gap]];
    for(let i=0;i<=n;i++){const t=i===0?d:i===n?T/4-d:i*T/(4*n);poly.push([r*Math.cos(t),r*Math.sin(t)]);}
    return poly.map(([x,y])=>[x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a)]);
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:.5,souplesse:0,rayon:.25,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},low=o.niveau===1,pieces=[];
      const make=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
      const joint=make('joint',7.25,[.018,.019,.021]);
      gasket(joint,low?12:64,low?[[.25,.003],[.246,.016],[.238,.003]]:
        [[.248,.002],[.25,.005],[.25,.011],[.247,.016],[.240,.016],[.238,.003]]);
      // Fond noir sous les jeux de fermeture, deux barrettes sans face coplanaire.
      const fond=make('fond-joints',7.25,[.012,.013,.014]);
      const box=(x,y)=>[[-x,-y],[x,-y],[x,y],[-x,y]];
      slab(fond,box(.239,.0038),[[.002,0],[.003,0]],()=>false);
      slab(fond,box(.0038,.239),[[.0032,0],[.0042,0]],()=>false);
      const n=low?3:16;
      for(let k=0;k<4;k++){
        const t=[.35,.344,.348,.356][k];
        slab(make('quartier-'+(k+1),1.125,[t,t*1.025,t*1.045]),quarter(k,n,.0023,low?.2408:.2415),
          low?[[.004,0],[.018,0]]:[[.004,0],[.0145,0],[.018,.002]],i=>i>1&&i<n+1);
      }
      let h=seed(o.graine);h=Math.imul(h^(h>>>16),0x7feb352d);h=Math.imul(h^(h>>>15),0x846ca68b);h=(h^(h>>>16))>>>0;
      const phase=(h/4294967296-.5)*T/6;
      if(!low)slab(make('embase',1.125,[.25,.26,.27]),ring(24,.035),[[.018,0],[.0205,0],[.023,.002]],()=>true);
      slab(make('loquet-hexagonal',1.25,[.63,.65,.68]),ring(6,.024,phase),
        low?[[.018,0],[.034,0]]:[[.023,0],[.030,0],[.034,.002]],()=>false);
      return pieces;
    }};
})(globalThis.BITUME=globalThis.BITUME||{});
