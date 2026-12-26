# Atualiza versao.json (o arquivo que o botão Atualizar lê) para o Na-Tampa.apk que está na pasta. O endereço do online fica como estava.
import hashlib, json, re, subprocess
m = open('codigo/android/AndroidManifest.xml', encoding='utf-8').read(); v = json.load(open('versao.json', encoding='utf-8'))
js = "import{NOVAS,itens}from'./src/novas.js';import{TEXTOS}from'./src/textos.js';const add=itens(NOVAS[0].add,%s),fix=NOVAS[0].fix,textos={};for(const k of [...add,...fix])if(TEXTOS[k])textos[k]=TEXTOS[k];console.log(JSON.stringify({v:NOVAS[0].v,add,fix,textos}))" % ('true' if v['online'].get('servidor') else 'false')
n = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', js], cwd='codigo', text=True))
nome = re.search(r'versionName="([^"]+)"', m)[1]
if n['v'] != nome: raise SystemExit(f"As novidades são da {n['v']}, mas o aplicativo é {nome}.")
v.update(codigo=int(re.search(r'versionCode="(\d+)"', m)[1]), versao=nome, sha256=hashlib.sha256(open('Na-Tampa.apk', 'rb').read()).hexdigest(), novidades=' '.join(n['add'][:2] or n['fix'][:2]), notas=dict(add=n['add'], fix=n['fix']), textos=n['textos'])  # textos: as novidades nos outros idiomas, para quem ainda tem a versão anterior
json.dump(v, open('versao.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
