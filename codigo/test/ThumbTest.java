package app.manhwavoz;
import java.nio.file.*; import java.util.*; import org.json.*;
/** Mede a diferença entre miniaturas de linhas iguais e diferentes, para escolher o limite de reaproveitamento. */
public class ThumbTest { public static void main(String[] a) throws Exception {
  System.load("/tmp/s/lj/sherpa-onnx-v1.13.8-linux-x64-jni/lib/libonnxruntime.so"); System.load("/tmp/s/libocr.so");
  byte[] all=Files.readAllBytes(Paths.get("/tmp/s/scroll.rgba")); int F=720*1600*4; List<Object[]> L=new ArrayList<>();
  java.lang.reflect.Method th=NativeOcr.class.getDeclaredMethod("thumb",byte[].class,int.class,int.class,int.class,int.class,int.class); th.setAccessible(true);
  for(int i=0;i<all.length/F;i++){ byte[] f=Arrays.copyOfRange(all,i*F,(i+1)*F); NativeOcr o=new NativeOcr(Files.readAllBytes(Paths.get("../assets/ocr/det.bin")),Files.readAllBytes(Paths.get("../assets/ocr/rec.bin")),2);
    JSONArray l=new JSONObject(o.read(f,720,1600,null)).getJSONArray("lines"); for(int k=0;k<l.length();k++){JSONObject q=l.getJSONObject(k);JSONArray b=q.getJSONArray("b");int[] r={b.getInt(0),b.getInt(1),b.getInt(2),b.getInt(3)};L.add(new Object[]{i,q.getString("t"),r,th.invoke(null,f,720,r[0],r[1],r[2],r[3])});} o.close(); }
  List<Float> same=new ArrayList<>(),diff=new ArrayList<>(); int sw=0,sh=0;
  for(int i=0;i<L.size();i++)for(int j=i+1;j<L.size();j++){ int[] p=(int[])L.get(i)[2],q=(int[])L.get(j)[2]; int dw=Math.abs((p[2]-p[0])-(q[2]-q[0])),dh=Math.abs((p[3]-p[1])-(q[3]-q[1])); boolean eq=L.get(i)[1].equals(L.get(j)[1]); if(eq&&Math.abs(p[0]-q[0])<15){sw=Math.max(sw,dw);sh=Math.max(sh,dh);} if(dw>10||dh>6)continue;
    float[] x=(float[])L.get(i)[3],y=(float[])L.get(j)[3]; float s=0; for(int k=0;k<x.length;k++)s+=Math.abs(x[k]-y[k]); s/=x.length; (eq?same:diff).add(s); }
  Collections.sort(same); Collections.sort(diff); System.out.println("iguais "+same.size()+" p50 "+same.get(same.size()/2)+" p90 "+same.get(same.size()*9/10)+" max "+same.get(same.size()-1)+" | diferentes "+diff.size()+" min "+diff.subList(0,Math.min(8,diff.size()))+" | variação da caixa "+sw+"x"+sh); } }
