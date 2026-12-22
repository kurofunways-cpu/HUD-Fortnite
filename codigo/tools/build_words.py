"""Gera assets/data/words.txt: palavra|rank|IPA|como se fala|tradução (ordenado por palavra, ASCII)."""
import re,gzip,subprocess,sys,collections
import cmudict
from wordfreq import top_n_list
V={"AA":("ɑ","ó"),"AE":("æ","é"),"AH":("ʌ","â"),"AO":("ɔ","ó"),"AW":("aʊ","áu"),"AY":("aɪ","ái"),"EH":("ɛ","é"),"ER":("ɝ","êr"),"EY":("eɪ","êi"),"IH":("ɪ","i"),"IY":("i","i"),"OW":("oʊ","ôu"),"OY":("ɔɪ","ói"),"UH":("ʊ","u"),"UW":("u","u")}
C={"B":("b","b"),"CH":("tʃ","tch"),"D":("d","d"),"DH":("ð","dh"),"F":("f","f"),"G":("ɡ","g"),"HH":("h","h"),"JH":("dʒ","dj"),"K":("k","k"),"L":("l","l"),"M":("m","m"),"N":("n","n"),"NG":("ŋ","ng"),"P":("p","p"),"R":("ɹ","r"),"S":("s","s"),"SH":("ʃ","ch"),"T":("t","t"),"TH":("θ","th"),"V":("v","v"),"W":("w","u"),"Y":("j","i"),"Z":("z","z"),"ZH":("ʒ","j")}
ON=set("PR PL BR BL TR DR KR KL GR GL FR FL THR SHR SL SM SN SP ST SK SW TW DW KW GW THW HHW PY BY KY FY HHY MY VY SPR SPL STR SKR SKW SPY SKY".split())
def onset_ok(cs):
    return len(cs)==0 or (len(cs)==1 and cs[0]!="NG") or "".join(cs) in ON
def syl(ph):
    """divide em sílabas pelo princípio do ataque máximo"""
    vi=[i for i,p in enumerate(ph) if p[-1].isdigit()]
    if not vi: return [ph]
    cuts=[0]
    for a,b in zip(vi,vi[1:]):
        k=a+1
        while not onset_ok(ph[k:b]): k+=1
        # vogal curta tônica segura a consoante seguinte (soa mais natural em português)
        cuts.append(k)
    cuts.append(len(ph)); return [ph[x:y] for x,y in zip(cuts,cuts[1:])]
def stress(p): return p[-1] if p[-1].isdigit() else ""
def ipa(S):
    out=""
    many=len(S)>1
    for s in S:
        st=next((stress(p) for p in s if stress(p)),"")
        t=""
        for p in s:
            b=p.rstrip("012")
            if b in V:
                x=V[b][0]
                if b=="AH" and p[-1]=="0": x="ə"
                if b=="ER" and p[-1]=="0": x="ɚ"
                t+=x
            else: t+=C[b][0]
        out+=("ˈ" if st=="1" and many else "ˌ" if st=="2" else "")+t
    return out
PLAIN={"á":"a","é":"é","ó":"ó","ê":"ê","â":"â"}
def resp(S):
    """escrita aproximada para quem lê em português; sílaba forte em MAIÚSCULAS"""
    parts=[]
    allp=[p for s in S for p in s]; n=0
    for s in S:
        t=""; strong=False
        for i,p in enumerate(s):
            b=p.rstrip("012"); prev=allp[n-1].rstrip("012") if n else ""; nxt=allp[n+1].rstrip("012") if n+1<len(allp) else ""
            if b in V:
                x=V[b][1]; z=p[-1]
                if z=="1": strong=True
                if b=="AH" and z=="0": x="â"
                if b=="ER" and z=="0": x="êr"
                if b=="IY" and z!="0": x="ii"
                if b=="UW" and z!="0": x="uu"
                if b in("IH","EH","EY","IY","ER") and prev=="G" and i>0 and s[i-1]=="G": x="u"+x
                t+=x
            else:
                x=C[b][1]
                if b=="S" and n and prev in V and nxt in V: x="ss" if i==0 and False else "ss"
                if b=="R" and prev=="ER": x=""
                t+=x
            n+=1
        parts.append(t.upper() if strong and len(S)>1 else t)
    return "-".join(x for x in parts if x)
