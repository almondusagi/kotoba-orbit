"""Only run on local Wrangler. Never probe a real room."""
from playwright.sync_api import sync_playwright
import os, json
url='http://localhost:8792/'
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox'])
 def new(path=url, width=390):
  p=b.new_context(viewport={'width':width,'height':844},has_touch=True,is_mobile=True).new_page()
  p.set_default_timeout(8000)
  p.on('pageerror',lambda e:print('ERROR',e,flush=True))
  p.goto(path)
  return p
 def create(p,name,code):
  p.fill('#nick',name)
  p.evaluate("r=>{let orig=newCode;newCode=()=>{newCode=orig;return r}}",code)
  p.tap('#create')
  p.wait_for_selector('#copy')
 def join(p,name):
  p.fill('#nick',name);p.tap('#join')
 h=new()
 h.screenshot(path='../refresh-home.png',full_page=True)
 assert h.evaluate("navigator.serviceWorker.ready.then(()=>true)")
 assert h.evaluate("fetch('/manifest.webmanifest').then(r=>r.json()).then(m=>m.name)")=='ことば軌道'
 assert h.evaluate("Promise.all([180,192,512].map(n=>{let im=new Image();im.src='/orbit'+n+'.png';return im.decode().then(()=>im.naturalWidth)}))")==[180,192,512]
 create(h,'ホスト','0000')
 code=h.evaluate('room')
 d=new()
 create(d,'別室',code)
 assert d.evaluate('room')!=code and h.evaluate('g.names.length')==1
 print('PASS PWA, collision',code,d.evaluate('room'),flush=True)
 fake=new(h.url.split('.')[0] if False else url+'#'+code+'.expired')
 join(fake,'古い招待')
 fake.get_by_text('古い招待です。',exact=False).wait_for()
 assert h.evaluate('g.names.length')==1
 p=new(h.url,320)
 join(p,'あいうえおかきく');p.wait_for_selector('#copy')
 assert p.evaluate('g.me')==1
 h.tap('#setup');h.tap('[data-count="2"]')
 h.screenshot(path='../refresh-topics.png',full_page=True)
 h.tap('#deal');p.wait_for_selector('[data-place]')
 p.tap('[data-place="1"]');p.fill('#word','編集中')
 p.locator('#word').dispatch_event('compositionstart')
 h.tap('[data-place="0"]');h.fill('#word','最初');h.tap('#submitWord')
 p.wait_for_function("g.words[0]==='最初'")
 assert p.input_value('#word')=='編集中' and p.evaluate('document.activeElement===word')
 assert '編集中' not in h.evaluate('JSON.stringify(g)')
 p.locator('#word').dispatch_event('compositionend')
 p.screenshot(path='../refresh-editor.png')
 p.tap('#cancelWord')
 assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
 assert h.evaluate('document.documentElement.scrollHeight<=innerHeight')
 p.evaluate('ws.onmessage=null')
 h.tap('[data-place="2"]');h.fill('#word','更新テスト');h.tap('#submitWord')
 h.wait_for_function("g.words[2]==='更新テスト'")
 assert not p.evaluate('g.order.includes(2)')
 before=p.evaluate('g.values')
 p.tap('#refresh')
 p.wait_for_function("ready&&g.words[2]==='更新テスト'")
 assert p.evaluate('g.values')==before
 p.tap('[data-place="1"]');assert p.input_value('#word')=='編集中'
 p.tap('#cancelWord')
 p.set_viewport_size({'width':320,'height':480})
 p.evaluate('scrollTo(0,9999)')
 assert p.evaluate('scrollY>0 && document.querySelector("#lock").getBoundingClientRect().bottom<=innerHeight')
 p.set_viewport_size({'width':320,'height':844})
 p.screenshot(path='../refresh.png')
 print('PASS refresh, cards, draft, short and tall viewports',flush=True)
 p.reload();p.tap('[data-place="1"]')
 assert p.input_value('#word')=='編集中'
 p.tap('#submitWord');h.wait_for_function("g.words[1]==='編集中'")
 state=p.evaluate('g')
 p.context.set_offline(True)
 p.wait_for_function('!ready')
 h.tap('[data-place="2"]');h.fill('#word','通信断の間');h.tap('#submitWord')
 h.wait_for_function("g.words[2]==='通信断の間'")
 p.context.set_offline(False)
 p.wait_for_function("ready&&g.words[2]==='通信断の間'")
 assert p.evaluate('g.values')==state['values']
 print('PASS draft, IME, offline and restore',flush=True)
 ctx=p.context
 p.close()
 h.evaluate("send('move',0,1)")
 h.wait_for_function('g.order[2]===0')
 p=ctx.new_page();p.goto(url);p.wait_for_selector('#copy')
 assert p.evaluate('g.me')==1 and p.evaluate('g.order')==[2,1,0]
 assert p.evaluate('g.values')==state['values']
 p.screenshot(path='../refresh-320.png',full_page=True)
 assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
 other=ctx.new_page();other.goto(url+'?home');other.tap('#resume')
 other.wait_for_selector('#copy')
 p.get_by_text('別の画面で復帰しました',exact=False).wait_for()
 assert other.evaluate('g.me')==1 and h.evaluate('g.names.length')==2
 h.context.set_offline(True);h.wait_for_function('!ready')
 other.tap('[data-place="3"]');other.fill('#word','ホスト待ち');other.tap('#submitWord')
 other.wait_for_function('g.order.length===4')
 other.tap('#lock');other.wait_for_function('g.lock')
 h.context.set_offline(False);h.wait_for_function('ready&&g.lock')
 h.locator('.card').first.tap();other.wait_for_function('g.open.length===1')
 print('PASS restart, duplicate, host suspended, latest board',flush=True)
 h.wait_for_selector('.face', state='attached')
 h.evaluate("""() => {
  const a=document.querySelector('.face')
  const motion=a.getAnimations().find(x=>x.animationName==='flip')
  if(!motion)throw new Error("no motion");if(motion){motion.pause();motion.currentTime=175}
 }""")
 assert h.evaluate('document.documentElement.scrollWidth<=innerWidth')
 h.screenshot(path='../refresh-motion.png',full_page=True)
 print('PASS flip geometry',flush=True)
