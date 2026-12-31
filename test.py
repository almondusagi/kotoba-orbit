from playwright.sync_api import sync_playwright
import os
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox'])
 pages=[b.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True) for i in range(5)]
 h=pages[0]
 url=os.getenv('URL','http://localhost:8792/')
 for i,p in enumerate(pages):
  p.set_default_timeout(4000)
  p.on('pageerror',lambda e:print(e))
  p.add_init_script("window.tones=[];let orig=OscillatorNode.prototype.start;OscillatorNode.prototype.start=function(...args){tones.push(this.frequency.value);return orig.apply(this,args)}")
  p.goto(h.url if i>1 else url)
  p.fill('#nick','そらうみはなゆきほし'.split()[0][2*i:2*i+2])
  if i==1:p.fill('#code',h.url.split('#')[1])
  p.tap('#join' if i else '#create')
  p.wait_for_selector('#copy')
 names=['そら','うみ','はな','ゆき','ほし']
 for r in [1,2]:
  h.tap('#deal')
  vals=[]
  for i,p in enumerate(pages):
   p.wait_for_selector('#place')
   assert p.evaluate('g.names')==names
   v=p.evaluate('g.values')
   assert sum(x!=None for x in v)==1
   vals.append(v[i])
   assert p.evaluate('ac.state')=='running'
   if i<4:assert p.is_disabled('#lock')
   p.tap('#place')
  assert len(set(vals))==5 and min(vals)>=1 and max(vals)<=100
  p=pages[3]
  p.wait_for_function('g.order.length===5')
  if r==1:
   c=p.context.new_cdp_session(p)
   for t,x in [('touchStart',45),('touchMove',126),('touchEnd',0)]:
    c.send('Input.dispatchTouchEvent',{'type':t,'touchPoints':[dict(x=x,y=p.locator('.card').first.bounding_box()['y']+50)] if x else []})
   p.wait_for_function('g.order[1]===0')
   p.screenshot(path='../orbit.png')
  target=sorted(range(5),key=vals.__getitem__)
  if r==1:target[1],target[2]=target[2],target[1]
  for j,i in enumerate(target):
   if p.evaluate('g.order')[j]!=i:
    p.tap(f'[data-id="{i}"]')
    p.locator('.card').nth(j).tap()
    p.wait_for_timeout(120);print(j,i,p.evaluate("[pick,g.order]"))
    p.wait_for_function(f'g.order[{j}]==={i}')
  p.tap('#lock')
  for q in pages:
   q.wait_for_function('g.lock')
   assert q.evaluate('g.order')==target and q.evaluate('document.documentElement.scrollWidth')<=390
   q.evaluate('tones=[]')
  p.evaluate("send('move',0,1);send('flip',0)")
  p.wait_for_timeout(180)
  assert p.evaluate('g.order')==target and not p.evaluate('g.open')
  for k,j in enumerate([0,2,1,3,4]):
   h.locator('.card').nth(j).tap()
   for q in pages:
    q.wait_for_function(f'g.open.length==={k+1}')
    assert q.evaluate('g.failed')==(r==1 and k>=2)
    assert q.evaluate('tones')==(([880,660]*2+[112] if r==1 and k>=2 else [880,660]*(k+1))[4 if q==pages[2] and k>=2 else 0:])
   if k==1:
    q=pages[2];q.reload();q.wait_for_function('g?.open.length===2');assert q.evaluate('g.values[2]')==vals[2]
    q.tap('#sound');assert q.evaluate('tones')==[]
  print('PASS',r,vals)
