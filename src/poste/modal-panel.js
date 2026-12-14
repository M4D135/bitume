(function(B){'use strict';
  B.poste=B.poste||{};
  // Panneau vertical YZ, +X vers le spectateur. Cotes en metres, RGB lineaire.
  const H=.15,W=.20,R=.008,D=.006,Y=H/2;
  const face=[1,0,0],dos=[-1,0,0];
  const palette={verre:[16,[.055,.039,.030]],chant:[1.25,[.24,.166,.095]],bouton:[17,[.023,.017,.013]],croix:[1.125,[.88,.68,.43]]};
  const unit=v=>{const d=Math.hypot(...v);return v.map(x=>x/d);};
  function contour(h,w,r,cy,cz,n){
    const p=[];
    for(let q=0;q<4;q++)for(let j=0;j<=n;j++){
      const a=(q+j/n)*Math.PI/2,c=Math.cos(a),s=Math.sin(a);
      p.push([cy+(q===0||q===3?1:-1)*(h/2-r)+r*c,
        cz+(q<2?1:-1)*(w/2-r)+r*s,c,s]);
    }
    return p;
  }
  function anneau(h,w,r,cy,cz,n,x,inset,ax,rad){
    return contour(h-2*inset,w-2*inset,r-inset,cy,cz,n).map(([y,z,c,s])=>
      [[x,y,z],unit([ax,rad*c,rad*s])]);
  }
  function tri(p,a,b,c,na=a[1],nb=b[1],nc=c[1]){p.tri.push([a[0],b[0],c[0],na.slice(),nb.slice(),nc.slice()]);}
  function bande(p,a,b){
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length;
      tri(p,a[i],a[j],b[j]);tri(p,a[i],b[j],b[i]);
    }
  }
  function cap(p,a,cy,cz,avant){
    const normal=avant?face:dos,centre=[[a[0][0][0],cy,cz],normal];
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length;
      tri(p,centre,avant?a[i]:a[j],avant?a[j]:a[i],normal,normal,normal);
    }
  }
  // Chanfrein arrondi : raccord tangent aux grandes faces et au chant droit.
  function plaque(p,h,w,r,cy,cz,x0,x1,b,n,k){
    const rings=[];
    for(let i=0;i<=k;i++){
      const a=i*Math.PI/(2*k),c=Math.cos(a),s=Math.sin(a);
      rings.push(anneau(h,w,r,cy,cz,n,x0+b*(1-c),b*(1-s),-c,s));
    }
    for(let i=k;i>=0;i--){
      const a=i*Math.PI/(2*k),c=Math.cos(a),s=Math.sin(a);
      rings.push(anneau(h,w,r,cy,cz,n,x1-b*(1-c),b*(1-s),c,s));
    }
    cap(p,rings[0],cy,cz,false);
    for(let i=1;i<rings.length;i++)bande(p,rings[i-1],rings[i]);
    cap(p,rings[rings.length-1],cy,cz,true);
  }
  // Cerclage ferme, sans surface superposee a la face du panneau.
  function bord(p,n){
    const x0=.00292,x1=.00324,o=.00102,i=.00232;
    const ring=(x,d,sign)=>anneau(H,W,R,Y,0,n,x,d,0,sign);
    const a=ring(x0,o,1),b=ring(x1,o,1),c=ring(x1,i,-1),d=ring(x0,i,-1);
    bande(p,a,b);bande(p,c,d);
    function plat(u,v,normal){for(let k=0;k<u.length;k++){
      const j=(k+1)%u.length;
      tri(p,u[k],u[j],v[j],normal,normal,normal);tri(p,u[k],v[j],v[k],normal,normal,normal);
    }}
    plat(b,c,face);plat(d,a,dos);
  }
  // Une seule silhouette de croix, sans intersection ni z-fighting.
  function croix(p,cy,cz){
    const a=.0061,b=.00105,s=Math.SQRT1_2;
    const q=[[a,b],[b,b],[b,a],[-b,a],[-b,b],[-a,b],[-a,-b],[-b,-b],[-b,-a],[b,-a],[b,-b],[a,-b]];
    const points=q.map(([u,v])=>[cy+(u-v)*s,cz+(u+v)*s]);
    const ring=x=>points.map(([y,z])=>[[x,y,z],face]);
    const ar=ring(.00409),av=ring(.00489);
    cap(p,ar,cy,cz,false);cap(p,av,cy,cz,true);
    for(let i=0;i<points.length;i++){
      const j=(i+1)%points.length,u=points[i],v=points[j];
      const n=unit([0,v[1]-u[1],u[0]-v[0]]);
      tri(p,ar[i],ar[j],av[j],n,n,n);tri(p,ar[i],av[j],av[i],n,n,n);
    }
  }
  B.poste['modal-panel']={
    placement:{recul:[0,0],pas:.20,souplesse:0,rayon:.125,raccord:0},
    // Contrat de presentation : le compositeur doit flouter la scene avant
    // le dessin de la plaque. Laque polie = repli opaque si pas de transmission.
    backdrop:Object.freeze({flouPx:12,assombrissement:.38,transmission:.36}),
    fermer:Object.freeze({centre:Object.freeze([.00489,.132,.082]),rayon:.012}),
    creer(options){
      const loin=options?.niveau===1,n=loin?2:8,k=loin?1:3,pieces=[];
      const piece=nom=>{const [mat,couleur]=palette[nom];const p={nom:'poste-modal-panel-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:'modal-panel'};pieces.push(p);return p;};
      plaque(piece('verre'),H,W,R,Y,0,-D/2,D/2,.00095,n,k);
      bord(piece('chant'),loin?1:n);
      plaque(piece('bouton'),.020,.020,.005,.132,.082,.00288,.00414,.00045,loin?1:5,k);
      croix(piece('croix'),.132,.082);
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
