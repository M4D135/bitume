// Adaptation des objets existants aux tranches de doubles du module Rust.
// Le calcul est synchrone. Ne conserver aucune vue après un appel Wasm.
function installerGeometrie(B,rust,actualiser){
  const tampon=n=>{
    const ptr=rust.p65_geometrie_tampon(n);
    return new Float64Array(rust.memory.buffer,ptr,n);
  };
  function calcul(op,entree) {
    const n=entree.length;
    if(!n)throw Error('Table de géométrie vide');
    tampon(n).set(entree);
    const taille=rust.p65_geometrie(op);
    actualiser();
    if(taille<0)throw Error('Géométrie FERRO invalide, opération '+op);
    const ptr=rust.p65_geometrie_tampon(0);
    return new Float64Array(rust.memory.buffer,ptr,taille);
  }
  const point=(v,k)=>[v[k],v[k+1],v[k+2]];
  function triangles(v,i=0){
    const t=[];
    for(;i<v.length;i+=18)t.push([point(v,i),point(v,i+3),point(v,i+6),point(v,i+9),point(v,i+12),point(v,i+15)]);
    return t;
  }
  function ajouter(a,formes,n){
    for(const f of formes)for(let i=0;i<n;i++)a.push(f[i][0],f[i][1],f[i][2]);
    return a;
  }
  const section=s=>[s.x,s.y0,s.y1,s.l,s.n,s.z||0];
  const options=(o,n)=>[o.cotes||0,o.pas||0,+(o.bouts!==false),+!!o.ferme,o.vif??NaN,
    o.interieur==='tout'?2:+!!o.interieur,o.ouverture?.de??NaN,o.ouverture?.a??NaN,o.ouverture?.angle??NaN,n];
  B.carene={
    carene(sections,o={}){
      if(!Array.isArray(sections)||sections.length<2)throw Error('carene : deux sections au moins');
      const v=options(o,sections.length);
      for(const s of sections)v.push(...section(s));
      return triangles(calcul(0,v));
    },
    tube(points,rayons,o={}){
      const v=options(o,points.length);
      for(const p of points)v.push(p[0],p[1],p[2]);
      if(typeof rayons==='number')v.push(rayons);else for(const r of rayons)v.push(r);
      return triangles(calcul(1,v));
    },
    lisser(faces,vif=50){return triangles(calcul(2,ajouter([vif],faces,3)))},
    boite(t){
      if(!t.length)return {lo:[Infinity,Infinity,Infinity],hi:[-Infinity,-Infinity,-Infinity]};
      const b=calcul(3,ajouter([],t,6));
      return {lo:point(b,0),hi:point(b,3)};
    },
    normaliser(t,b){
      const v=calcul(4,ajouter(b?[...b.lo,...b.hi]:Array(6).fill(NaN),t,6));
      return {triangles:triangles(v,6),centre:point(v,0),taille:point(v,3)};
    },
    transformer(t,m,o=[0,0,0]){return triangles(calcul(5,ajouter([...m[0],...m[1],...m[2],...o],t,6)))},
    miroir(t){return t.length?triangles(calcul(6,ajouter([],t,6))):[]},
    monotone(v){return x=>calcul(7,[x,...v])[0]},
    profil(sections){
      const v=sections.flatMap(section);
      return t=>{const [x,y0,y1,l,n,z]=calcul(8,[t,...v]);return {x,y0,y1,l,n,z}};
    },
    pointSection(s,a){return point(calcul(9,[a,...section(s)]),0)}
  };
  globalThis.FGeometry=B.carene;
}
