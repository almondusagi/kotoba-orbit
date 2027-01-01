"""Local two-player mobile check. Requires local Wrangler on 8792."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
OUT=Path('../preview-review')
OUT.mkdir(exist_ok=True)
def snap(p, name):
    p.wait_for_timeout(650)
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
    p.screenshot(path=str(OUT/(name+'.png')),full_page=True)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox'])
    h,p=[b.new_page(has_touch=True,is_mobile=True,viewport={'width':width,'height':844}) for width in (390,320)]
    for page in (h,p):
        page.set_default_timeout(10000)
        page.goto('http://localhost:8792/' if page==h else h.url)
        page.fill('#nick','そら' if page==h else 'うみ')
        page.tap('#create' if page==h else '#join')
        page.wait_for_selector('#copy')
    h.tap('#setup')
    h.tap('[data-count="3"]')
    h.fill('#custom','朝起きてうれしいこと')
    p.wait_for_function("g.plan?.custom==='朝起きてうれしいこと'")
    h.fill('#custom','朝起きてうれしいこと！')
    h.context.set_offline(True)
    h.wait_for_function('!ready')
    h.context.set_offline(False)
    h.wait_for_function('ready')
    assert h.input_value('#custom')=='朝起きてうれしいこと！'
    p.wait_for_function("g.plan?.custom==='朝起きてうれしいこと！'")
    print('PASS recovery of pending draft after reconnect')
    h.evaluate("""() => {
        const old=ws.onmessage;
        ws.onmessage=e=>setTimeout(()=>old(e),500);
        for(const k of [2,3]) document.querySelector('[data-count="'+k+'"]').click();
        document.querySelector('#deal').click();
    }""")
    for q in [h,p]:
        q.wait_for_function("g.round===1&&g.values.length===6")
    print('PASS immediate deal after rapid selection with delayed echo')
    v=h.evaluate('g.values')
    h.tap('[data-place="0"]')
    h.fill('#word','焼きたてのパン')
    h.tap('#submitWord')
    h.wait_for_function('g.order.includes(0)')
    snap(h,'visible')
    assert h.inner_text('.card .number')==str(v[0])
    h.tap('#privacy')
    assert h.locator('[data-number]').all_text_contents()==['✧']*4
    assert p.locator('.hand strong').all_text_contents()==[str(n) for n in p.evaluate('g.values') if n]
    snap(h,'hidden')
    p.tap('#privacy')
    snap(p,'hidden320')
    p.tap('[data-place="1"]')
    assert p.inner_text('#caption').endswith('✧')
    p.fill('#word','布団')
    snap(p,'hidden-dialog')
    p.tap('#dialogPrivacy')
    assert p.inner_text('#caption').endswith(str(p.evaluate('g.values[1]')))
    assert p.input_value('#word')=='布団'
    p.tap('#dialogPrivacy');p.tap('#submitWord')
    h.reload();h.wait_for_function('g?.order.length===2')
    assert h.evaluate('g.values')==v
    assert h.locator('[data-number]').all_text_contents()==['✧']*5
    for q in (h,p):
        q.evaluate("g.values.forEach((n,i)=>{if(n&&!g.order.includes(i))send('place',i,null,{word:'日差し'})})")
        q.wait_for_function('g.order.length>=4')
    h.wait_for_function('g.order.length===6')
    p.wait_for_function('g.order.length===6')
    p.tap('[data-id="0"]');p.tap('[data-id="3"]')
    h.wait_for_function('g.order[0]===1')
    h.tap('#lock');h.wait_for_function('g.lock')
    for i in range(6):
        h.tap(f'[data-id="{i}"]')
        for q in [h,p]:
            q.wait_for_function(f'g.open.includes({i})')
            assert q.inner_text(f'[data-id="{i}"] .number')==str(q.evaluate(f'g.values[{i}]'))
            assert all(s=='✧' for s in q.locator('.card:not(.face) .number').all_text_contents())
        if i==0:snap(h,'partial')
    h.tap('#setup')
    h.tap('[data-count="2"]')
    p.wait_for_function('g.plan?.count===2')
    h.tap('#deal')
    for q in [h,p]:
        q.wait_for_function('g.round===2')
        assert q.locator('[data-number]').all_text_contents()==['✧','✧']
        q.tap('#privacy')
        assert q.locator('.hand strong').all_text_contents()==[str(n) for n in q.evaluate('g.values') if n]
    print('PASS local preference, hand, board, dialog, reload, moves, public flips, next round')
