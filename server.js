import {createServer} from 'node:http'
import {randomUUID} from 'node:crypto'
import {DatabaseSync} from 'node:sqlite'
import {createReadStream} from 'node:fs'
import {extname} from 'node:path'
import catalog from './catalog.json' with {type:'json'}
import questions from './questions.json' with {type:'json'}

const db = new DatabaseSync(process.env.DB || 'museum.sqlite')
db.exec('CREATE TABLE IF NOT EXISTS profiles (id TEXT PRIMARY KEY, data TEXT NOT NULL)')
const get = db.prepare('SELECT data FROM profiles WHERE id=?')
const put = db.prepare('INSERT OR REPLACE INTO profiles VALUES (?,?)')
const options = questions.slice(0,5).flatMap(q=>q.slice(2))
const {places,events,credits}=catalog
const ids=[...places,...events].map(item=>item.id)
for(const place of places)place.access=place.access.map(i=>options[i])
for(const event of events){
  const venue=places.find(m=>m.id===event.parent)
  event.city=venue.city
  event.address??=venue.address
  event.coords??=venue.coords
  event.venueOnly=!event.access
  event.access=event.access?.map(i=>options[i])??venue.access
  event.facilities??=venue.facilities
}
function calendarLine(line){
  let bytes=0, result=''
  for(const char of line){
    const size=Buffer.byteLength(char)
    if(bytes+size>75){result+='\r\n ';bytes=1}
    bytes+=size
    result+=char
  }
  return result
}
function calendarEntry(x,date){
  const escape=value=>value.replace(/[\\,;]/g,'\\$&').replace(/\r?\n/g,'\\n')
  const title=x.parent?x.name+' — '+places.find(m=>m.id===x.parent).name:x.name
  const stamp=new Date().toISOString().replace(/[-:]/g,'').split('.')[0]+'Z'
  return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//PoMyzeiam//Visits//RU','BEGIN:VEVENT',
    'UID:'+x.id+'-'+date+'@pomyzeiam.local','DTSTAMP:'+stamp,'DTSTART;VALUE=DATE:'+date.replaceAll('-',''),
    'SUMMARY:'+escape(title),'LOCATION:'+escape(x.city+', '+x.address),
    'END:VEVENT','END:VCALENDAR',''].map(calendarLine).join('\r\n')
}
const files={'.jpeg':'image/jpeg','.webp':'image/webp','.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.png':'image/png','.svg':'image/svg+xml','.ttf':'font/ttf','.woff2':'font/woff2','.txt':'text/plain'}
createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Cache-Control','no-store')
  const fail=code=>{res.writeHead(code);res.end()}
  try {
    const path=req.url.split('?')[0]
    if(path==='/visit.ics'){
      const params=new URL(req.url,'http://localhost').searchParams
      const x=[...places,...events].find(item=>item.id===params.get('id'))
      const date=params.get('date')
      if(!x)return fail(404)
      if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||
        new Date(date).toISOString().slice(0,10)!==date)return fail(400)
      res.setHeader('Content-Type','text/calendar; charset=utf-8')
      res.setHeader('Content-Disposition','inline; filename="visit.ics"')
      return res.end(calendarEntry(x,date))
    }
    if(path!='/api'){
      const file=path==='/'?'/index.html':path
      if(!/^\/(assets\/)?[\w-]+\.\w+$/.test(file)||!files[extname(file)])return fail(404)
      res.setHeader('Content-Type',files[extname(file)])
      if(file.startsWith('/assets/'))res.setHeader('Cache-Control','public,max-age=86400')
      return createReadStream('public'+file).on('error',()=>fail(404)).pipe(res)
    }
    const id=req.headers.cookie?.match(/(?:^|; )museum=([a-f0-9-]{36})(?:;|$)/)?.[1]||randomUUID()
    const old=get.get(id)
    let state=old?JSON.parse(old.data):{done:false,chosen:[],required:[],favorites:[],plans:[],contrast:false}
    // Demo exhibitions that were retired must not link to unrelated real events.
    for(const key of ['plans','favorites'])state[key]=state[key].filter(id=>ids.includes(id))
    if(req.method==='PUT'){
      if(req.headers['content-type']!=='application/json')return fail(415)
      let body=''
      req.setEncoding('utf8')
      for await(const part of req){body+=part;if(body.length>16000)return fail(413)}
      const input=JSON.parse(body)
      const list=(key,allowed)=>[...new Set(input[key].filter(x=>allowed.includes(x)))]
      const chosen=list('chosen',options)
      state={chosen,required:list('required',chosen),favorites:list('favorites',ids),plans:list('plans',ids),done:!!input.done,contrast:!!input.contrast}
      put.run(id,JSON.stringify(state))
    }else if(req.method!=='GET')return fail(405)
    res.setHeader('Set-Cookie','museum='+id+'; HttpOnly; SameSite=Strict; Path=/; Max-Age=31536000')
    res.setHeader('Content-Type','application/json')
    res.end(JSON.stringify({state,places,events,questions,credits}))
  }catch{fail(400)}
}).listen(Number(process.env.PORT||3018),'0.0.0.0',()=>console.log('ПоМузеям запущен'))
