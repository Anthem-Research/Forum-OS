package org.parc.launcher;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.*;

/** Offline, replayable household accounting. ATC are whole units; physical quantities are separate. */
final class EconomyLedger {
    record Task(String id,String name,long wage,boolean daily,boolean active) {}
    record Claim(String id,String task,String name,String day,long gross,int rate,boolean done) {}
    record Product(String id,String name,long price,String kind,String resource,String unit,long quantity,boolean active) {}
    record Order(String id,String name,long price,String kind,String resource,String unit,long quantity,String status) {}
    record Entry(String name,String unit,long amount) {}
    record Gate(String pkg,String label,long price,int minutes,boolean enabled) {}
    record Permit(String pkg,String label,String day,long start,long end,int minutes,long price) {}
    record Block(String time,String type,String description,String hash) {}
    final Map<String,Task> tasks=new LinkedHashMap<>();
    final Map<String,Claim> claims=new LinkedHashMap<>();
    final Map<String,Product> products=new LinkedHashMap<>();
    final Map<String,Order> orders=new LinkedHashMap<>();
    final Map<String,Entry> inventory=new LinkedHashMap<>();
    final List<Block> blocks=new ArrayList<>();
    final Map<String,Gate> gates=new LinkedHashMap<>();
    final List<Permit> permits=new ArrayList<>();
    Permit activePermit;
    int dailyLimit=45;
    long wallet,reserve,treasury,escrow,supply; int tax=0,randCents=100;
    private String tail="GENESIS", log="";
    EconomyLedger(){
        tasks.put("room",new Task("room","Clean bedroom",5,true,true));
        tasks.put("rosemary",new Task("rosemary","Water rosemary",3,true,true));
        tasks.put("dog",new Task("dog","Feed dog",2,true,true));
        tasks.put("boat",new Task("boat","Wash Thetis",20,false,true));
        products.put("game",new Product("game","Game time · 15 min",5,"privilege","Game time","min",15,true));
        products.put("tv",new Product("tv","TV time · 30 min",10,"privilege","TV time","min",30,true));
        products.put("filament",new Product("filament","Filament · 100 g",30,"resource","Filament","g",100,true));
        products.put("solar",new Product("solar","Solar charging system",200,"asset","Solar charging system","unit",1,true));
    }
    static String id(){return UUID.randomUUID().toString();}
    static String sha(String s){try{
        byte[] bytes=MessageDigest.getInstance("SHA-256").digest(s.getBytes(StandardCharsets.UTF_8));
        StringBuilder b=new StringBuilder();for(byte v:bytes)b.append(String.format(Locale.ROOT,"%02x",v&255));return b.toString();
    }catch(Exception e){throw new IllegalStateException(e);}}
    static String encode(String s){return Base64.getUrlEncoder().withoutPadding().encodeToString(s.getBytes(StandardCharsets.UTF_8));}
    static String decode(String s){return new String(Base64.getUrlDecoder().decode(s),StandardCharsets.UTF_8);}
    static void require(boolean ok,String why){if(!ok)throw new IllegalArgumentException(why);}
    static long amount(String s){long n=Long.parseLong(s);require(n>0&&n<=100000000,"Enter a positive amount (up to 100 million).");return n;}
    static String name(String s){s=s.trim();require(!s.isEmpty()&&s.length()<=120,"Enter a name or reason (1–120 characters).");return s;}
    static boolean bool(String s){require(s.equals("true")||s.equals("false"),"Invalid flag");return Boolean.parseBoolean(s);}
    static String[] fields(String raw){String[] a=raw.split("\\|",-1);for(int i=0;i<a.length;i++)a[i]=decode(a[i]);return a;}
    static EconomyLedger load(String serialized){
        EconomyLedger e=new EconomyLedger();
        if(serialized==null||serialized.isEmpty())return e;
        for(String line:serialized.split("\n")){
            int split=line.lastIndexOf('|');require(split>0,"Invalid ledger record");
            String raw=line.substring(0,split), hash=line.substring(split+1);
            require(sha(e.tail+"|"+raw).equals(hash),"Ledger integrity check failed");
            String[] f=fields(raw);require(f.length>=2,"Invalid ledger fields");
            Instant.parse(f[0]);
            String desc=e.apply(f[1],Arrays.copyOfRange(f,2,f.length),Instant.parse(f[0]).toEpochMilli());
            e.tail=hash;e.blocks.add(new Block(f[0],f[1],desc,hash));e.log+=line+"\n";
            e.invariant();
        }
        return e;
    }
    String serialized(){return log;}
    EconomyLedger next(String type,String... args){
        StringJoiner j=new StringJoiner("|");j.add(encode(Instant.now().toString())).add(encode(type));
        for(String a:args)j.add(encode(a));
        String raw=j.toString();return load(log+raw+"|"+sha(tail+"|"+raw)+"\n");
    }
    private void invariant(){require(wallet>=0&&reserve>=0&&treasury>=0&&escrow>=0&&supply>=0&&wallet+reserve+treasury+escrow==supply,"Accounts do not reconcile");}
    long taxOn(long gross,int rate){return gross*rate/100;}
    boolean canSubmit(Task t,String day){
        if(!t.active())return false;
        for(Claim c:claims.values())if(c.task().equals(t.id())&&(!t.daily()||c.day().equals(day)||!c.done()))return false;
        return true;
    }
    private String pay(long gross,int rate){
        long issued=Math.max(0,gross-reserve);reserve+=issued;supply+=issued;reserve-=gross;
        long withheld=taxOn(gross,rate);wallet+=gross-withheld;treasury+=withheld;
        return " · gross "+gross+" · tax "+withheld+" · net "+(gross-withheld)+(issued>0?" · issued "+issued:"")+" ATC";
    }
    private void addResource(String kind,String resource,String unit,long delta){
        String key=kind+" / "+resource+" / "+unit;Entry old=inventory.get(key);
        long n=(old==null?0:old.amount())+delta;require(n>=0,"Not enough resource");
        inventory.put(key,new Entry(resource,unit,n));
    }
    boolean restricted(String pkg){Gate g=gates.get(pkg);return g!=null&&g.enabled();}
    boolean allowed(String pkg,long now){return !restricted(pkg)||activePermit!=null&&activePermit.pkg().equals(pkg)&&now>=activePermit.start()&&now<activePermit.end();}
    int minutesBought(String day){int n=0;for(Permit p:permits)if(p.day().equals(day))n+=p.minutes();return n;}
    private String apply(String type,String[] a,long timestamp){
        switch(type){
            case "gate": {
                require(a.length==5,"Invalid app rule");String pkg=name(a[0]),label=name(a[1]);long price=amount(a[2]);int minutes=Integer.parseInt(a[3]);
                require(minutes>=1&&minutes<=180,"Session must be 1–180 minutes");boolean enabled=bool(a[4]);
                gates.put(pkg,new Gate(pkg,label,price,minutes,enabled));return "App access: "+label+" · "+(enabled?price+" ATC / "+minutes+" min":"free access");
            }
            case "limit": {int n=Integer.parseInt(a[0]);require(n>=0&&n<=180,"Daily limit must be 0–180 minutes");dailyLimit=n;return "Daily app limit: "+n+" min";}
            case "permit": {
                require(a.length==2,"Invalid access purchase");Gate g=gates.get(a[0]);require(g!=null&&g.enabled(),"App does not require access");
                String day=a[1];java.time.LocalDate.parse(day);
                require(activePermit==null||timestamp>=activePermit.end(),"A paid session is already active");
                require(minutesBought(day)+g.minutes()<=dailyLimit,"Daily entertainment limit reached");
                require(wallet>=g.price(),"Not enough ATC");
                wallet-=g.price();reserve+=g.price();
                Permit p=new Permit(g.pkg(),g.label(),day,timestamp,timestamp+60000L*g.minutes(),g.minutes(),g.price());activePermit=p;permits.add(p);
                return "App session: "+g.label()+" · "+g.minutes()+" min · −"+g.price()+" ATC";
            }
            case "revoke": {
                require(activePermit!=null,"No session recorded");String label=activePermit.label();activePermit=null;return "Parent ended app session: "+label;
            }
            case "task": { require(a.length==5,"Invalid task");String n=name(a[1]);long wage=amount(a[2]);tasks.put(a[0],new Task(a[0],n,wage,bool(a[3]),bool(a[4])));return "Work rules: "+n+" · "+wage+" ATC"; }
            case "submit": {require(a.length==3,"Invalid claim");Task t=tasks.get(a[1]);require(t!=null&&canSubmit(t,a[2])&&!claims.containsKey(a[0]),"Work already submitted or unavailable");java.time.LocalDate.parse(a[2]);claims.put(a[0],new Claim(a[0],t.id(),t.name(),a[2],t.wage(),tax,false));return "Submitted: "+t.name();}
            case "approve": {Claim c=claims.get(a[0]);require(c!=null&&!c.done(),"Claim not pending");claims.put(c.id(),new Claim(c.id(),c.task(),c.name(),c.day(),c.gross(),c.rate(),true));return c.name()+pay(c.gross(),c.rate());}
            case "reject": {Claim c=claims.get(a[0]);require(c!=null&&!c.done(),"Claim not pending");claims.remove(c.id());return "Returned: "+c.name()+" · "+name(a[1]);}
            case "income": {return name(a[0])+pay(amount(a[1]),tax);}
            case "policy": {int t=Integer.parseInt(a[0]),r=Integer.parseInt(a[1]);require(t>=0&&t<=100&&r>=1&&r<=100000,"Tax 0–100%; rate 1–100000 cents");tax=t;randCents=r;return "Policy: tax "+tax+"% · "+randCents+" cents/ATC · "+name(a[2]);}
            case "product": {
                require(a.length==8,"Invalid product");String kind=a[3];require(Set.of("resource","asset","privilege").contains(kind),"Choose resource, asset or privilege");
                Product p=new Product(a[0],name(a[1]),amount(a[2]),kind,name(a[4]),name(a[5]),amount(a[6]),bool(a[7]));products.put(p.id(),p);return "Market: "+p.name()+" · "+p.price()+" ATC";
            }
            case "order": {
                Product p=products.get(a[1]);require(p!=null&&p.active()&&!orders.containsKey(a[0]),"Not available");require(wallet>=p.price(),"Not enough ATC");
                wallet-=p.price();escrow+=p.price();orders.put(a[0],new Order(a[0],p.name(),p.price(),p.kind(),p.resource(),p.unit(),p.quantity(),"pending"));return "Purchased: "+p.name()+" · −"+p.price()+" ATC · awaiting delivery";
            }
            case "deliver":case "refund": {
                Order o=orders.get(a[0]);require(o!=null&&o.status().equals("pending"),"Order not pending");
                boolean delivery=type.equals("deliver");escrow-=o.price();if(delivery){reserve+=o.price();addResource(o.kind(),o.resource(),o.unit(),o.quantity());}
                else wallet+=o.price();
                orders.put(o.id(),new Order(o.id(),o.name(),o.price(),o.kind(),o.resource(),o.unit(),o.quantity(),delivery?"delivered":"refunded"));
                return (delivery?"Delivered: ":"Refunded: ")+o.name()+(delivery?" · "+o.quantity()+" "+o.unit():" · +"+o.price()+" ATC");
            }
            case "spend": {long n=amount(a[0]);require(treasury>=n,"Not enough treasury funds");treasury-=n;reserve+=n;return "Treasury expenditure: "+name(a[1])+" · "+n+" ATC";}
            case "resource": {String kind=a[0];require(Set.of("resource","asset","privilege").contains(kind),"Invalid resource type");long n=amount(a[3]);boolean increase=bool(a[4]);addResource(kind,name(a[1]),name(a[2]),increase?n:-n);return (increase?"Added: ":"Used: ")+a[1]+" · "+n+" "+a[2]+" · "+name(a[5]);}
            default:throw new IllegalArgumentException("Unknown ledger operation");
        }
    }
}
