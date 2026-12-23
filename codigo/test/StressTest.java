package app.manhwavoz;
import java.nio.file.*; import java.util.*; import org.json.*;
/** Leitura simulada de verdade: rola, para, volta um pouco; o leitor às vezes perde a última linha, junta ou separa balões, e a rolagem às vezes se perde. Conta palavra por palavra o que foi OUVIDO. */
public class StressTest {
  static class L{float x0,y0,x1,y1;String[] w;int[] id;} static class B{List<L> l=new ArrayList<>();int first,last;String t;}
  static Random r; static int SEED,DBG=-1; static final int T0=48,B0=1370;
  static class Job{int id;String t;long at;int[] s,e;long[] end;int[] truth;}
  public static void main(String[] a) throws Exception {
    Dict d=new Dict(Files.readAllBytes(Paths.get("../assets/data/words.txt"))); String src=new String(Files.readAllBytes(Paths.get("hard.py"))); String[] S=src.split("S=\"\"\"")[1].split("\"\"\"")[0].split("\\|");
    boolean strict=!(a.length>0&&a[0].equals("livre")); int rep=0,lastMiss=0,balloons=0,heard=0,never=0,total=0; Map<String,Integer> ex=new LinkedHashMap<>();
    if(a.length>1)DBG=Integer.parseInt(a[1]); for(int seed=0;seed<30;seed++){ SEED=seed;  r=new Random(seed); List<B> P=new ArrayList<>(); List<String> words=new ArrayList<>(); float y=120;
      List<String> sh=new ArrayList<>(Arrays.asList(S)); Collections.shuffle(sh,r); sh=sh.subList(0,26); for(int k=3;k<sh.size();k+=6)sh.add(k,new String[]{"WHAT?!","NO!","HUH?","WAIT..."}[r.nextInt(4)]);
      for(String t:sh){B b=new B();b.t=t;b.first=words.size();float cx=200+r.nextInt(320),h=34;String[] w=t.split(" ");int i=0;while(i<w.length){L l=new L();StringBuilder s=new StringBuilder();List<String> ws=new ArrayList<>();while(i<w.length&&(s.length()==0||s.length()+w[i].length()<15)){if(s.length()>0)s.append(' ');s.append(w[i]);ws.add(w[i++]);}float wd=s.length()*14;l.x0=cx-wd/2;l.x1=cx+wd/2;l.y0=y;l.y1=y+h;l.w=ws.toArray(new String[0]);l.id=new int[l.w.length];for(int k=0;k<l.w.length;k++){l.id[k]=words.size();words.add(l.w[k]);}b.l.add(l);y+=h-2;}b.last=words.size()-1;P.add(b);y+=r.nextInt(5)==0?16:60+r.nextInt(260);}
      final int N=words.size(); final int[] ouv=new int[N]; final long[] now={0}; final List<Job> q=new ArrayList<>(); final float[] pos={0}; final List<B> PP=P; final List<String> WW=words; final int[] cuts={0};
      final Map<Integer,String> txt=new HashMap<>();
      final Narrator n=new Narrator(new Narrator.Out(){ public void speak(int id,String t){if(SEED==DBG)System.out.println("   "+now[0]+" fala "+id+": "+t);Job j=new Job();j.id=id;j.t=t;q.add(j);} public void cancel(int id){if(SEED==DBG)System.out.println("   "+now[0]+" corta "+id);cuts[0]++;for(Iterator<Job> it=q.iterator();it.hasNext();)if(it.next().id==id)it.remove();} public void silence(){q.clear();} public void idle(){} });
      n.setStrict(strict); java.lang.reflect.Method pr=null; try{pr=Narrator.class.getDeclaredMethod("progress",int.class,int.class);}catch(NoSuchMethodException e){}
      float maxS=y-900,target=0; long nextMove=0,ocrAt=0,resAt=-1; float ocrS=0; List<Page.Block> res=null; boolean fed=false,lost=false,placed=true; float sent=0; int[] ptr={-1}; float lastS=0;
      Job cur=null; int wi=0; long wend=0; long stop=0; int pointer=0;
      for(now[0]=0;now[0]<600000;now[0]+=50){ long t=now[0];
        if(t>=nextMove){ float step=r.nextInt(8)==0?-(100+r.nextInt(250)):180+r.nextInt(330); target=Math.max(0,Math.min(maxS,target+step)); nextMove=t+1800+r.nextInt(2600); if(pos[0]>=maxS-1&&stop==0)stop=t+9000; }
        if(stop>0&&t>stop)break;
        float before=pos[0]; pos[0]+=Math.max(-70,Math.min(70,target-pos[0])); float dy=Math.round(before)-Math.round(pos[0]); if(dy!=0)n.move(dy,t);
        if(r.nextInt(400)==0){placed=false;lost=true;} // a medida da rolagem se perdeu (imagem carregando, anúncio)
        if(resAt<0&&t>=ocrAt){ ocrS=Math.round(pos[0]); JSONArray lines=new JSONArray(); for(B b:P){ for(int k=0;k<b.l.size();k++){L l=b.l.get(k); float y0=l.y0-ocrS,y1=l.y1-ocrS; if(y1<T0||y0>B0)continue; if(r.nextInt(100)<(k==b.l.size()-1&&k>0?9:2))continue; JSONArray ws=new JSONArray(); float x=l.x0; for(String w:l.w){ String v=w; if(r.nextInt(100)<2&&w.length()>3)v=w.substring(0,1)+w.substring(2); ws.put(new JSONObject().put("t",v).put("p",0.95).put("x0",x+r.nextInt(5)-2).put("x1",x+w.length()*14+r.nextInt(5)-2)); x+=(w.length()+1)*14; } lines.put(new JSONObject().put("b",new JSONArray().put(l.x0+r.nextInt(7)-3).put(y0+r.nextInt(5)-2+(r.nextInt(40)==0?7:0)).put(l.x1+r.nextInt(7)-3).put(y1+r.nextInt(5)-2)).put("w",ws)); } }
          Page p=Page.parse(new JSONObject().put("lines",lines).toString(),720,1600,d,T0,B0); res=p.blocks; resAt=t+350; sent=ocrS; }
        if(resAt>=0&&t>=resAt){ float dd=sent-Math.round(pos[0]); for(Page.Block b:res){b.y0+=dd;b.y1+=dd;shiftWords(b,dd);} n.feed(res,T0,B0,placed,t); placed=true; resAt=-1; ocrAt=t+120; }
        // voz
        if(cur!=null&&!q.contains(cur))cur=null; if(cur==null&&!q.isEmpty()){cur=q.get(0);cur.at=t+(txt.isEmpty()?300:120);txt.put(0,"");wi=0;String s=cur.t;List<int[]> w=new ArrayList<>();for(int i=0;i<s.length();){while(i<s.length()&&s.charAt(i)==' ')i++;int b=i;while(i<s.length()&&s.charAt(i)!=' ')i++;if(i>b)w.add(new int[]{b,i});}cur.s=new int[w.size()];cur.e=new int[w.size()];cur.end=new long[w.size()];long z=cur.at;for(int i=0;i<w.size();i++){cur.s[i]=w.get(i)[0];cur.e[i]=w.get(i)[1];z+=60+(w.get(i)[1]-w.get(i)[0])*58;cur.end[i]=z;}
          // descobre a quais palavras verdadeiras esta fala corresponde (perto da tela atual)
          cur.truth=align(cur,WW,PP,pos[0]); }
        if(cur!=null){ while(wi<cur.s.length&&t>=cur.end[wi]){ if(cur.truth[wi]>=0)ouv[cur.truth[wi]]++; if(pr!=null)pr.invoke(n,cur.id,cur.e[wi]); wi++; } if(wi>=cur.s.length){int id=cur.id;q.remove(cur);cur=null;n.done(id,t);} }
      }
      StringBuilder R=new StringBuilder(); for(B b:P){ int c=0; for(int i=b.first;i<=b.last;i++){total++;if(ouv[i]>0){c++;heard++;}if(ouv[i]>1){rep+=ouv[i]-1;R.append(WW.get(i)).append(ouv[i]>2?"x"+ouv[i]:"").append(' ');}} if(R.length()>0){ex.merge(seed+" repetiu ["+R.toString().trim()+"] em: "+b.t,1,Integer::sum);R.setLength(0);} if(c>0){balloons++; if(ouv[b.last]==0){lastMiss++;ex.merge(seed+" sem o fim: "+b.t,1,Integer::sum);} } else never++; }
    }
    System.out.println((strict?"só na tela: ":"livre: ")+"balões ouvidos "+balloons+", pulados inteiros "+never+" | palavras repetidas "+rep+" de "+heard+" | balões sem a última palavra "+lastMiss); int k=0; for(String e:ex.keySet())if(k++<(a.length>1?200:0))System.out.println("   "+e);
  }
  static void shiftWords(Page.Block b,float dd){ for(Page.Word w:b.ws){w.y0+=dd;w.y1+=dd;} }
  static String c(String s){return Dict.clean(s);}
  /** Alinha a fala com o trecho da página mais parecido entre os balões próximos. */
  static int[] align(Job j,List<String> W,List<B> P,float pos){ int n=j.s.length; int[] best=new int[n]; Arrays.fill(best,-1); int bs=0; String[] w=new String[n]; for(int i=0;i<n;i++)w[i]=c(j.t.substring(j.s[i],j.e[i]));
    for(int bi=0;bi<P.size();bi++){B b=P.get(bi); float y=b.l.get(0).y0-pos; if(y>1700||y<-900)continue; int hi=Math.min(W.size(),b.last+1+(bi+1<P.size()?P.get(bi+1).last-b.last:0)); for(int o=b.first;o<=b.last;o++){int[] t=new int[n];Arrays.fill(t,-1);int p=o,sc=0;for(int i=0;i<n&&p<hi;i++){int f=-1;for(int k=p;k<Math.min(hi,p+4);k++)if(near(w[i],c(W.get(k)))){f=k;break;}if(f>=0){t[i]=f;p=f+1;sc++;}}if(sc>bs){bs=sc;best=t;}}} return best; }
  static boolean near(String a,String b){ if(a.equals(b))return true; if(a.length()<3||Math.abs(a.length()-b.length())>1)return false; int d=0,i=0,k=0; while(i<a.length()&&k<b.length()){if(a.charAt(i)==b.charAt(k)){i++;k++;}else{d++;if(a.length()<b.length())k++;else if(a.length()>b.length())i++;else{i++;k++;}}} return d+(a.length()-i)+(b.length()-k)<=1; }
}
