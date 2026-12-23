package app.manhwavoz;
import java.nio.file.*; import java.util.*;
public class Feat { public static void main(String[] a) throws Exception { Dict d=new Dict(Files.readAllBytes(Paths.get("../assets/data/words.txt"))); Map<String,String> m=new TreeMap<>();
  for(String j:Files.readAllLines(Paths.get("/tmp/s/real_"+a[0]+".json"))){ org.json.JSONArray L=new org.json.JSONObject(j).getJSONArray("lines"); for(int i=0;i<L.length();i++){org.json.JSONObject o=L.getJSONObject(i); org.json.JSONArray w=o.getJSONArray("w"),b=o.getJSONArray("b"); if(w.length()>2)continue; double p=0; for(int k=0;k<w.length();k++)p+=w.getJSONObject(k).getDouble("p"); m.merge(o.getString("t"),String.format("p%.2f h%d w%d",p/w.length(),b.getInt(3)-b.getInt(1),b.getInt(2)-b.getInt(0)),(x,y)->x.length()<60?x+" | "+y:x);} }
  for(Map.Entry<String,String> e:m.entrySet())System.out.println(e.getKey()+"   "+e.getValue()); } }
