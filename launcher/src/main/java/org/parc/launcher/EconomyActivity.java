package org.parc.launcher;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.SharedPreferences;
import android.content.Intent;
import android.content.pm.ResolveInfo;
import android.provider.Settings;
import android.os.Handler;
import android.os.Looper;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.ByteArrayOutputStream;
import android.graphics.Typeface;
import android.os.Bundle;
import android.text.InputType;
import android.view.Gravity;
import android.view.View;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;
import java.security.SecureRandom;
import java.security.MessageDigest;
import java.nio.charset.StandardCharsets;
import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;
import java.time.LocalDate;
import java.util.*;

public final class EconomyActivity extends Activity {
    private SharedPreferences storage,launcher;
    private EconomyLedger ledger;
    private LinearLayout page;
    private int ink,paper,muted,rule;
    private String tab="Work";
    private boolean parent=false,corrupt=false;
    private int backupRequest=0;
    private TextView sessionStatus;
    private final Handler accessHandler=new Handler(Looper.getMainLooper());
    private final Runnable accessTick=new Runnable(){public void run(){refreshSession();accessHandler.postDelayed(this,1000);}};
    private int dp(float n){return Math.round(n*getResources().getDisplayMetrics().density);}
    @Override public void onCreate(Bundle b){super.onCreate(b);storage=getSharedPreferences("parc_economy_v1",MODE_PRIVATE);launcher=getSharedPreferences("parc_launcher",MODE_PRIVATE);
        if(getIntent().hasExtra("access_package"))tab="Access";
        try{ledger=EconomyLedger.load(storage.getString("ledger",""));}catch(Exception e){corrupt=true;ledger=new EconomyLedger();}
        render();}
    @Override protected void onStop(){accessHandler.removeCallbacks(accessTick);super.onStop();if(parent){parent=false;tab="Work";}}
    @Override protected void onStart(){super.onStart();if(storage!=null)render();accessHandler.removeCallbacks(accessTick);accessHandler.post(accessTick);}
    private TextView text(String value,int size,int color,boolean light){TextView t=new TextView(this);t.setText(value);t.setTextSize(size);t.setTextColor(color);t.setTypeface(Typeface.create(light?"sans-serif-light":"sans-serif",Typeface.NORMAL));t.setPadding(0,dp(4),0,dp(4));return t;}
    private LinearLayout col(){LinearLayout v=new LinearLayout(this);v.setOrientation(LinearLayout.VERTICAL);return v;}
    private LinearLayout row(){LinearLayout v=new LinearLayout(this);v.setOrientation(LinearLayout.HORIZONTAL);v.setGravity(Gravity.CENTER_VERTICAL);return v;}
    private void space(int h){page.addView(new View(this),new LinearLayout.LayoutParams(1,dp(h)));}
    private void line(){View v=new View(this);v.setBackgroundColor(rule);page.addView(v,new LinearLayout.LayoutParams(-1,dp(1)));}
    private TextView action(String s,Runnable fn){TextView t=text(s,17,ink,false);t.setGravity(Gravity.CENTER_VERTICAL);t.setMinHeight(dp(48));t.setPadding(dp(5),dp(4),dp(5),dp(4));t.setFocusable(true);t.setOnClickListener(v->fn.run());return t;}
    private void heading(String s){space(18);TextView t=text(s,12,muted,false);t.setLetterSpacing(.12f);page.addView(t);}
    private void paragraph(String s){page.addView(text(s,15,muted,true));}
    private void item(String title,String subtitle,String end,Runnable fn){
        LinearLayout r=row(),left=col();left.setPadding(0,dp(8),dp(14),dp(8));left.addView(text(title,20,ink,true));if(!subtitle.isEmpty())left.addView(text(subtitle,14,muted,false));r.addView(left,new LinearLayout.LayoutParams(0,-2,1));
        if(!end.isEmpty()){TextView e=fn==null?text(end,17,ink,false):action(end,fn);r.addView(e,new LinearLayout.LayoutParams(-2,-2));}
        page.addView(r);line();}
    private void button(String s,Runnable fn){page.addView(action(s,fn));line();}
    private void message(String s){Toast.makeText(this,s,Toast.LENGTH_LONG).show();}
    private void change(String type,String... args){
        if(corrupt){message("Ledger cannot be changed until recovered.");return;}
        try{EconomyLedger e=ledger.next(type,args);if(!storage.edit().putString("ledger",e.serialized()).commit())throw new IllegalStateException("Could not save");ledger=e;render();}
        catch(Exception e){message(e.getMessage()==null?"Transaction failed":e.getMessage());}
    }
    private boolean authorized(){if(parent&&!corrupt)return true;message("Parent access required.");return false;}
    private String coins(long n){return n+" ATC";}
    private void render(){
        sessionStatus=null;
        int c=DayContext.at(java.time.LocalDateTime.now().getHour(),launcher.getInt("morning",6),launcher.getInt("day",13),launcher.getInt("evening",18));
        String theme=launcher.getString("theme","Auto");boolean dark=theme.equals("Dark")||(theme.equals("Auto")&&c==2);
        paper=dark?0xff161616:0xfff7f7f4;ink=dark?0xffefefea:0xff171717;muted=dark?0xffaaaaa6:0xff63635e;rule=dark?0xff393939:0xffdadad5;
        getWindow().setStatusBarColor(paper);getWindow().setNavigationBarColor(paper);
        getWindow().getDecorView().setSystemUiVisibility(dark?0:View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR|View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        ScrollView scroll=new ScrollView(this);scroll.setBackgroundColor(paper);scroll.setFillViewport(true);page=col();page.setPadding(dp(28),dp(16),dp(28),dp(32));scroll.addView(page);setContentView(scroll);
        LinearLayout top=row();top.addView(action("‹  PARC",this::finish),new LinearLayout.LayoutParams(0,-2,1));top.addView(action(parent?"Lock":"Parent",()->{if(parent){parent=false;tab="Work";render();}else gate();}));page.addView(top);
        TextView big=text(coins(ledger.wallet),52,ink,true);big.setLetterSpacing(-.04f);page.addView(big);
        paragraph("Atlas Coin  ·  R"+String.format(Locale.ROOT,"%.2f",ledger.randCents/100.0)+" per ATC");
        if(corrupt){paragraph("Ledger integrity check failed. Transactions are disabled; original data has been retained.");return;}
        if(!storage.contains("pin_hash"))paragraph("Parent: set your PIN before handing over the economy.");
        LinearLayout tabs=row();for(String t:new String[]{"Work","Market","Access","Assets","Ledger"}){TextView b=action(t,()->{tab=t;render();});b.setTextSize(15);b.setGravity(Gravity.CENTER);if(t.equals(tab))b.setBackgroundColor(rule);tabs.addView(b,new LinearLayout.LayoutParams(0,-2,1));}page.addView(tabs);line();
        if(parent){button(tab.equals("Admin")?"Administration  ·":"Administration",()->{tab="Admin";render();});}
        switch(tab){case "Market"->market();case "Access"->access();case "Assets"->assets();case "Ledger"->history();case "Admin"->{if(parent)admin();else work();}default->work();}
    }
    private void work(){
        heading("AVAILABLE WORK");String today=LocalDate.now().toString();boolean available=false;
        for(EconomyLedger.Task t:ledger.tasks.values())if(t.active()){available=true;boolean open=ledger.canSubmit(t,today);item(t.name(),coins(t.wage())+(ledger.tax>0?" gross · "+coins(t.wage()-ledger.taxOn(t.wage(),ledger.tax))+" net":"")+(t.daily()?" · daily":" · one-off"),open?"Submit":"Submitted",open?()->confirm("Submit work","Have you completed "+t.name()+"?",()->change("submit",EconomyLedger.id(),t.id(),today)):null);}
        if(!available)paragraph("No work posted.");
        heading("AWAITING APPROVAL");boolean pending=false;for(EconomyLedger.Claim c:ledger.claims.values())if(!c.done()){pending=true;long tax=ledger.taxOn(c.gross(),c.rate());item(c.name(),"Gross "+coins(c.gross())+" · tax "+coins(tax)+" · net "+coins(c.gross()-tax),parent?"Review":"Pending",parent?()->review(c):null);}
        if(!pending)paragraph("No work awaiting approval.");
    }
    private void review(EconomyLedger.Claim c){if(!authorized())return;new AlertDialog.Builder(this).setTitle(c.name()).setMessage("Approve completed work and issue "+coins(c.gross()-ledger.taxOn(c.gross(),c.rate()))+" after tax?")
        .setPositiveButton("Approve",(d,w)->{if(authorized())change("approve",c.id());}).setNeutralButton("Return",(d,w)->form("Return work",new String[]{"Reason"},new String[]{""},a->{if(authorized())change("reject",c.id(),a[0]);})).setNegativeButton("Cancel",null).show();}
    private void market(){heading("MARKET");for(EconomyLedger.Product p:ledger.products.values())if(p.active())item(p.name(),(p.kind().equals("privilege")?"manual privilege · not an app unlock":p.kind())+" · "+p.quantity()+" "+p.unit(),coins(p.price())+"  ›",()->confirm("Purchase",p.name()+" costs "+coins(p.price())+". Coins will be held until a parent delivers or refunds it.",()->change("order",EconomyLedger.id(),p.id())));heading("ORDERS");if(ledger.orders.isEmpty())paragraph("No orders yet.");ArrayList<EconomyLedger.Order> list=new ArrayList<>(ledger.orders.values());Collections.reverse(list);for(EconomyLedger.Order o:list)item(o.name(),o.status()+" · "+coins(o.price()),parent&&o.status().equals("pending")?"Review":"",parent&&o.status().equals("pending")?()->reviewOrder(o):null);}
    private void reviewOrder(EconomyLedger.Order o){if(!authorized())return;new AlertDialog.Builder(this).setTitle(o.name()).setMessage("Confirm the physical resource or privilege was supplied, or return the coins.").setPositiveButton("Delivered",(d,w)->{if(authorized())change("deliver",o.id());}).setNeutralButton("Refund",(d,w)->{if(authorized())change("refund",o.id());}).setNegativeButton("Cancel",null).show();}
    private void assets(){for(String kind:new String[]{"asset","resource","privilege"}){heading(kind.equals("asset")?"INFRASTRUCTURE":kind.equals("resource")?"RESOURCES":"PRIVILEGES");boolean any=false;for(var e:ledger.inventory.entrySet())if(e.getKey().startsWith(kind+" / ")){any=true;EconomyLedger.Entry val=e.getValue();item(val.name(),kind,val.amount()+" "+val.unit(),null);}if(!any)paragraph("Nothing recorded yet.");}paragraph("Quantities are recorded manually. Energy is measured in Wh; materials in g; water in L. Privileges are recorded, not enforced by Android.");}
    private void history(){heading("ACCOUNTS");item("Atlas wallet","Spendable balance",coins(ledger.wallet),null);item("Public treasury","Collected tax",coins(ledger.treasury),null);item("Supplier reserve","Available for wages",coins(ledger.reserve),null);item("Purchase escrow","Awaiting delivery or refund",coins(ledger.escrow),null);item("Total issued","All accounts reconcile",coins(ledger.supply),null);heading("POLICY");item("Income tax","Future submissions only",ledger.tax+"%",null);heading("TRANSACTIONS");paragraph("Hash-linked local record · "+ledger.blocks.size()+" entries verified");if(ledger.blocks.isEmpty())paragraph("No transactions yet.");ArrayList<EconomyLedger.Block> list=new ArrayList<>(ledger.blocks);Collections.reverse(list);for(EconomyLedger.Block b:list)item(b.description(),b.time().substring(0,10)+" · "+b.hash().substring(0,12),"",null);}
    private void admin(){if(!authorized())return;heading("WORK");button("Post work  +",()->editTask(null));for(EconomyLedger.Task t:ledger.tasks.values())item(t.name(),coins(t.wage())+" · "+(t.active()?"active":"hidden"),"Edit",()->editTask(t));button("Award income  +",()->form("Verified income",new String[]{"Reason (e.g. sold a plant)","ATC"},new String[]{"","10"},a->{if(authorized())change("income",a[0],a[1]);}));
        heading("MARKET");button("Add market listing  +",()->editProduct(null));for(EconomyLedger.Product p:ledger.products.values())item(p.name(),coins(p.price())+" · "+(p.active()?"active":"hidden"),"Edit",()->editProduct(p));
        heading("APP ACCESS");paragraph(AccessGuard.ready(this)?"PARC Access is active.":"PARC Access needs the Android Accessibility permission. No reset or device-owner setup.");
        button("Open Android accessibility settings",()->startActivity(new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)));
        button("Choose restricted application  +",this::chooseGate);
        for(EconomyLedger.Gate g:ledger.gates.values())item(g.label(),g.enabled()?coins(g.price())+" / "+g.minutes()+" min":"Free access","Edit",()->editGate(g.pkg(),g.label(),g));
        button("Set daily limit · "+ledger.dailyLimit+" min",()->form("Daily entertainment limit",new String[]{"Minutes (0–180)"},new String[]{""+ledger.dailyLimit},a->{if(authorized())change("limit",a[0]);}));
        if(ledger.activePermit!=null&&System.currentTimeMillis()<ledger.activePermit.end())button("End current session",()->{if(authorized())confirm("End session","Remaining time will expire without a refund.",()->{if(authorized())change("revoke");});});
        heading("GOVERNANCE");button("Change tax / exchange rate",()->form("Economic policy",new String[]{"Tax percent (0–100)","Rand cents per ATC","Public reason"},new String[]{""+ledger.tax,""+ledger.randCents,""},a->{if(authorized())change("policy",a);}));
        button("Record treasury expenditure",()->form("Treasury expenditure",new String[]{"ATC (balance "+ledger.treasury+")","Public purpose"},new String[]{"",""},a->{if(authorized())change("spend",a);}));
        heading("PHYSICAL ACCOUNTS");button("Add or use resources",()->form("Resource movement",new String[]{"Type: resource / asset / privilege","Name","Unit (Wh, g, L, min, unit)","Quantity","Add? true / false","Reason"},new String[]{"resource","Electricity","Wh","","true",""},a->{if(authorized())change("resource",a);}));
        heading("BACKUP");button("Export ledger backup",()->backup(false));if(ledger.blocks.isEmpty())button("Restore ledger backup",()->backup(true));
        heading("SECURITY");button("Change parent PIN",()->newPin(false));
    }
    private void access(){
        heading("APP ACCESS");
        if(!AccessGuard.ready(this))paragraph("App protection is off. A parent must enable PARC Access in Android settings before paid sessions can start.");
        int used=ledger.minutesBought(LocalDate.now().toString());
        paragraph("Today: "+used+" / "+ledger.dailyLimit+" minutes purchased");
        sessionStatus=text("",18,ink,true);page.addView(sessionStatus);refreshSession();line();
        boolean found=false;for(EconomyLedger.Gate g:ledger.gates.values())if(g.enabled()){
            found=true;item(g.label(),coins(g.price())+" · "+g.minutes()+" min","Open  ›",()->openPaid(g.pkg()));
        }
        if(!found)paragraph("No applications require coins yet.");
        paragraph("Sessions use elapsed wall time, including time away from the app. Educational apps remain available unless a parent explicitly restricts them.");
    }
    private void refreshSession(){
        if(sessionStatus==null||ledger==null)return;EconomyLedger.Permit p=ledger.activePermit;long now=System.currentTimeMillis();
        if(p==null||now<p.start()||now>=p.end()){sessionStatus.setText("No active session");return;}
        long seconds=(p.end()-now+999)/1000;sessionStatus.setText(p.label()+" · "+(seconds/60)+":"+String.format(Locale.ROOT,"%02d",seconds%60)+" remaining");
    }
    private void openPaid(String pkg){
        EconomyLedger.Gate g=ledger.gates.get(pkg);if(g==null||!g.enabled()){message("No paid session required.");return;}
        if(!AccessGuard.ready(this)){message("Ask a parent to enable PARC Access first.");return;}
        Intent intent=getPackageManager().getLaunchIntentForPackage(pkg);if(intent==null){message("App is not installed.");return;}
        long now=System.currentTimeMillis();if(ledger.allowed(pkg,now)){startActivity(intent);return;}
        confirm("Purchase access",g.label()+" · "+g.minutes()+" minutes for "+coins(g.price())+". Time starts immediately and counts toward today's limit.",()->{
            if(!AccessGuard.ready(this)){message("PARC Access is not active.");return;}
            try{EconomyLedger e=ledger.next("permit",pkg,LocalDate.now().toString());
                if(!storage.edit().putString("ledger",e.serialized()).commit())throw new IllegalStateException("Could not save purchase");
                ledger=e;render();startActivity(intent);
            }catch(Exception ex){message(ex.getMessage()==null?"Access purchase failed":ex.getMessage());}
        });
    }
    private void chooseGate(){
        if(!authorized())return;
        Intent query=new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER);
        ArrayList<ResolveInfo> apps=new ArrayList<>(getPackageManager().queryIntentActivities(query,0));
        apps.sort(Comparator.comparing(r->r.loadLabel(getPackageManager()).toString(),String.CASE_INSENSITIVE_ORDER));
        ArrayList<String> labels=new ArrayList<>(),pkgs=new ArrayList<>();Set<String> seen=new HashSet<>();
        for(ResolveInfo a:apps){String pkg=a.activityInfo.packageName;if(!seen.add(pkg)||!AccessGuard.eligible(this,pkg))continue;labels.add(a.loadLabel(getPackageManager()).toString());pkgs.add(pkg);}
        if(labels.isEmpty()){message("No eligible installed apps");return;}
        new AlertDialog.Builder(this).setTitle("Choose an application").setItems(labels.toArray(new String[0]),(d,w)->editGate(pkgs.get(w),labels.get(w),ledger.gates.get(pkgs.get(w)))).setNegativeButton("Cancel",null).show();
    }
    private void editGate(String pkg,String name,EconomyLedger.Gate g){
        if(!authorized())return;
        form("Access · "+name,new String[]{"ATC per session","Minutes per session (1–180)","Restricted? true / false"},g==null?new String[]{"5","15","true"}:new String[]{""+g.price(),""+g.minutes(),""+g.enabled()},a->{if(authorized()){
            if(!a[2].equals("false")&&!AccessGuard.eligible(this,pkg)){message("This app cannot be restricted.");return;}
            change("gate",pkg,name,a[0],a[1],a[2]);
        }});
    }
    private void backup(boolean restore){
        if(!authorized())return;if(restore&&!ledger.blocks.isEmpty()){message("Restore is only available for an empty ledger.");return;}
        Intent i=new Intent(restore?Intent.ACTION_OPEN_DOCUMENT:Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("text/plain");
        if(!restore)i.putExtra(Intent.EXTRA_TITLE,"Atlas-Coin-ledger.txt");
        backupRequest=restore?72:71;
        try{startActivityForResult(i,backupRequest);}catch(Exception e){backupRequest=0;message("No file picker available");}
    }
    @Override protected void onActivityResult(int code,int result,Intent data){
        super.onActivityResult(code,result,data);if(code!=backupRequest||backupRequest==0)return;backupRequest=0;
        if(result!=RESULT_OK||data==null||data.getData()==null)return;
        try{
            if(code==71){try(OutputStream out=getContentResolver().openOutputStream(data.getData(),"w")){if(out==null)throw new IllegalStateException();out.write(ledger.serialized().getBytes(StandardCharsets.UTF_8));}message("Ledger backup saved.");}
            else {
                if(!ledger.blocks.isEmpty())throw new IllegalStateException("Only an empty ledger can be restored.");
                try(InputStream in=getContentResolver().openInputStream(data.getData());ByteArrayOutputStream bytes=new ByteArrayOutputStream()){
                    if(in==null)throw new IllegalStateException();byte[] buf=new byte[4096];int n;while((n=in.read(buf))!=-1){bytes.write(buf,0,n);if(bytes.size()>5_000_000)throw new IllegalArgumentException("Backup exceeds 5 MB");}
                    EconomyLedger restored=EconomyLedger.load(bytes.toString("UTF-8"));if(!storage.edit().putString("ledger",restored.serialized()).commit())throw new IllegalStateException();ledger=restored;
                }message("Ledger restored.");
            }
        }catch(Exception e){message("Backup operation failed: "+(e.getMessage()==null?"Invalid file":e.getMessage()));}render();
    }
    private void editTask(EconomyLedger.Task t){if(!authorized())return;form(t==null?"Post work":"Edit work",new String[]{"Name","ATC reward","Daily? true / false","Active? true / false"},t==null?new String[]{"","5","true","true"}:new String[]{t.name(),""+t.wage(),""+t.daily(),""+t.active()},a->{if(authorized())change("task",t==null?EconomyLedger.id():t.id(),a[0],a[1],a[2],a[3]);});}
    private void editProduct(EconomyLedger.Product p){if(!authorized())return;form("Market listing",new String[]{"Listing name","ATC price","Type: resource / asset / privilege","Inventory name","Unit","Quantity","Active? true / false"},p==null?new String[]{"","10","resource","","g","1","true"}:new String[]{p.name(),""+p.price(),p.kind(),p.resource(),p.unit(),""+p.quantity(),""+p.active()},a->{if(authorized())change("product",p==null?EconomyLedger.id():p.id(),a[0],a[1],a[2],a[3],a[4],a[5],a[6]);});}
    private interface Done{void run(String[] values);}
    private void form(String title,String[] labels,String[] defaults,Done done){LinearLayout body=col();body.setPadding(dp(22),dp(10),dp(22),dp(10));EditText[] edits=new EditText[labels.length];for(int i=0;i<labels.length;i++){TextView l=new TextView(this);l.setText(labels[i]);body.addView(l);EditText e=new EditText(this);e.setSingleLine(true);e.setText(defaults[i]);body.addView(e);edits[i]=e;}ScrollView s=new ScrollView(this);s.addView(body);new AlertDialog.Builder(this).setTitle(title).setView(s).setNegativeButton("Cancel",null).setPositiveButton("Save",(d,w)->{String[] a=new String[edits.length];for(int i=0;i<a.length;i++)a[i]=edits[i].getText().toString().trim();done.run(a);}).show();}
    private void confirm(String title,String msg,Runnable yes){new AlertDialog.Builder(this).setTitle(title).setMessage(msg).setPositiveButton("Confirm",(d,w)->yes.run()).setNegativeButton("Cancel",null).show();}
    private EditText pinField(){EditText e=new EditText(this);e.setInputType(InputType.TYPE_CLASS_NUMBER|InputType.TYPE_NUMBER_VARIATION_PASSWORD);e.setHint("Parent PIN");return e;}
    private String digest(String pin,String salt){try{PBEKeySpec spec=new PBEKeySpec(pin.toCharArray(),Base64.getDecoder().decode(salt),120000,256);byte[] bytes=SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).getEncoded();spec.clearPassword();return Base64.getEncoder().encodeToString(bytes);}catch(Exception e){throw new IllegalStateException("PIN security unavailable");}}
    private void gate(){if(!storage.contains("pin_hash")){newPin(true);return;}long now=System.currentTimeMillis();if(now<storage.getLong("locked_until",0)){message("Try again in a minute.");return;}EditText p=pinField();new AlertDialog.Builder(this).setTitle("Parent access").setView(p).setNegativeButton("Cancel",null).setPositiveButton("Open",(d,w)->{try{String h=digest(p.getText().toString(),storage.getString("pin_salt",""));if(MessageDigest.isEqual(h.getBytes(StandardCharsets.UTF_8),storage.getString("pin_hash","").getBytes(StandardCharsets.UTF_8))){storage.edit().remove("pin_attempts").remove("locked_until").apply();parent=true;tab="Admin";render();}else{int attempts=storage.getInt("pin_attempts",0)+1;SharedPreferences.Editor e=storage.edit().putInt("pin_attempts",attempts);if(attempts>=5)e.putInt("pin_attempts",0).putLong("locked_until",System.currentTimeMillis()+60000);e.apply();message("Incorrect PIN");}}catch(Exception ex){message("PIN unavailable");}}).show();}
    private void newPin(boolean first){if(!first&&!authorized())return;LinearLayout form=col();form.setPadding(dp(20),0,dp(20),0);EditText p=pinField(),q=pinField();q.setHint("Confirm PIN");form.addView(p);form.addView(q);new AlertDialog.Builder(this).setTitle(first?"Parent: set up economic authority":"Change PIN").setMessage(first?"A parent must complete this setup before the child uses the economy.":"Choose a new PIN.").setView(form).setNegativeButton("Cancel",null).setPositiveButton("Save",(d,w)->{String pin=p.getText().toString();if(!pin.matches("[0-9]{4,12}")||!pin.equals(q.getText().toString())){message("Use matching PINs of 4–12 digits");return;}if(!first&&!authorized())return;try{byte[] bytes=new byte[16];new SecureRandom().nextBytes(bytes);String salt=Base64.getEncoder().encodeToString(bytes);if(!storage.edit().putString("pin_salt",salt).putString("pin_hash",digest(pin,salt)).commit())throw new IllegalStateException();parent=true;tab="Admin";render();}catch(Exception ex){message("Could not save PIN");}}).show();}
}
