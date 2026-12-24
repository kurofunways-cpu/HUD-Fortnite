#!/bin/bash
# Copia o APK assinado e o código (sem chaves) para a ramificação do GitHub.
set -euo pipefail
cd "$(dirname "$0")"; D=${1:-/home/claude/kuro-pub}; NEWS=$2
mkdir -p $D/codigo $D/.github/workflows
rsync -a --delete --exclude chave.jks --exclude senha.txt --exclude build --exclude terceiros --exclude node_modules --include '/test/cobaias/apk/*.apk' --exclude '*.apk' --exclude '*.idsig' --exclude 'test/out*' --exclude 'test/*.png' ./ $D/codigo/
cp Kuro.apk $D/Kuro.apk; cp README.md $D/README.md; cp testar.yml testar-janela.yml $D/.github/workflows/
printf 'chave.jks\nsenha.txt\n*.idsig\n' > $D/.gitignore
python3 - "$D" "$NEWS" <<'P'
import sys,json,hashlib,re
d,n=sys.argv[1:]; m=open('AndroidManifest.xml').read()
json.dump({"codigo":int(re.search(r'versionCode="(\d+)"',m)[1]),"versao":re.search(r'versionName="([^"]+)"',m)[1],"apk":"Kuro.apk","sha256":hashlib.sha256(open('Kuro.apk','rb').read()).hexdigest(),"novidades":n},open(d+'/versao.json','w'),ensure_ascii=False,indent=2)
P
