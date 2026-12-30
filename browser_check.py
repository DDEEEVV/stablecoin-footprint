from playwright.sync_api import sync_playwright
import sys,os
with sync_playwright() as pl:
 b=pl.chromium.launch(executable_path=os.getenv('CHROME_BIN'))
 p=b.new_page(viewport={'width':1420,'height':1120})
 p.set_default_timeout(6500)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('console',lambda m:print(m.text[:200]) if m.type=='error' else None)
 p.goto(sys.argv[1])
 p.wait_for_selector('#trend')
 local=bool(os.getenv('CAPTURE'))
 assert p.locator('#table tbody tr').count()==12
 p.evaluate('Promise.all(Array.from(document.images,i=>i.decode()))')
 if local:p.screenshot(path='preview.png',full_page=True)
 print(p.inner_text('.cards'))
 p.click('[data-measure=Change]')
 p.click('[data-star=USDC]')
 p.select_option('#band','25')
 p.reload()
 p.click('#starred')
 assert p.locator('#table tbody tr').count()==1
 assert p.input_value('#band')=='25'
 p.click('#table [data-coin=USDC]')
 p.click('[data-price="0.95"]')
 assert '500.00' in p.inner_text('#result')
 p.click('[data-detail=Supply]')
 p.click('#close')
 with p.expect_download() as data:p.click('#export')
 assert len(data.value.path().read_text().splitlines())==91
 p.click('#starred')
 p.click('nav button:nth-child(2)')
 p.click('[data-days="365"]')
 assert p.locator('.tiles').count()==12
 if local:p.screenshot(path='peg-monitor.png',full_page=True)
 p.select_option('#side0','USDC')
 assert p.input_value('#side1')=='USDT'
 with p.expect_download() as download:p.click('#pairExport')
 lines=download.value.path().read_text().splitlines()
 assert len(lines)==366 and 'USDC_gap_bp,USDT_gap_bp' in lines[0]
 p.click('[data-sort=worst]')
 p.fill('#search','usdt')
 assert p.locator('#table tbody tr').count()==1
 p.fill('#search','')
 p.click('nav button:last-child')
 p.click('[data-mode=USD]')
 assert 'Ethereum' in p.inner_text('#readout')
 p.set_viewport_size({'width':390,'height':844})
 for i in [3,2,1]:
  p.click(f'nav button:nth-child({i})')
  assert p.evaluate('document.body.scrollWidth<=innerWidth'),i
 assert not errors,errors
 print('Browser checks passed')
 b.close()
