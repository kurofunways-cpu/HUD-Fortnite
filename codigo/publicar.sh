#!/bin/bash
# Copia o APK assinado e o código (sem chaves) para a ramificação do GitHub.
set -euo pipefail
cd "$(dirname "$0")"; D=${1:-/home/claude/natampa-pub}; NEWS=$2
mkdir -p $D/codigo $D/.github/workflows
rsync -a --delete --exclude arte --exclude 'chave.jks' --exclude 'senha.txt' --exclude build --exclude node_modules --exclude .wrangler --include '/test/anterior.apk' --include '/test/teste.apk' --exclude '*.apk' --exclude '*.idsig' --exclude 'test/*.png' --exclude 'p.out.js' --exclude __pycache__ ./ $D/codigo/
mkdir -p $D/codigo/arte && cp /home/claude/arte/*.py /home/claude/arte/*.mjs /home/claude/arte/*.c $D/codigo/arte/ && rm -f $D/codigo/arte/{g2,g3,p1,p2,p4,p5}.py
cp android/Na-Tampa.apk README.md $D/; cp testar.yml $D/.github/workflows/na-tampa.yml; cp testar-servidor.yml $D/.github/workflows/na-tampa-servidor.yml; rm -f $D/.github/workflows/testar.yml; rm -f $D/codigo/testar.yml $D/codigo/testar-servidor.yml $D/codigo/README.md
printf 'chave.jks\nsenha.txt\n*.idsig\nnode_modules/\n' > $D/.gitignore
python3 - "$D" "$NEWS" <<'P'
import sys,json,hashlib,re,subprocess,os
SRV=open('servidor/endereco.txt').read().strip() if os.path.exists('servidor/endereco.txt') else ''
notas=json.loads(subprocess.check_output(['node','--input-type=module','-e',"import{NOVAS,itens}from'./src/novas.js';console.log(JSON.stringify({add:itens(NOVAS[0].add,"+('true' if SRV else 'false')+"),fix:NOVAS[0].fix}))"],text=True))
d,n=sys.argv[1:]; m=open('android/AndroidManifest.xml').read()
json.dump({"codigo":int(re.search(r'versionCode="(\d+)"',m)[1]),"versao":re.search(r'versionName="([^"]+)"',m)[1],"apk":"Na-Tampa.apk","sha256":hashlib.sha256(open('android/Na-Tampa.apk','rb').read()).hexdigest(),"novidades":n,"notas":notas,"online":{"nome":"Server 1",**({"servidor":SRV} if SRV else {}),"sala":"natampa/3/servidor1","servidores":[{"url":"wss://broker.hivemq.com:8884/mqtt","ritmo":10},{"url":"wss://broker.emqx.io:8084/mqtt","ritmo":4}]}},open(d+'/versao.json','w'),ensure_ascii=False,indent=2)
P
