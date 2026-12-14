(function(B){'use strict';
  B.poste=B.poste||{};
  // Décalque de gomme, en mètres. x suit le déplacement, z traverse le pneu.
  // RGB linéaire et alpha non prémultiplié ; le bitume reste visible dessous.
  const LARGEUR=.2, HAUTEUR=.002;
  const borner=(x,a,b)=>Math.max(a,Math.min(b,x));
  const fini=(x,d)=>Number.isFinite(x)?x:d;
  const doux=x=>{x=borner(x,0,1);return x*x*(3-2*x);};
  function graineEntiere(g){
    if(Number.isFinite(g))return g>>>0;
    if(typeof g!=='string')return 46;
    let h=2166136261;
    for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);
    return h>>>0;
  }
  function hachage(x,z,g){
    let h=Math.imul(x,0x9e3779b1)^Math.imul(z,0x85ebca77)^g;
    h=Math.imul(h^(h>>>16),0x7feb352d);
    h=Math.imul(h^(h>>>15),0x846ca68b);
    return ((h^(h>>>16))>>>0)/4294967295;
  }
  function bruit(x,z,g){
    const i=Math.floor(x),j=Math.floor(z),u=doux(x-i),v=doux(z-j);
    const a=hachage(i,j,g),b=hachage(i+1,j,g),c=hachage(i,j+1,g),d=hachage(i+1,j+1,g);
    return (a+(b-a)*u)*(1-v)+(c+(d-c)*u)*v;
  }
  // Fonction pure, également utilisable pour échantillonner le décalque en UV.
  function opacite(x,z,longueur,freinage,graine){
    longueur=borner(fini(longueur,0),0,64);
    if(!Number.isFinite(x)||!Number.isFinite(z)||
       longueur<.001||x<=0||x>=longueur||Math.abs(z)>=LARGEUR/2)return 0;
    const f=borner(fini(freinage,0),0,1);
    if(f===0)return 0;
    const g=graineEntiere(graine), u=z/.1;
    const rive=bruit(x*6,z*30,g^0x2d7a);
    const bord=doux((1-Math.abs(u))/(.14+.26*rive));
    const amorce=bruit(0,z*48,g^0x9ca), sortie=bruit(1,z*48,g^0x9ca);
    const bout=doux(x/Math.min(.22+.24*amorce,longueur*.42))*
      doux((longueur-x)/Math.min(.30+.34*sortie,longueur*.42));
    const strie=bruit(x*.42,z*125+.38*bruit(x*1.8,0,g^0x1af),g^0x3461);
    const grain=bruit(x*12,z*70,g^0x77bb);
    const charge=bruit(x*1.7,0,g^0xa129);
    const depot=(.36+.44*strie+.20*grain)*(.80+.20*charge);
    return .94*f*bout*bord*depot;
  }
  // Grille indexée à capacité fixe. Le premier nbIndices indices seuls sont actifs.
  // Une instance par trace ; l'appelant conserve les anciennes traces s'il le souhaite.
  function creer(options){
    const o=options&&typeof options==='object'?options:{};
    const niveau=o.niveau===1?1:0, longueurMax=borner(fini(o.longueurMax,24),.2,64);
    const bandes=niveau?4:16, pas=niveau?.4:.08;
    const segmentsMax=Math.min(niveau?64:256,Math.max(2,Math.ceil(longueurMax/pas)));
    const ligne=bandes+1, sommets=(segmentsMax+1)*ligne;
    const indices=new Uint16Array(segmentsMax*bandes*6);
    let k=0;
    for(let i=0;i<segmentsMax;i++)for(let j=0;j<bandes;j++){
      const a=i*ligne+j,b=a+1,c=a+ligne,d=c+1;
      indices[k++]=a;indices[k++]=b;indices[k++]=c;
      indices[k++]=b;indices[k++]=d;indices[k++]=c;
    }
    return {graine:graineEntiere(o.graine),niveau,longueurMax,bandes,pas,segmentsMax,
      largeur:LARGEUR,mat:7.25,couleur:new Float32Array([.006,.0055,.005]),
      positions:new Float32Array(sommets*3),opacites:new Float32Array(sommets),indices,
      normale:new Float32Array([0,1,0]),nbSommets:0,nbIndices:0,triangles:0,longueur:0};
  }
  // Écriture dans les seuls tampons fournis, sans allocation, sans état global.
  // Origine = début du freinage ; direction horizontale ; pente et dévers = m/m.
  function actualiser(e,x,y,z,dx,dz,longueur,freinage,pente,devers){
    e.nbSommets=e.nbIndices=e.triangles=e.longueur=0;
    if(!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(z)||
       Math.max(Math.abs(x),Math.abs(y),Math.abs(z))>100000||
       !Number.isFinite(dx)||!Number.isFinite(dz))return 0;
    const norme=Math.hypot(dx,dz), f=borner(fini(freinage,0),0,1);
    const l=borner(fini(longueur,0),0,e.longueurMax);
    if(!Number.isFinite(norme)||norme<1e-10||l<.001||f===0)return 0;
    dx/=norme;dz/=norme;
    pente=borner(fini(pente,0),-2,2);devers=borner(fini(devers,0),-2,2);
    const nx=-pente*dx+devers*dz,nz=-pente*dz-devers*dx,n=1/Math.hypot(nx,1,nz);
    e.normale[0]=nx*n;e.normale[1]=n;e.normale[2]=nz*n;
    const bandes=e.bandes, segments=Math.min(e.segmentsMax,Math.max(2,Math.ceil(l/e.pas)));
    const p=e.positions,a=e.opacites;
    let k=0;
    for(let i=0;i<=segments;i++){
      const u=l*i/segments;
      for(let j=0;j<=bandes;j++){
        const v=LARGEUR*(j/bandes-.5),s=k*3;
        p[s]=x+dx*u-dz*v;p[s+1]=y+HAUTEUR+pente*u+devers*v;p[s+2]=z+dz*u+dx*v;
        a[k++]=opacite(u,v,l,f,e.graine);
      }
    }
    e.nbSommets=k;e.nbIndices=segments*bandes*6;e.triangles=e.nbIndices/3;e.longueur=l;
    return e.nbIndices;
  }
  B.poste['marque-frein']={creer,opacite,actualiser};
})(globalThis.BITUME=globalThis.BITUME||{});
