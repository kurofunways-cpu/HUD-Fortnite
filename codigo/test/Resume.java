package app.manhwavoz; import java.io.*;
public class Resume { public static void main(String[] a) throws Exception { File p=new File("/tmp/s/meio.tbz"); long h=p.length(); VoicePack.fetch(VoicePack.URL,p,VoicePack.SIZE,new VoicePack.Progress(){public void at(int x){}public boolean cancelled(){return false;}}); System.out.println("retomou de "+h+" ate "+p.length()); } }
