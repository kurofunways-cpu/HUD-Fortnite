import os,sys,json,time,subprocess
from playwright.sync_api import sync_playwright
subprocess.run('npx esbuild test/prova/p.js --bundle --format=iife --outfile=test/prova/p.out.js --log-level=warning',shell=True,check=True)
V=json.loads(sys.argv[1]); W,H=(int(x) for x in (sys.argv[2] if len(sys.argv)>2 else '1280x592').split('x'))
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--allow-file-access-from-files'])
    g=b.new_context(viewport={'width':W,'height':H}).new_page(); g.on('console',lambda m:print(m.type,m.text[:600]) if m.type in('error','warning') and 'ReadPixels' not in m.text else None); g.on('pageerror',lambda e:print('ERRO',e))
    g.goto('file:///home/claude/jogo/test/prova/index.html?e='+os.environ.get('E','selva')); t=time.time()
    while time.time()-t<90 and not g.evaluate('window.pronto||window.erro'): time.sleep(.3)
    print(g.evaluate('window.erro||"ok"'),'%.1f s'%(time.time()-t))
    if len(sys.argv)>3: g.evaluate('v=>gente(...v)',json.loads(sys.argv[3]))
    if len(sys.argv)>4: g.evaluate(sys.argv[4])
    for i,v in enumerate(V): print(g.evaluate('v=>foto(...v)',v)); g.screenshot(path=f'/tmp/v{i}.png')
    b.close()
