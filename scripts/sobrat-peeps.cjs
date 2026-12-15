// node scripts/sobrat-peeps.cjs <папка lib/peeps пакета react-peeps 0.1.10> <куда> '{"dlinnye":{"hair":"LongBangs"},...}' : меняем в наших klient_*.svg волосы и растительность
const fs=require('fs'),path=require('path'),Module=require('module')
const NM='/home/dev/workspaces/psy-g18/node_modules'; const orig=Module._resolveFilename
Module._resolveFilename=function(r,m,x,o){ return (r==='react'||r.startsWith('react-dom'))&&!(o&&o.paths)?orig.call(this,r,m,x,{paths:[NM]}):orig.call(this,r,m,x,o) }
const React=require('react'),{renderToStaticMarkup}=require('react-dom/server')
const L=process.argv[2],O=process.argv[3],SRC='/home/dev/workspaces/psy-g18/public/carousel/peeps'
const part=(d,n)=>{ const m=require(path.resolve(L,d,n+'.js')); return renderToStaticMarkup(React.createElement(m[n]||m.default,{strokeColor:'#222222',backgroundColor:'#ffffff'})) }
const P=JSON.parse(process.argv[4]); fs.mkdirSync(O,{recursive:true})
for(const [imya,v] of Object.entries(P)) for(const f of fs.readdirSync(SRC).filter(x=>x.startsWith('klient_')&&(!process.argv[5]||process.argv[5].split(',').some(p=>x.includes(p))))){
  let s=fs.readFileSync(path.join(SRC,f),'utf8')
  const a=s.indexOf('<g transform="translate(225 0)">'),b=s.indexOf('<g transform="translate(159 186)">'); if(a<0||b<0) throw new Error('нет волос '+f)
  s=s.slice(0,a)+'<g transform="translate(225 0)">'+part('hair',v.hair)+s.slice(b)
  if(v.beard){ const k='<g transform="translate(123 338)">'; if(!s.includes(k)) throw new Error('нет бороды '+f); s=s.replace(k,k+part('facialHair',v.beard)) }
  if(v.glass){ const k='<g transform="translate(47 241)">'; s=s.replace(k,k+part('accessories',v.glass)) }
  // у «разводит руками» исходное лицо с круглыми глазами выглядело странно: берем другое
  const poza=f.replace('klient_','').replace('.svg','')
  if(v.lica&&v.lica[poza]){ const k1='<g transform="translate(159 186)">',k2='<g transform="translate(123 338)">',i=s.indexOf(k1)+k1.length,j=s.indexOf(k2); s=s.slice(0,i)+part('face',v.lica[poza])+'</g>'+s.slice(j) }
  fs.writeFileSync(path.join(O,f.replace('klient',imya)),s)
}