# tradução
raw=gzip.open("/tmp/a/fd/usr/share/dictd/freedict-eng-por.dict.dz","rt",encoding="utf8").read()
raw=raw[raw.index("\na /ə/")+1:]
tr=collections.defaultdict(list); cur=None
head=re.compile(r"^(\S.*?) /[^/]*/(?: <([^>]*)>)?\s*$|^([A-Za-z][A-Za-z' -]*?) <([a-z, ]+)>\s*$")
for l in raw.split("\n"):
    m=head.match(l)
    if m: cur=(m.group(1) or m.group(3)); continue
    l=l.strip()
    if not cur or not l or l.startswith(("Synonym","Note","see","See","\"")): continue
    if cur!=cur.lower() and cur!="I": continue
    l=re.sub(r"^\d+\.\s*","",l)
    tr[cur.lower()].append(l)
def trad(w):
    c=[]
    for l in tr.get(w,[]):
        for x in re.split(r"[;,]\s*(?![^(]*\))",l):
            x=x.strip(" .")
            if x and x not in c and len(x)<32 and "|" not in x and "<" not in x: c.append(x)
    return c
def bases(w):
    r=[]
    if w.endswith("n't"): return []
    for suf,reps in (("ies",["y"]),("ied",["y"]),("es",["","e"]),("s",[""]),("ed",["","e"]),("ing",["","e"]),("er",["","e"]),("est",["","e"]),("ly",[""]),("'s",[""])):
        if w.endswith(suf) and len(w)-len(suf)>=3:
            b=w[:-len(suf)]
            r+= [b+x for x in reps]
            if len(b)>3 and b[-1]==b[-2]: r.append(b[:-1])
    return r
