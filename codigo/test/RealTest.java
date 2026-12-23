package app.manhwavoz;
import java.nio.file.*; import java.util.*; import org.json.*;
/** Rola a tira realista, registra tudo que seria falado e compara com o texto verdadeiro. */
public class RealTest {
  static List<String> w(String s){return HardTest.w(s);}
  public static void main(String[] a) throws Exception {
    System.load("/tmp/s/lj/sherpa-onnx-v1.13.8-linux-x64-jni/lib/libonnxruntime.so"); System.load("/tmp/s/libocr.so"); String name=a[0]; long step=Long.parseLong(a[1]);
    NativeOcr o=new NativeOcr(Files.readAllBytes(Paths.get("../assets/ocr/det.bin")),Files.readAllBytes(Paths.get("../assets/ocr/rec.bin")),2); Dict d=new Dict(Files.readAllBytes(Paths.get("../assets/data/words.txt")));
    boolean strict=a.length>2&&a[2].equals("tela"); int T0=48,B0=1370;
    Path cache=Paths.get("/tmp/s/real_"+name+".v5"); List<String> js=new ArrayList<>(); List<Integer> dys=new ArrayList<>();
    if(Files.exists(cache)) for(String l:Files.readAllLines(cache)){dys.add(Integer.parseInt(l.split("\t",2)[0]));js.add(l.split("\t",2)[1]);}
    else { byte[] all=Files.readAllBytes(Paths.get("/tmp/s/real_"+name+".rgba")); int F=720*1600*4; int[] last=null; List<String> out=new ArrayList<>(); long ms=0,sc=0; for(int i=0;i<all.length/F;i++){ byte[] f=Arrays.copyOfRange(all,i*F,(i+1)*F); int[] r=new int[1600]; int c=0; for(int x=18;x<702;x+=15)c++; for(int y=0;y<1600;y++){int q=0;for(int x=18,k=(y*720+18)*4+1;x<702;x+=15,k+=60)q+=f[k]&255;r[y]=q;} long t=System.nanoTime(); int dy=Scroll.between(last,r,T0,B0,c); sc+=System.nanoTime()-t; last=r; dys.add(dy); js.add(o.read(f,720,1600,null)); ms+=o.detMs+o.recMs; out.add(dy+"\t"+js.get(i)); } Files.write(cache,out); System.out.println("rolagem medida "+dys+"\nleitura "+ms/js.size()+" ms por quadro, rolagem "+sc/js.size()/1000+" us"); }
    final List<String> said=new ArrayList<>(); final long[] now={0},free={0}; final ArrayDeque<long[]> q=new ArrayDeque<>(); final Set<String> cutTexts=new HashSet<>(); final Map<Integer,String> txt=new HashMap<>(); final int[] cuts={0};
    Narrator n=new Narrator(new Narrator.Out(){public void speak(int i,String t){long st=Math.max(free[0],now[0]);free[0]=st+300+t.length()*60L;q.add(new long[]{i,free[0]});said.add(t);txt.put(i,t);}
      public void cancel(int i){cuts[0]++;boolean first=!q.isEmpty()&&q.peek()[0]==i; for(Iterator<long[]> it=q.iterator();it.hasNext();)if(it.next()[0]==i)it.remove(); free[0]=now[0]; for(long[] e:q){free[0]+=300+txt.get((int)e[0]).length()*60L;e[1]=free[0];} cutTexts.add(txt.get(i));} public void silence(){}public void idle(){}});
    n.setStrict(strict);
    for(int i=0;i<js.size();i++){ long t1=now[0]+step; int dy=dys.get(i); boolean placed=dy!=Scroll.LOST; if(placed)n.move(dy,now[0]); n.feed(Page.parse(js.get(i),720,1600,d,T0,B0).blocks,T0,B0,placed,now[0]); while(!q.isEmpty()&&q.peek()[1]<=t1){long[] e=q.poll();now[0]=Math.max(now[0],e[1]);n.done((int)e[0],now[0]);} now[0]=t1; }
    if(strict)System.out.println("interrompidas "+cuts[0]+" "+cutTexts);
    JSONArray T=new JSONObject(new String(Files.readAllBytes(Paths.get("real.json")))).getJSONArray("truth"); List<String> want=new ArrayList<>(); for(int i=0;i<T.length();i++)for(int k=0;k<T.getJSONArray(i).length();k++)want.add(T.getJSONArray(i).getString(k));
    int perfect=0,missing=0; Set<Integer> used=new HashSet<>(); StringBuilder rep=new StringBuilder();
    for(String t:want){int best=99,bi=-1;for(int i=0;i<said.size();i++){int x=HardTest.dist(w(t),w(said.get(i)))[0];if(x<best){best=x;bi=i;}} if(best==0){perfect++;used.add(bi);}else if(best<w(t).size()*0.6){used.add(bi);rep.append("  ~ "+t+"  =>  "+said.get(bi)+"\n");}else{missing++;rep.append("  X faltou: "+t+"\n");}}
    int junk=0; for(int i=0;i<said.size();i++)if(!used.contains(i)){junk++;rep.append("  + a mais: "+said.get(i)+"\n");}
    System.out.println(name+": perfeitas "+perfect+"/"+want.size()+", faltaram "+missing+", a mais/pedaços "+junk); System.out.print(rep); o.close(); } }
