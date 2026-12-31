from playwright.sync_api import sync_playwright
import os
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox'])
 for N,K in [(2,1),(3,2),(5,3)]:
  pages=[b.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True) for i in range(N)]
  h=pages[0]
  url=os.getenv('URL','http://localhost:8792/')
  for i,p in enumerate(pages):
   p.set_default_timeout(7000)
   p.on('pageerror',lambda e:print(e))
   p.add_init_script("window.tones=[];let orig=OscillatorNode.prototype.start;OscillatorNode.prototype.start=function(...args){tones.push(this.frequency.value);return orig.apply(this,args)}")
   p.goto(h.url if i>1 else url)
   p.fill('#nick','そらうみはなゆきほし'.split()[0][2*i:2*i+2])
   if i==1:p.fill('#code',h.url.split('#')[1][:4])
   p.tap('#join' if i else '#create')
   if i==1:p.tap('#confirmRoom')
   p.wait_for_selector('#copy')
  names=['そら','うみ','はな','ゆき','ほし']
  names=names[:N]
  for r in [1,2]:
   T=N*K
   h.wait_for_function(f'g.names.length==={N}')
   h.tap('#setup')
   h.tap(f'[data-count="{K}"]')
   assert h.evaluate('new Set(topics).size')==250
   if r==1:
    h.select_option('#category',index=1)
    assert h.locator('#topicList option').count()==20
    h.tap('#random')
    h.select_option('#category',index=0)
   if r==1:h.fill('#custom','宇宙の休日')
   else:h.select_option('#topicList',index=1)
   h.tap('#deal')
   vals=[None]*T
   for i,p in enumerate(pages):
    p.wait_for_selector('[data-place]')
    assert p.evaluate('g.names')==names
    assert p.evaluate('g.topic')==('宇宙の休日' if r==1 else '寝坊の言い訳としての強さ')
    v=p.evaluate('g.values')
    assert len(v)==T and [j for j,x in enumerate(v) if x]!=[] and [j for j,x in enumerate(v) if x]==list(range(i,T,N))
    for j in range(i,T,N):vals[j]=v[j]
    assert p.evaluate('ac.state')=='running'
    p.evaluate('tones=[]')
   if r==1:
    q=b.new_page(has_touch=True)
    q.goto(h.url);q.fill('#nick','途中');q.tap('#join');q.get_by_text('開始済み',exact=False).wait_for(timeout=6000);q.close()
   assert len(set(vals))==T and min(vals)>=1 and max(vals)<=100
   h.evaluate("send('place',1,null,{word:'x'});send('lock')")
   h.wait_for_timeout(150)
   assert h.evaluate('g.order')==[]
   for j in range(T):
    p=pages[j%N]
    assert p.is_disabled('#lock')
    p.tap(f'[data-place="{j}"]')
    clue="海辺のカフェ" if j==0 else "あ"*32 if j==1 else "" if j==2 else "星空"+str(j)
    p.fill("#word",clue)
    p.tap("#submitWord")
    p.wait_for_function(f'g.order.length==={j+1}')
    p.wait_for_selector('dialog',state='hidden')
    for q in pages:
     q.wait_for_function(f'g.order.length==={j+1}')
     assert q.evaluate(f'g.words[{j}]')==clue
   h.tap('[data-place="0"]')
   h.fill('#word','<img src=x onerror=alert(1)>')
   h.tap('#submitWord')
   for q in pages:
    q.wait_for_function("g.words[0].startsWith('<img')")
    assert q.locator('.bubble img').count()==0
   h.tap('[data-place="0"]');h.fill('#word','木星');h.tap('#submitWord')
   for q in pages:q.wait_for_function("g.words[0]==='木星'")
   p=pages[-1]
   if r==1:
    p.screenshot(path=f'../v3-{N}.png',full_page=True)
    p.evaluate('scrollTo(0,0)')
    c=p.context.new_cdp_session(p)
    rect=p.locator('.card').first.bounding_box()
    for t,x in [('touchStart',40),('touchMove',40+rect['width']),('touchEnd',0)]:
     p.wait_for_timeout(130)
     c.send('Input.dispatchTouchEvent',{'type':t,'touchPoints':[dict(x=x,y=rect['y']+50)] if x else []})
    p.wait_for_function('g.order[1]===0')
    c.detach()
   target=sorted(range(T),key=vals.__getitem__)
   if r==1:
    j=1 if T>2 else 0
    target[j],target[j+1]=target[j+1],target[j]
   for j,i in enumerate(target):
    if p.evaluate('g.order')[j]!=i:
     p.tap(f'[data-id="{i}"]')
     p.wait_for_function(f'pick==={i}')
     p.locator('.card').nth(j).tap()
     p.wait_for_function(f'g.order[{j}]==={i}')
   p.wait_for_timeout(300)
   p.tap('#lock')
   for q in pages:
    q.wait_for_function('g.lock')
    assert q.evaluate('g.order')==target
    assert q.evaluate('document.documentElement.scrollWidth<=innerWidth')
   p.evaluate("send('move',0,1);send('flip',0)")
   p.wait_for_timeout(180)
   assert p.evaluate('g.order')==target and not p.evaluate('g.open')
   p.reload();p.wait_for_selector('.card');p.tap('#sound')
   assert p.evaluate('g.values')==[x if j%N==N-1 else None for j,x in enumerate(vals)]
   tones=[]
   for k,j in enumerate([0,1] if T==2 else [0,2,1,*range(3,T)]):
    h.locator('.card').nth(j).tap()
    failAt=min(T-1,2) if r==1 else T
    tones+=([880,660] if k<failAt else [112] if k==failAt else [])
    for i,q in enumerate(pages):
     q.wait_for_function(f'g.open.length==={k+1}')
     assert q.evaluate('g.failed')==(k>=failAt)
     assert q.evaluate('tones')==tones
     state=q.evaluate('g')
     assert state['values']==[x if a%N==i or a in state['open'] else None for a,x in enumerate(vals)]
   print('PASS',N,K,r,flush=True)
  for q in pages:q.context.close()