IRR=dict(x.split(":") for x in "was:be were:be been:be is:be are:be am:be had:have has:have did:do done:do does:do went:go gone:go goes:go said:say told:tell thought:think knew:know known:know took:take taken:take gave:give given:give came:come saw:see seen:see got:get gotten:get made:make found:find felt:feel left:leave kept:keep began:begin begun:begin ran:run fell:fall fallen:fall fought:fight caught:catch taught:teach bought:buy brought:bring sought:seek heard:hear held:hold lost:lose met:meet paid:pay sent:send sat:sit slept:sleep spoke:speak spoken:speak stood:stand stole:steal stolen:steal struck:strike swore:swear sworn:swear threw:throw thrown:throw understood:understand woke:wake woken:wake won:win wore:wear worn:wear wrote:write written:write broke:break broken:break chose:choose chosen:choose drew:draw drawn:draw drank:drink drunk:drink drove:drive driven:drive ate:eat eaten:eat flew:fly flown:fly forgot:forget forgotten:forget froze:freeze frozen:freeze grew:grow grown:grow hid:hide hidden:hide led:lead rose:rise risen:rise sang:sing sung:sing sank:sink shook:shake shaken:shake shot:shoot sold:sell spent:spend swam:swim tore:tear torn:tear became:become men:man women:woman children:child teeth:tooth feet:foot knives:knife lives:life wives:wife wolves:wolf thieves:thief better:good best:good worse:bad worst:bad bled:bleed fed:feed meant:mean dealt:deal bound:bind built:build burnt:burn slain:slay slew:slay bitten:bite bit:bite blew:blow blown:blow bent:bend lent:lend hung:hang laid:lay lain:lie shone:shine shrank:shrink split:split spun:spin stuck:stick stung:sting swept:sweep swung:swing wept:weep wound:wound".split())
# complementos: palavras de manhwa/contrações que faltam ou ficam ruins no dicionário
FIX=dict(x.split("=") for x in """i=eu;you=você, vocês;he=ele;she=ela;it=ele, ela, isso;we=nós;they=eles, elas;me=me, mim;him=ele, o;her=ela, dela;them=eles, os;us=nós, nos;my=meu, minha;your=seu, sua;his=dele;their=deles;our=nosso;the=o, a, os, as;a=um, uma;an=um, uma;this=este, isto;that=aquele, aquilo, que;these=estes;those=aqueles;though=embora, porém;although=embora;through=através de;enough=suficiente, bastante;still=ainda;even=até, mesmo;already=já;would=(condicional) -ria;could=podia, poderia;should=deveria;might=talvez, poderia;must=deve, precisa;will=(futuro) vai;won't=não vai;can=pode, consegue;can't=não pode, não consegue;couldn't=não podia, não conseguia;don't=não (faz);doesn't=não (faz);didn't=não (fez);isn't=não é, não está;aren't=não são, não estão;wasn't=não era, não estava;weren't=não eram, não estavam;wouldn't=não (faria);shouldn't=não deveria;haven't=não tenho, não têm;hasn't=não tem;hadn't=não tinha;ain't=não é, não está (informal);i'm=eu sou, eu estou;i'll=eu vou;i've=eu tenho;i'd=eu iria, eu tinha;you're=você é, você está;you'll=você vai;you've=você tem;you'd=você iria, você tinha;he's=ele é, ele está;she's=ela é, ela está;it's=é, está;we're=nós somos, nós estamos;we'll=nós vamos;we've=nós temos;they're=eles são, eles estão;they'll=eles vão;they've=eles têm;that's=isso é;what's=o que é;who's=quem é;there's=há, tem;let's=vamos;dungeon=masmorra;guild=guilda;quest=missão;skill=habilidade;level=nível;hunter=caçador;demon=demônio;sword=espada;swordsman=espadachim;swordsmanship=esgrima;mana=mana, energia mágica;spell=feitiço;wizard=mago, feiticeiro;mage=mago;healer=curandeiro;knight=cavaleiro;duke=duque;duchess=duquesa;empress=imperatriz;emperor=imperador;throne=trono;heir=herdeiro;regression=regressão, volta no tempo;reincarnation=reencarnação;awakening=despertar;awakened=desperto;summon=invocar;summoned=invocado;summoner=invocador;undead=morto-vivo;necromancer=necromante;villainess=vilã;villain=vilão;hero=herói;gate=portão, portal;boss=chefe;dagger=adaga;blade=lâmina;shield=escudo;curse=maldição;cursed=amaldiçoado;revenge=vingança;betrayed=traído;bastard=desgraçado, bastardo;damn=droga, maldito;brat=pirralho;master=mestre;disciple=discípulo;clan=clã;sect=seita;cultivation=cultivo;monster=monstro;beast=fera;shadow=sombra;extraction=extração;stats=atributos;strength=força;agility=agilidade;stamina=resistência, fôlego;endurance=resistência;intelligence=inteligência;acquired=adquirido;acquire=adquirir;impossible=impossível;huh=hã?;hmm=hum;what=o que, qual;why=por que;who=quem;when=quando;where=onde;how=como;which=qual;because=porque;while=enquanto;until=até;without=sem;with=com;within=dentro de;against=contra;toward=em direção a;towards=em direção a;just=só, apenas, acabou de;really=realmente, mesmo;quite=bastante;quiet=quieto, silencioso;quietly=em silêncio;honestly=sinceramente;worry=preocupar-se;worried=preocupado;tomorrow=amanhã;yesterday=ontem;tonight=esta noite;gonna=vai (going to);wanna=quer (want to);gotta=tem que (got to);kinda=meio que;okay=tudo bem;ok=tudo bem;hey=ei;sir=senhor;ma'am=senhora;lord=senhor, lorde;lady=senhora, dama;majesty=majestade;highness=alteza;of=de;to=para, a;in=em;on=em, sobre;at=em, a;for=para, por;from=de;by=por;and=e;or=ou;but=mas;if=se;so=então, tão;not=não;no=não;yes=sim;as=como;be=ser, estar;do=fazer;have=ter;go=ir;get=pegar, conseguir, ficar;know=saber, conhecer;think=pensar, achar;say=dizer;tell=contar, dizer;see=ver;come=vir;want=querer;like=gostar, como;give=dar;take=pegar, levar;make=fazer;good=bom;bad=ruim, mau;well=bem;now=agora;then=então, depois;there=lá, ali;here=aqui;some=algum, uns;any=qualquer, algum;all=tudo, todos;more=mais;only=só, somente;also=também;too=também, demais;very=muito;never=nunca;always=sempre;again=de novo;back=de volta, costas;out=fora;up=para cima;down=para baixo;off=fora, desligado;over=sobre, acabado;about=sobre, cerca de;after=depois;before=antes;one=um;two=dois;three=três;lead=liderar, levar;mean=querer dizer, malvado;keep=manter, continuar;leave=partir, deixar;stay=ficar;wait=esperar;stop=parar;feel=sentir;look=olhar, parecer;find=encontrar;call=chamar, ligar;try=tentar;help=ajudar;need=precisar;let=deixar;lie=mentir, mentira, deitar;fight=lutar, luta;kill=matar;die=morrer;dead=morto;death=morte;life=vida;world=mundo;people=pessoas;person=pessoa;man=homem;woman=mulher;child=criança;boy=menino;girl=menina;father=pai;mother=mãe;brother=irmão;sister=irmã;friend=amigo;family=família;house=casa;power=poder;eyes=olhos;hand=mão;heart=coração;blood=sangue""".replace("\n","").split(";"))
FIX.update(x.split("=",1) for x in open("extra.txt",encoding="utf8").read().replace("\n",";").split(";") if "=" in x)
IRR.update({"lying":"lie","dying":"die","tied":"tie","ties":"tie","thrown":"throw","threw":"throw","tore":"tear","swore":"swear"})
PRON={"scythe":"S AY1 DH","was":"W AH1 Z","been":"B IH1 N","live":"L IH1 V","tear":"T IH1 R","tears":"T IH1 R Z","wound":"W UW1 N D","bow":"B AW1","lead":"L IY1 D","read":"R IY1 D"}
def main():
    cmu=cmudict.dict()
    rank={}
    for i,w in enumerate(top_n_list("en",120000)): rank.setdefault(w,i+1)
    words={w for w in cmu if re.fullmatch(r"[a-z]+('[a-z]+)?",w) and w in rank and rank[w]<=90000}
    words|={w for w in tr if re.fullmatch(r"[a-z]+",w) and w in cmu}|{w for w in FIX if w in cmu}
    words={w for w in words if len(w)>1 or w in("a","i")}
    rows=[]; nt=0
    known=lambda w:(FIX[w].split(", ") if w in FIX else trad(w))
    for w in sorted(words):
        ph=cmu[w][0]
        if w=="a": ph=["AH0"]
        if w=="the": ph=["DH","AH0"]
        if w in PRON: ph=PRON[w].split()
        S=syl(ph); t=known(w)[:3]
        if not t:
            for b in ([IRR[w]] if w in IRR else [])+bases(w):
                t=known(b)[:3]
                if t: t=[", ".join(t)+" (de “"+b+"”)"]; break
        if t: nt+=1
        rows.append(f"{w}|{rank.get(w,99999)}|{ipa(S)}|{resp(S)}|{', '.join(t)}")
    # extras de manhwa que não estão no CMU: (fonemas escritos à mão)
    EX={"saintess":"S EY1 N T AH0 S","villainess":"V IH1 L AH0 N AH0 S","necromancer":"N EH1 K R AH0 M AE2 N S ER0","swordsmanship":"S AO1 R D Z M AH0 N SH IH2 P","mana":"M AA1 N AH0","mage":"M EY1 JH","undead":"AH0 N D EH1 D","summoner":"S AH1 M AH0 N ER0","swordsman":"S AO1 R D Z M AH0 N","ain't":"EY1 N T","healer":"HH IY1 L ER0","wanna":"W AA1 N AH0","gotta":"G AA1 T AH0","kinda":"K AY1 N D AH0"}
    have={r.split("|")[0] for r in rows}
    for w,p in EX.items():
        if w not in have:
            S=syl(p.split()); rows.append(f"{w}|{rank.get(w,30000)}|{ipa(S)}|{resp(S)}|{FIX.get(w,'')}")
    rows.sort(key=lambda r:r.split("|")[0].encode())
    open("../assets/data/words.txt","w",encoding="utf8").write("\n".join(rows)+"\n")
    import os; print(len(rows),"palavras;",nt,"com tradução;",os.path.getsize("../assets/data/words.txt")//1024,"KB")
    d={r.split("|")[0]:r for r in rows}
    for w in sys.argv[1:]: print(d.get(w,w+" ???"))
main()
