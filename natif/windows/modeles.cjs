'use strict';
// Modèles de voiture du paquet Windows. L'export macOS écrit des triangles : un
// sommet de 48 octets y revient dans chacun des siens, quatre fois en moyenne,
// et le jeu les réunissait à chaque lancement. Le paquet les garde réunis, sans
// perte, dans l'ordre où le jeu les trouvait.
//   'MOD1', nombre de sommets, nombre d'indices, CRC-32 des triangles d'origine,
//   puis en deflate brut : les 48 colonnes d'octets des sommets, chacune en « ou
//   exclusif » avec la ligne précédente, et les 4 colonnes d'octets des indices,
//   comptés à rebours depuis le prochain sommet neuf.
// Lu par Modeles.hpp.
const zlib=require('node:zlib');
const pas=48;
function ranger(data){
 if(!data.length||data.length%(3*pas))throw Error('Modèle aux triangles incomplets');
 const total=data.length/pas,rangs=new Map(),premiers=[],indices=new Uint32Array(total);
 for(let i=0;i<total;i++){
  const cle=data.latin1Slice(i*pas,(i+1)*pas);
  let r=rangs.get(cle);
  if(r===undefined){r=premiers.length;rangs.set(cle,r);premiers.push(i);}
  indices[i]=r;
 }
 const n=premiers.length,corps=Buffer.alloc(n*pas+total*4);
 for(let k=0;k<pas;k++)for(let i=0,avant=0;i<n;i++){
  const o=data[premiers[i]*pas+k];
  corps[k*n+i]=o^avant;avant=o;
 }
 for(let i=0,neuf=0;i<total;i++){
  const ecart=neuf-indices[i];
  if(!ecart)neuf++;
  for(let k=0;k<4;k++)corps[n*pas+k*total+i]=ecart>>>8*k&255;
 }
 const tete=Buffer.alloc(16);
 tete.write('MOD1',0,'latin1');
 tete.writeUInt32LE(n,4);tete.writeUInt32LE(total,8);tete.writeUInt32LE(zlib.crc32(data),12);
 const range=Buffer.concat([tete,zlib.deflateRawSync(corps,{level:9,memLevel:9})]);
 // Refuser au paquetage un modèle qui ne se relirait pas à l'octet près.
 if(!deployer(range).equals(data))throw Error('Modèle altéré par le rangement');
 return range;
}
// Triangles d'origine, pour le contrôle.
function deployer(range){
 if(range.toString('latin1',0,4)!=='MOD1')throw Error('Modèle de voiture inconnu');
 const n=range.readUInt32LE(4),total=range.readUInt32LE(8),corps=zlib.inflateRawSync(range.subarray(16));
 const sommets=Buffer.alloc(n*pas),data=Buffer.alloc(total*pas);
 for(let k=0;k<pas;k++)for(let i=0,avant=0;i<n;i++)sommets[i*pas+k]=avant^=corps[k*n+i];
 for(let i=0,neuf=0;i<total;i++){
  let ecart=0;
  for(let k=0;k<4;k++)ecart+=corps[n*pas+k*total+i]*2**(8*k);
  const r=neuf-ecart;
  if(!ecart)neuf++;
  sommets.copy(data,i*pas,r*pas,(r+1)*pas);
 }
 return data;
}
module.exports={ranger,deployer};
