import{readFile,writeFile,access,mkdir}from'node:fs/promises';
const root=new URL('../',import.meta.url);
const path=new URL('database/prepared-listings.json',root);
const listings=JSON.parse(await readFile(path,'utf8'));
const updates=[];
for(const listing of listings){
 const cleaned=`/images/listings/cleaned/${listing.id}.png`;
 try{await access(new URL('public'+cleaned,root));}catch{continue;}
 if(!listing.originalImage)listing.originalImage=listing.image;
 listing.image=cleaned;
 updates.push({id:listing.id,original:listing.originalImage,cleaned});
}
await writeFile(path,JSON.stringify(listings,null,2)+'\n');
await mkdir(new URL('docs/',root),{recursive:true});
await writeFile(new URL('docs/image-cleanup-manifest.json',root),JSON.stringify({method:'Built-in imagegen, reference-image edit mode. Existing photographs/screenshots retained; no generated replacement illustrations used.',images:updates},null,2)+'\n');
console.log(`${updates.length} mevcut fotoğrafın filigranı temizlenmiş sürümü kataloğa bağlandı.`);
