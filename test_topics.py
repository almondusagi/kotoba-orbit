"""Local Wrangler only. Use fresh rooms and isolated mobile profiles."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright

out = Path('../review-final')
out.mkdir(exist_ok=True)
sources = Path('TOPICS.md').read_text()
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox'])
    h,p = [b.new_page(is_mobile=True,has_touch=True,viewport={'width':w,'height':844}) for w in (390,320)]
    for q in [h,p]:
        q.goto('http://localhost:8792/' if q==h else h.url)
        q.fill('#nick','ひかり' if q==h else 'そら')
        q.tap('#create' if q==h else '#join')
        q.wait_for_selector('#copy')
    h.tap('#setup')
    groups=h.evaluate('topicGroups')
    assert sum(map(len,groups.values()))==len(set(h.evaluate('topics')))==48
    for group, rows in groups.items():
        h.select_option('#category',label=group)
        for name, low, high in rows:
            assert f'|{group}|{name}|{low} → {high}|[' in sources
            h.select_option('#topicList',label=name)
            p.wait_for_function('s=>g.plan?.selected===s',arg=name)
            assert f'1 {low}　→　100 {high}' in p.locator('.preview').text_content()
            assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
        old=h.input_value('#topicList')
        h.tap('#random')
        chosen=h.input_value('#topicList')
        assert chosen!=old and chosen in [r[0] for r in rows]
        p.wait_for_function('s=>g.plan.random&&g.plan.selected===s',arg=chosen)
    print('PASS 48 topic mappings, scales, category random, 320px guest')
    h.evaluate("""send('plan',null,null,{selected:'旧版で選んだ題',category:'旧版',custom:'',random:true})""")
    p.wait_for_function("g.plan?.category==='旧版'")
    h.reload()
    h.wait_for_selector('#custom')
    assert h.input_value('#custom')=='旧版で選んだ題'
    p.wait_for_function("g.plan?.custom==='旧版で選んだ題'")
    assert '旧版' not in h.inner_text('#topicList')
    print('PASS legacy pending selection restored as custom only')
    h.select_option('#category',label='感覚と印象')
    h.select_option('#topicList',label='生き物の大きさ')
    p.wait_for_function("g.plan?.selected==='生き物の大きさ'")
    for q,label in [(h,'host390'),(p,'guest320')]:
        q.screenshot(path=str(out/(label+'.png')),full_page=True)
    h.tap('#deal')
    p.wait_for_selector('[data-place]')
    p.reload()
    p.wait_for_selector('[data-place]')
    assert p.evaluate("g.topic==='生き物の大きさ'")
    assert '1 小さい　→　100 大きい' in p.locator('body').text_content()
    p.screenshot(path=str(out/'play320.png'),full_page=True)
    print('PASS deal, active round reload and scale')
