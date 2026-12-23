package app.manhwavoz;
import java.io.*; import java.nio.file.*; import java.util.*;
public class LogicTest {
  public static void main(String[] a) throws Exception {
    Dict d=new Dict(Files.readAllBytes(Paths.get("../assets/data/words.txt")));
    int n=0,bad=0; for(String l:Files.readAllLines(Paths.get("../assets/data/words.txt"))){n++; String w=l.split("\\|")[0]; Dict.Entry e=d.find(w); if(e==null||!e.word.equals(w)){bad++; if(bad<5)System.out.println("BAD "+w);}}
    System.out.println("find "+n+" bad "+bad+" none="+(d.find("zzzzz")==null)+(d.find("aaaaaa")==null));
    for(String t:"IDON'TKNOW DON’T NOOOO WHAAAT JINWOO SUNGJINWOO THEDUNGEON 1MPOSSIBLE RUNNIN' KING'S WHATAREYOU CHEONMA KAELITH EVERYTHINGIS SHUTUP HAEINCHA".split(" ")){Dict.Entry e=d.lookup(t);System.out.println(t+" -> "+(e!=null?e.word:""+d.split(Dict.clean(t))));}
    for(int i=0;i<3;i++){Page p=Page.parse(new String(Files.readAllBytes(Paths.get("out"+i+".json"))),720,1600,d);System.out.println("page"+i+" blocks="+p.blocks.size()+" words="+p.words.size());for(Page.Block b:p.blocks)System.out.println("   "+Page.speakable(b.text.toString()));for(Page.Word w:p.words)if(w.e==null)System.out.println("   ?? "+w.raw);}
    String j="{\"lines\":[{\"b\":[10,10,200,40],\"w\":[{\"t\":\"IT'S\",\"p\":0.9,\"x0\":10,\"x1\":60},{\"t\":\"IMPOS-\",\"p\":0.9,\"x0\":70,\"x1\":200}]},{\"b\":[20,45,180,75],\"w\":[{\"t\":\"SIBLE,\",\"p\":0.9,\"x0\":20,\"x1\":100},{\"t\":\"W-WHY?!\",\"p\":0.9,\"x0\":110,\"x1\":180}]}]}";
    Page p=Page.parse(j,720,1600,d); for(Page.Word w:p.words)System.out.println(w.raw+" "+w.key+" "+(int)w.x0+"-"+(int)w.x1); System.out.println(p.allText());
  }
}
