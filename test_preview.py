"""Start local Wrangler on port 8792. This test never targets a public URL."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import os
OUT=Path('../preview-review')
OUT.mkdir(exist_ok=True)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox'])
    for size in [2,5,20]:
        pages=[]
        errors=[]
        for i in range(size):
            p=b.new_context(has_touch=True,is_mobile=True,viewport={'width':320 if i==1 else 390,'height':844}).new_page()
            p.set_default_timeout(18000)
            p.on('pageerror',lambda e:errors.append(str(e)))
            p.goto(h.url if i else 'http://localhost:8792/')
            p.fill('#nick','参加者'+str(i+1))
            p.tap('#join' if i else '#create')
            p.wait_for_selector('#copy')
            pages.append(p)
            if i==0:h=p
            if i==1:
                guest=p
                h.tap('#setup')
                h.tap('[data-count="3"]')
                h.select_option('#category',index=1)
                h.tap('#random')
                guest.wait_for_function("g.plan?.random&&g.plan.count===3")
                assert guest.inner_text('.preview h2')==h.evaluate('topic')
                h.wait_for_function("g.plan?.random&&g.plan.count===3")
                h.evaluate("""() => {
                  const receive=ws.onmessage;
                  ws.onmessage=e=>setTimeout(()=>receive(e),650);
                  document.querySelector('[data-count="1"]').click();
                  document.querySelector('[data-count="3"]').click();
                }""")
                h.wait_for_timeout(850)
                assert h.evaluate('g.plan.count')==guest.evaluate('g.plan.count')==3
                h.focus('#custom')
                h.locator('#custom').dispatch_event('compositionstart')
                h.locator('#custom').evaluate("el=>{el.value='入力途中';el.dispatchEvent(new InputEvent('input',{bubbles:true,isComposing:true}))}")
                assert h.is_disabled('#deal')
                h.wait_for_timeout(500)
                assert guest.evaluate('g.plan.custom')==''
        h.wait_for_function(f'g.names.length==={size}')
        assert h.input_value('#custom')=='入力途中'
        assert h.is_disabled('#deal')
        h.locator('#custom').dispatch_event('compositionend')
        h.evaluate("""() => {document.querySelector('[data-count="2"]').click()}""")
        assert h.inner_text("#deal")==f"{size}人に配る（計{size*2}枚）"
        h.tap('[data-count="3"]')
        h.fill('#custom','<星空> & 夏休みの海で見つけたらうれしいもの')
        for p in pages[1:]:
            p.wait_for_function("g.plan?.custom.startsWith('<星空>')")
            assert p.inner_text('.preview h2')==h.input_value('#custom')
            assert str(size)+'人' in p.inner_text('.preview .summary')
            assert not p.locator('#deal,#setup,#category,#custom,[data-count]').count()
            assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
        h.wait_for_function("g.plan?.count===3&&g.plan.custom.startsWith('<星空>')")
        guest.evaluate("send('plan',null,null,{category:'x',custom:'y',selected:'z',random:false});send('deal')")
        guest.wait_for_timeout(300)
        assert h.evaluate('g.round===0&&g.plan.count===3')
        guest.reload()
        guest.wait_for_selector('.preview')
        h.reload()
        h.wait_for_selector('#custom')
        assert h.input_value('#custom').startswith('<星空>')
        h.tap('#refresh')
        h.wait_for_function('ready&&!manualRefresh')
        guest.screenshot(path=str(OUT/f'guest-{size}.png'),full_page=True)
        h.screenshot(path=str(OUT/f'host-{size}.png'),full_page=True)
        h.fill('#custom','すぐに配る')
        h.tap('#deal')
        for p in pages:
            p.wait_for_function("g?.round===1&&g.topic==='すぐに配る'")
            assert p.evaluate('g.values.filter(Boolean).length===3&&!g.plan')
        if size==2:
            for p in pages:p.evaluate("g.values.forEach((v,i)=>{if(v)send('place',i,null,{word:'風'})})")
            h.wait_for_function('g.order.length===6')
            h.tap('#lock')
            h.wait_for_function('g.lock')
            for j in range(6):
                h.locator('.card').nth(j).tap()
                h.wait_for_function(f'g.open.length==={j+1}')
            h.tap('#setup')
            h.tap('[data-count="2"]')
            h.fill('#custom','次のお題')
            guest.wait_for_function("g.plan?.custom==='次のお題'&&g.plan.count===2")
            assert guest.evaluate("g.topic==='すぐに配る'")
            guest.screenshot(path=str(OUT/'next.png'),full_page=True)
        assert not errors,errors
        for p in pages:p.context.close()
        print('PASS preview',size,flush=True)
