package app.manhwavoz;
import java.io.*; import java.nio.file.*; import java.util.*; import java.util.concurrent.*;
/** Testa a voz com um alto-falante simulado, que consome o som em tempo real. */
public class VoiceTest {
  static long first; static ByteArrayOutputStream rec=new ByteArrayOutputStream();
  static class Fake implements NeuralVoice.Sink { double q; long last=System.nanoTime(); final int cap,rate; Fake(int r){rate=r;cap=r/8;} void run(){long n=System.nanoTime();q=Math.max(0,q-(n-last)/1e9*rate);last=n;}
    public int buffer(){return cap;} public void restart(){run();q=0;} public void cut(){q=0;} public void close(){}
    public void write(short[] d,int o,int n){int left=n;while(left>0){run();int k=(int)Math.min(left,cap-q);if(k>0){q+=k;left-=k;}if(left>0)try{Thread.sleep(4);}catch(InterruptedException e){return;}} boolean s=false;for(int i=o;i<o+n;i++){if(Math.abs(d[i])>500)s=true;rec.write(d[i]);rec.write(d[i]>>8);}if(s&&first==0)first=System.nanoTime();} }
  public static void main(String[] a) throws Exception {
    String L="/tmp/s/lj/sherpa-onnx-v1.13.8-linux-x64-jni/lib/"; System.load(L+"libonnxruntime.so"); System.load(L+"libsherpa-onnx-jni.so");
    File dir=new File("/tmp/s/pack"),part=new File("/tmp/s/sup.tbz"); VoicePack.Progress pr=new VoicePack.Progress(){int l=-1;public void at(int p){if(p/20!=l){l=p/20;System.out.print(p+"% ");}}public boolean cancelled(){return false;}};
    if(!VoicePack.ready(dir)){long t=System.nanoTime();VoicePack.fetch(VoicePack.URL,part,VoicePack.SIZE,pr);System.out.println("baixar "+(System.nanoTime()-t)/1000000+" ms");t=System.nanoTime();VoicePack.unpack(part,dir,pr);System.out.println("descompactar "+(System.nanoTime()-t)/1000000+" ms, pronta "+VoicePack.ready(dir));}
    final Dict d=new Dict(Files.readAllBytes(Paths.get("../assets/data/words.txt"))); long t=System.nanoTime(); Synth s=new Synth(dir,2); s.sid=4; s.make("Hello.",1); System.out.println("abrir+aquecer "+(System.nanoTime()-t)/1000000+" ms, "+s.rate+" Hz");
    final Map<String,CountDownLatch> done=new ConcurrentHashMap<>(); final Map<String,String> tx=new ConcurrentHashMap<>(); final StringBuffer words=new StringBuffer(); final long[] end={0};
    NeuralVoice n=new NeuralVoice(s,d,new Fake(s.rate),new NeuralVoice.Events(){public void done(String id){end[0]=System.nanoTime();CountDownLatch c=done.get(id);if(c!=null)c.countDown();}public void word(String id,int x,int y){words.append(tx.get(id),x,y).append('|');}public void error(String w,Throwable e){System.out.println("ERRO "+w+" "+e);}});
    String[] T={"it's impossible... even the guild master couldn't survive that.","I thought the dungeon was already cleared...","what?!","you will regret those words, boy. I promise you that.","I'm an S rank hunter."};
    for(int i=0;i<T.length;i++){tx.put(""+i,T[i]);done.put(""+i,new CountDownLatch(1));}
    long q=System.nanoTime(); first=0; n.speak("0",T[0],1f,false); n.speak("1",T[1],1f,false);
    for(int i=0;i<T.length;i++){boolean ok=done.get(""+i).await(25,TimeUnit.SECONDS);long f=first;long e=end[0];System.out.println("  balão "+i+": "+(i==0?"1o som em ":"pausa desde o anterior ")+(f-q)/1000000+" ms "+(ok?"":"TRAVOU ")+words);words.setLength(0);first=0;q=e;if(i+2<T.length)n.speak(""+(i+2),T[i+2],1f,false);if(i+1<T.length){while(first==0&&System.nanoTime()-e<15e9)Thread.sleep(2);}}
    try(FileOutputStream o=new FileOutputStream("/tmp/s/app.pcm")){o.write(rec.toByteArray());}
    tx.put("x",T[0]);tx.put("y","sword");done.put("x",new CountDownLatch(1));done.put("y",new CountDownLatch(1));n.speak("x",T[0],1f,false);Thread.sleep(900);first=0;q=System.nanoTime();n.speak("y","sword",0.7f,true);System.out.println("  interrompeu "+done.get("x").await(3,TimeUnit.SECONDS)+", falou a palavra "+done.get("y").await(5,TimeUnit.SECONDS)+", 1o som "+(first-q)/1000000+" ms");
    // balão some no meio: corta este e o próximo entra na hora
    tx.put("p",T[0]);tx.put("r",T[3]);done.put("p",new CountDownLatch(1));done.put("r",new CountDownLatch(1));words.setLength(0);n.speak("p",T[0],1f,false);n.speak("r",T[3],1f,false);Thread.sleep(1800);q=System.nanoTime();n.cancel("p");boolean c=done.get("p").await(2,TimeUnit.SECONDS);long tc=(System.nanoTime()-q)/1000000;first=0;boolean r=done.get("r").await(15,TimeUnit.SECONDS);System.out.println("  cortou "+c+" em "+tc+" ms, seguiu "+r+", som do proximo "+(first-q)/1000000+" ms | "+words);n.close();Thread.sleep(500);System.exit(0); } }
