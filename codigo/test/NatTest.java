package app.manhwavoz;
import java.nio.file.*; import java.util.*; import org.json.*;
public class NatTest { public static void main(String[] a) throws Exception {
  System.load("/tmp/s/lj/sherpa-onnx-v1.13.8-linux-x64-jni/lib/libonnxruntime.so"); System.load("/tmp/s/libocr.so");
  NativeOcr o=new NativeOcr(Files.readAllBytes(Paths.get("../assets/ocr/det.bin")),Files.readAllBytes(Paths.get("../assets/ocr/rec.bin")),2);
  JSONArray truth=new JSONArray(new String(Files.readAllBytes(Paths.get("truth.json")))); int ok=0,tot=0;
  for(int rep=0;rep<3;rep++) for(int i=0;i<3;i++){ String j=o.read(Files.readAllBytes(Paths.get("/tmp/s/p"+i+".rgba")),720,1600,null);
    List<String> got=new ArrayList<>(); JSONArray L=new JSONObject(j).getJSONArray("lines"); for(int k=0;k<L.length();k++) got.addAll(Arrays.asList(L.getJSONObject(k).getString("t").toLowerCase().split("[^a-z']+")));
    List<String> miss=new ArrayList<>(); for(int k=0;k<truth.getJSONArray(i).length();k++) for(String w:truth.getJSONArray(i).getString(k).toLowerCase().split("[^a-z']+")) if(!w.isEmpty()){tot++; if(got.remove(w))ok++; else miss.add(w);}
    System.out.println(i+" det "+o.detMs+"ms rec "+o.recMs+"ms linhas "+L.length()+" reuso "+o.hits+" faltou "+miss);
  } System.out.println("ACC "+ok+"/"+tot);
  final Dict d=new Dict(Files.readAllBytes(Paths.get("../assets/data/words.txt"))); byte[] all=Files.readAllBytes(Paths.get("/tmp/s/scroll.rgba")); int F=720*1600*4; final long[] t0={0}; final List<String> log=new ArrayList<>(); final int[] cur={-1};
  final Narrator nr=new Narrator(new Narrator.Out(){public void speak(int i,String t){cur[0]=i;log.add(t);System.out.println("   voz pedida "+(System.nanoTime()-t0[0])/1000000+" ms depois do quadro: "+t);}public void silence(){}public void idle(){}});
  for(int i=0;i<all.length/F;i++){ byte[] f=Arrays.copyOfRange(all,i*F,(i+1)*F); final long now=i*2500L; t0[0]=System.nanoTime();
    String j=o.read(f,720,1600,new NativeOcr.Early(){public boolean wanted(){return nr.quiet();}public void page(String s){try{nr.feed(Page.parse(s,720,1600,d).blocks,54,1370,now);}catch(Exception e){e.printStackTrace();}}});
    nr.feed(Page.parse(j,720,1600,d).blocks,54,1370,now); System.out.println("quadro "+i+" "+(o.detMs+o.recMs)+" ms, linhas novas lidas "+(new JSONObject(j).getJSONArray("lines").length()-o.hits));
    for(int k=0;k<20&&cur[0]>=0;k++){int c=cur[0];cur[0]=-1;nr.done(c,now+100*k);} }
  System.out.println("falas "+log.size()+" "+log); o.close(); } }
