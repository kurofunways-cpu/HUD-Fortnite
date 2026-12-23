package app.manhwavoz;
import java.nio.file.*; import java.util.*;
/** Simula a rolagem com as leituras reais do OCR e uma voz que demora ~70 ms por letra. */
public class NarrTest {
  static long now; static ArrayDeque<long[]> q=new ArrayDeque<>(); static long free; static List<String> log=new ArrayList<>();
  public static void main(String[] a) throws Exception {
    Dict d=new Dict(Files.readAllBytes(Paths.get("../assets/data/words.txt")));
    Narrator n=new Narrator(new Narrator.Out(){ public void speak(int i,String t){long st=Math.max(free,now)+(q.isEmpty()?400:80);free=st+t.length()*70L;q.add(new long[]{i,free});log.add(t);System.out.printf("  %5.1fs fala: %s%n",st/1000.0,t);} public void silence(){} public void idle(){} });
    String[] fs=new String(Files.readAllBytes(Paths.get(a[0]))).trim().split("\n"); long step=Long.parseLong(a[1]);
    for(String f:fs){ String[] p=f.split("\t",2); long t1=now+step; 
      n.feed(Page.parse(p[1],720,1600,d).blocks,54,1370,now);
      while(!q.isEmpty()&&q.peek()[1]<=t1){long[] e=q.poll();now=Math.max(now,e[1]);n.done((int)e[0],now);} now=t1; }
    while(!q.isEmpty()){long[] e=q.poll();now=Math.max(now,e[1]);n.done((int)e[0],now);}
    Map<String,Integer> c=new LinkedHashMap<>(); for(String s:log)c.merge(s,1,Integer::sum);
    System.out.println("falas "+log.size()+" repetidas "+c.entrySet().stream().filter(e->e.getValue()>1).toList());
  }
}
