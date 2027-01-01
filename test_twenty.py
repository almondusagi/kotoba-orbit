"""Local-only acceptance test using 20 isolated mobile Chromium contexts."""
from playwright.sync_api import sync_playwright
import os, time, statistics
from pathlib import Path

ROOT = 'http://localhost:8792/'
OUT = Path('../twenty-review')
OUT.mkdir(exist_ok=True)
errors, sizes, latencies = [], [], []

def track(ws):
    ws.on('framereceived',lambda data:sizes.append(len(data.encode()) if isinstance(data,str) else len(data)))

def check(p,expr):
    p.wait_for_function(expr,timeout=30000)

def snap(p,name):
    assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
    p.screenshot(path=str(OUT/(name+'.png')), full_page=True)

def go(p,index):
    if p.evaluate("boardPage") != index//12:
        p.tap(f'nav [data-page="{index//12}"]')

def submit(p,i,txt):
    p.tap(f'[data-place="{i}"]')
    p.fill('#word',txt)
    p.tap('#submitWord')
    check(p,f'g.order.includes({i})')

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
    pages=[]
    for i in range(21):
        ctx=browser.new_context(viewport={'width':320 if i==1 else 390,'height':844},has_touch=True,is_mobile=True)
        p=ctx.new_page()
        p.set_default_timeout(22000)
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.on('websocket',track)
        p.add_init_script("window.tones=[];let orig=OscillatorNode.prototype.start;OscillatorNode.prototype.start=function(...args){tones.push(this.frequency.value);return orig.apply(this,args)}")
        p.goto(ROOT if i<2 else h.url)
        p.fill('#nick',f'ことば仲間{i+1:02d}号')
        if i==0:
            h=p
            h.tap('#create')
        else:
            if i==1:p.fill('#code',h.evaluate('room'))
            p.tap('#join')
            if i==1:p.tap('#confirmRoom')
        if i==20:
            p.get_by_text("満員です",exact=False).wait_for()
            ctx.close()
            break
        p.wait_for_selector('#copy')
        assert p.evaluate('g.me')==i
        pages.append(p)
        if i%5==4: print("joined",i+1,flush=True)
    check(h,'g.names.length===20')
    snap(h,'lobby')
    print('PASS capacity 20, 21st refused',flush=True)
    h.tap('#setup');h.tap('[data-count="3"]');h.fill('#custom','旅先で見つけたらうれしいもの');h.tap('#deal')
    nums={}
    for i,p in enumerate(pages):
        check(p,'g.round===1')
        state=p.evaluate('g')
        assert not {'keys','numbers'}&set(state)
        v=state['values']
        assert len(v)==60 and [j for j,n in enumerate(v) if n]!=[] and [j for j,n in enumerate(v) if n]==[i,i+20,i+40]
        nums.update({j:n for j,n in enumerate(v) if n})
    assert len(set(nums.values()))==60 and min(nums.values())>=1 and max(nums.values())<=100
    print('PASS 60 unique cards with private values',flush=True)
    guest=pages[1]
    submit(h,0,'旅の途中で偶然出会った地元の人しか知らない小さな喫茶店')
    submit(guest,1,'焼きたてのパン')
    pages[-1].context.set_offline(True)
    check(pages[-1],'!ready')
    for i,p in enumerate(pages[:-1]):
        p.evaluate("""() => g.values.forEach((n,id)=>{if(n&&!g.order.includes(id))send('place',id,null,{word:'星の見える丘'+id,previous:''})})""")
    check(h,'g.order.length===57')
    assert h.is_disabled('#lock')
    p=pages[-1]
    p.context.set_offline(False)
    check(p,'ready&&g.order.length===57')
    assert p.evaluate('g.me')==19 and p.evaluate('g.values[59]')==nums[59]
    for j in [19,39,59]:submit(p,j,'海辺の灯台')
    for p in pages:check(p,'g.order.length===60')
    order=h.evaluate('g.order')
    assert len(set(order))==60
    for p in pages:
        assert p.evaluate('g.order')==order
        assert p.evaluate('Object.keys(g.words).length')==60
    print('PASS concurrent submissions, offline recovery and synchronization',flush=True)
    go(guest,0)
    assert not guest.evaluate("document.querySelector('.roster').open")
    guest.locator('summary').tap()
    assert guest.locator('.members span').count()==20
    guest.locator('summary').tap()
    snap(guest,'board320')
    snap(h,'board390')
    guest.tap('[data-id="0"]')
    go(guest,59)
    snap(guest,'move320')
    guest.screenshot(path=str(OUT/'move-viewport.png'))
    guest.tap('[data-id="59"]')
    check(h,'g.order[59]===0')
    guest.tap('#refresh')
    check(guest,'ready&&g.order[59]===0')
    assert guest.evaluate('g.values[41]')==nums[41]
    print('PASS move another player across pages and refresh',flush=True)
    # Place three cards so positions 1 and 3 ascend, then 2 produces first failure.
    ids=sorted(nums,key=nums.get)
    for k,c in enumerate([ids[0],ids[-1],ids[1]]):
        arr=h.evaluate('g.order')
        if arr[k]!=c:
            h.evaluate('([a,b])=>send("move",a,b)',[c,arr[k]])
            check(h,f'g.order[{k}]==={c}')
    order=h.evaluate('g.order')
    h.tap('#lock')
    for p in pages:check(p,'g.lock')
    guest.evaluate("send('move',0,1);send('flip',0)")
    guest.wait_for_timeout(300)
    assert h.evaluate('g.order')==order and not h.evaluate('g.open')
    for k,j in enumerate([0,2,1,59,*range(3,59)]):
        go(h,j)
        cid=order[j]
        t=time.monotonic()
        if k<5 or k==59:
            h.tap(f'[data-id="{cid}"]')
        else:
            h.locator(f'[data-id="{cid}"]').evaluate('el=>el.click()')
        check(h,f'g.open.length==={k+1}')
        check(guest,f'g.open.length==={k+1}')
        latencies.append(round(1000*(time.monotonic()-t)))
        if k in [1,2,3,59]:
            for i,p in enumerate(pages):
                check(p,f'g.open.length==={k+1}')
                assert p.evaluate('g.failed')==(k>=2)
                assert p.evaluate('tones')==[880,660,880,660]+([112] if k>=2 else [])
                st=p.evaluate('g')
                assert st['values']==[nums[x] if x in st['open'] or x%20==i else None for x in range(60)]
            if k==3:
                snap(h,'reveal')
                assert guest.evaluate('boardPage')==4
                h.tap('.jump')
                assert h.evaluate('boardPage')==0
        if k%15==14: print('revealed',k+1,flush=True)
    snap(h,'result')
    assert h.get_by_text('失敗… もう一度！').is_visible()
    h.tap('#setup');h.tap('[data-count="1"]');h.tap('#deal')
    for p in pages:
        check(p,'g.round===2&&g.values.length===20&&!g.order.length')
    print('PASS lock, host, skipped flip, first failure, silence, 20x1 next round',flush=True)
    print('frames',len(sizes),'sum_bytes',sum(sizes),'largest_bytes',max(sizes),'action_to_observation_ms_median',statistics.median(latencies),'max',max(latencies),flush=True)
    assert not errors,errors
    print('PASS 20 contexts',flush=True)
