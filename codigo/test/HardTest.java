package app.manhwavoz;
import java.nio.file.*; import java.util.*; import org.json.*;
/** Compara o texto que iria para a voz com o texto verdadeiro, balão por balão. */
public class HardTest {
  static List<String> w(String s){List<String> l=new ArrayList<>();for(String x:s.toLowerCase().replace("-"," ").split("[^a-z0-9']+"))if(!x.isEmpty())l.add(x);return l;}
  static int[] dist(List<String> a,List<String> b){int[][] D=new int[a.size()+1][b.size()+1];for(int i=0;i<=a.size();i++)D[i][0]=i;for(int j=0;j<=b.size();j++)D[0][j]=j;for(int i=1;i<=a.size();i++)for(int j=1;j<=b.size();j++)D[i][j]=Math.min(D[i-1][j-1]+(a.get(i-1).equals(b.get(j-1))?0:1),1+Math.min(D[i-1][j],D[i][j-1]));return new int[]{D[a.size()][b.size()],a.size()};}
  public static void main(String[] a) throws Exception {
    System.load("/tmp/s/lj/sherpa-onnx-v1.13.8-linux-x64-jni/lib/libonnxruntime.so"); System.load("/tmp/s/libocr.so"); boolean v=a.length>0&&a[0].equals("v");
    NativeOcr o=new NativeOcr(Files.readAllBytes(Paths.get("../assets/ocr/det.bin")),Files.readAllBytes(Paths.get("../assets/ocr/rec.bin")),2); Dict d=new Dict(Files.readAllBytes(Paths.get("../assets/data/words.txt")));
    byte[] all=Files.readAllBytes(Paths.get("/tmp/s/hard"+(a.length>1?a[1]:"")+".rgba")); int W=a.length>1?Integer.parseInt(a[1]):720,H=W*1600/720,F=W*H*4,err=0,tot=0,bad=0,n=0,extra=0; long ms=0; JSONArray T=new JSONArray(new String(Files.readAllBytes(Paths.get("hard.json"))));
    for(int i=0;i<all.length/F;i++){ String j=o.read(Arrays.copyOfRange(all,i*F,(i+1)*F),W,H,null); ms+=o.detMs+o.recMs; Page p=Page.parse(j,W,H,d); JSONArray t=T.getJSONArray(i);
      for(int k=0;k<t.length();k++){ String want=t.getJSONArray(k).getString(0); float y0=(52+k*182)*2-20,y1=y0+182*2; StringBuilder s=new StringBuilder(); int blocks=0; for(Page.Block b:p.blocks){float m=(b.y0+b.y1)/2*720/W; if(m>=y0&&m<y1&&Narrator.worth(b)){s.append(b.speech()).append(' ');blocks++;}}
        int[] r=dist(w(want),w(s.toString())); err+=r[0];tot+=r[1];n++; if(blocks>1)extra++; if(r[0]>0||blocks>1){bad++; if(v)System.out.println(r[0]+" ["+blocks+"] "+t.getJSONArray(k).getString(1)+" "+t.getJSONArray(k).getInt(2)+" | "+want+" => "+s);} } }
    System.out.println("erros "+err+"/"+tot+" palavras, falas com problema "+bad+"/"+n+", balões partidos "+extra+", "+ms/(all.length/F)+" ms por tela"); o.close(); } }
