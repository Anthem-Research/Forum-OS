package org.parc.launcher;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.role.RoleManager;
import android.content.ComponentName;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.content.pm.ResolveInfo;
import android.content.res.Configuration;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.BatteryManager;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.widget.CheckBox;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashSet;
import java.util.Locale;
import java.util.Set;

public final class HomeActivity extends Activity {
    private static final String BASE="https://anthem-research.github.io/Forum-OS/";
    private static final String[][] APPS={{"principles","Principles"},{"anatomy","Anatomy"},{"world","World"},{"music","Music"},{"stories","Stories"},{"projects","Projects"},{"workshop","Workshop"},{"code","Code"},{"exchange","Exchange"}};
    private final Handler handler=new Handler(Looper.getMainLooper());
    private SharedPreferences prefs;
    private int ink,paper,muted,rule,context=-1; private boolean landscape;
    private LinearLayout root,appList,featured;private TextView clock,date,phase,notice,battery;
    private DayDial dial;
    private final Runnable tick=new Runnable(){public void run(){refresh();handler.postDelayed(this,15000);}};
    private int dp(float n){return Math.round(n*getResources().getDisplayMetrics().density);}
    @Override public void onCreate(Bundle b){super.onCreate(b);prefs=getSharedPreferences("parc_launcher",MODE_PRIVATE);build();}
    @Override public void onResume(){super.onResume();build();handler.removeCallbacks(tick);handler.post(tick);}
    @Override public void onPause(){handler.removeCallbacks(tick);super.onPause();}
    @Override public void onConfigurationChanged(Configuration config){super.onConfigurationChanged(config);build();}
    @Override public void onWindowFocusChanged(boolean focused){super.onWindowFocusChanged(focused);if(focused)bars();}
    private void bars(){WindowInsetsController c=getWindow().getInsetsController();if(c!=null){c.setSystemBarsAppearance(paper==0xff161616?0:WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS|WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS,WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS|WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS);c.hide(WindowInsets.Type.statusBars());c.show(WindowInsets.Type.navigationBars());}}
    private int timeContext(){return DayContext.at(LocalDateTime.now().getHour(),prefs.getInt("morning",6),prefs.getInt("day",13),prefs.getInt("evening",18));}
    private boolean dark(int c){String theme=prefs.getString("theme","Auto");return theme.equals("Dark")||(theme.equals("Auto")&&c==2);}
    private TextView text(String value,float size,int color,boolean light){TextView t=new TextView(this);t.setText(value);t.setTextSize(size);t.setTextColor(color);t.setTypeface(Typeface.create(light?"sans-serif-light":"sans-serif",Typeface.NORMAL));t.setIncludeFontPadding(false);return t;}
    private TextView button(String label,Runnable fn){TextView v=text(label,17,ink,true);v.setMinHeight(dp(48));v.setGravity(Gravity.CENTER_VERTICAL);v.setPadding(dp(3),dp(6),dp(3),dp(6));v.setClickable(true);v.setFocusable(true);v.setOnClickListener(w->fn.run());return v;}
    private LinearLayout column(){LinearLayout v=new LinearLayout(this);v.setOrientation(LinearLayout.VERTICAL);return v;}
    private LinearLayout row(){LinearLayout v=new LinearLayout(this);v.setOrientation(LinearLayout.HORIZONTAL);v.setGravity(Gravity.CENTER_VERTICAL);return v;}
    private void line(LinearLayout p){View v=new View(this);v.setBackgroundColor(rule);p.addView(v,new LinearLayout.LayoutParams(-1,dp(1)));}
    private void space(LinearLayout p,int height){p.addView(new View(this),new LinearLayout.LayoutParams(1,dp(height)));}
    private void label(LinearLayout p,String s){TextView t=text(s,11,muted,false);t.setLetterSpacing(.16f);p.addView(t);space(p,9);}
    private void build(){if(prefs==null)return;context=timeContext();boolean night=dark(context);paper=night?0xff161616:0xfff7f7f4;ink=night?0xffefefea:0xff171717;muted=night?0xffaaaaa6:0xff63635e;rule=night?0xff393939:0xffdadad5;getWindow().setNavigationBarColor(paper);getWindow().setStatusBarColor(paper);landscape=getResources().getConfiguration().orientation==Configuration.ORIENTATION_LANDSCAPE;
        ScrollView scroll=new ScrollView(this);scroll.setFillViewport(true);scroll.setBackgroundColor(paper);root=column();root.setPadding(dp(landscape?36:24),dp(24),dp(landscape?36:24),dp(18));scroll.addView(root,new ScrollView.LayoutParams(-1,-2));setContentView(scroll);
        LinearLayout top=row();TextView mark=text("PARC",12,ink,false);mark.setLetterSpacing(.29f);top.addView(mark,new LinearLayout.LayoutParams(0,-2,1));TextView economy=button("Economy",()->startActivity(new Intent(this,EconomyActivity.class)));economy.setGravity(Gravity.CENTER);economy.setPadding(dp(12),0,dp(12),0);economy.setContentDescription("Open Atlas Coin economy");top.addView(economy,new LinearLayout.LayoutParams(-2,dp(48)));TextView settings=button("···",this::settings);settings.setTextSize(26);settings.setGravity(Gravity.CENTER);settings.setContentDescription("Launcher settings");top.addView(settings,new LinearLayout.LayoutParams(dp(48),dp(48)));root.addView(top);space(root,landscape?10:26);
        LinearLayout body=landscape?row():column();body.setGravity(Gravity.TOP);root.addView(body,new LinearLayout.LayoutParams(-1,-2));
        LinearLayout display=column(),apps=column();if(landscape){body.addView(display,new LinearLayout.LayoutParams(0,-2,1.03f));View gap=new View(this);body.addView(gap,new LinearLayout.LayoutParams(dp(48),1));body.addView(apps,new LinearLayout.LayoutParams(0,-2,1));}else{body.addView(display,new LinearLayout.LayoutParams(-1,-2));body.addView(apps,new LinearLayout.LayoutParams(-1,-2));}
        clock=text("",landscape?75:82,ink,true);clock.setLetterSpacing(-.05f);display.addView(clock);space(display,8);date=text("",16,muted,true);display.addView(date);space(display,landscape?18:22);
        if(prefs.getBoolean("dial",true)){dial=new DayDial();display.addView(dial,new LinearLayout.LayoutParams(-1,dp(landscape?155:150)));}else dial=null;
        phase=text("",11,muted,false);phase.setLetterSpacing(.15f);display.addView(phase);space(display,10);notice=text("",landscape?23:24,ink,true);notice.setLineSpacing(dp(3),1f);display.addView(notice);space(display,20);battery=text("",12,muted,false);display.addView(battery);
        if(!landscape)space(display,32);featured=column();if(prefs.getBoolean("suggest",true)){label(apps,"NOW");apps.addView(featured);space(apps,22);}
        label(apps,"LIBRARY");appList=column();apps.addView(appList);renderApps();space(root,18);bars();refresh();
    }
    private Set<String> visible(){Set<String> fallback=new LinkedHashSet<>();for(String[] a:APPS)fallback.add(a[0]);return new LinkedHashSet<>(prefs.getStringSet("visible",fallback));}
    private String title(String id){for(String[] a:APPS)if(a[0].equals(id))return a[1];return id;}
    private void renderApps(){Set<String> shown=visible();appList.removeAllViews();featured.removeAllViews();
        for(String id:DayContext.suggested(context))if(shown.contains(id))featured.addView(button(title(id)+"  ↗",()->open(id)));
        ArrayList<String> items=new ArrayList<>();for(String[] a:APPS)if(shown.contains(a[0]))items.add(a[0]);
        for(int i=0;i<items.size();i+=2){LinearLayout r=row();for(int j=i;j<Math.min(i+2,items.size());j++){String id=items.get(j);r.addView(button(title(id),()->open(id)),new LinearLayout.LayoutParams(0,-2,1));}if(i+1==items.size())r.addView(new View(this),new LinearLayout.LayoutParams(0,1,1));appList.addView(r);line(appList);}
        Set<String> extras=prefs.getStringSet("extras",Set.of());if(!extras.isEmpty()){space(appList,12);ArrayList<String> ordered=new ArrayList<>(extras);ordered.sort(String.CASE_INSENSITIVE_ORDER);for(String entry:ordered){String[] parts=entry.split("\\|",2);if(parts.length!=2)continue;appList.addView(button(parts[1],()->launchComponent(parts[0])));line(appList);}}
    }
    private void refresh(){if(prefs==null||clock==null)return;LocalDateTime now=LocalDateTime.now();int c=timeContext();if(c!=context){build();return;}clock.setText(now.format(DateTimeFormatter.ofPattern("HH:mm")));date.setText(now.format(DateTimeFormatter.ofPattern("EEEE, d MMMM",Locale.getDefault())));phase.setText(DayContext.NAMES[context].toUpperCase(Locale.ROOT));String[] fallback={"","", ""};notice.setText(prefs.getString("note."+context,fallback[context]));notice.setVisibility(notice.length()==0?View.GONE:View.VISIBLE);if(prefs.getBoolean("battery",true)){Intent b=registerReceiver(null,new IntentFilter(Intent.ACTION_BATTERY_CHANGED));int level=b==null?-1:b.getIntExtra(BatteryManager.EXTRA_LEVEL,-1),max=b==null?-1:b.getIntExtra(BatteryManager.EXTRA_SCALE,-1);battery.setText(level>=0&&max>0?"Battery  "+Math.round(level*100f/max)+"%":"");battery.setVisibility(View.VISIBLE);}else battery.setVisibility(View.GONE);if(dial!=null)dial.invalidate();}
    private ArrayList<ResolveInfo> installed(){Intent i=new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER);ArrayList<ResolveInfo> list=new ArrayList<>(getPackageManager().queryIntentActivities(i,0));list.removeIf(x->x.activityInfo.packageName.equals(getPackageName()));list.sort(Comparator.comparing(x->x.loadLabel(getPackageManager()).toString(),String.CASE_INSENSITIVE_ORDER));return list;}
    private void open(String id){String name=title(id);for(ResolveInfo r:installed()){String label=r.loadLabel(getPackageManager()).toString();if(r.activityInfo.packageName.startsWith("org.chromium.webapk.")&&label.equalsIgnoreCase(name)){if(launchComponent(new ComponentName(r.activityInfo.packageName,r.activityInfo.name).flattenToString()))return;}}
        try{Intent intent=new Intent(Intent.ACTION_VIEW,Uri.parse(BASE+id+"/index.html")).addCategory(Intent.CATEGORY_BROWSABLE);ComponentName resolved=intent.resolveActivity(getPackageManager());if(resolved!=null&&redirectRestricted(resolved.getPackageName()))return;startActivity(intent);}catch(Exception e){Toast.makeText(this,"No browser available",Toast.LENGTH_SHORT).show();}}
    private boolean redirectRestricted(String pkg){try{if(!AccessGuard.needsPurchase(this,pkg))return false;startActivity(new Intent(this,EconomyActivity.class).putExtra("access_package",pkg));return true;}catch(Exception e){Toast.makeText(this,"PARC cannot verify its access ledger.",Toast.LENGTH_LONG).show();return true;}}
    private boolean launchComponent(String raw){ComponentName c=ComponentName.unflattenFromString(raw);if(c==null)return false;if(redirectRestricted(c.getPackageName()))return true;try{startActivity(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER).setComponent(c).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED));return true;}catch(Exception e){Toast.makeText(this,"App unavailable",Toast.LENGTH_SHORT).show();return false;}}
    private void settings(){String[] choices={"Make PARC the home app","Appearance","Display elements","Daily context","Choose PARC apps","Add installed apps","Android home settings"};new AlertDialog.Builder(this).setTitle("PARC Economy 0.4").setItems(choices,(d,i)->{switch(i){case 0->requestHome();case 1->theme();case 2->elements();case 3->schedule();case 4->chooseParc();case 5->chooseNative();case 6->startActivity(new Intent(Settings.ACTION_HOME_SETTINGS));}}).setNegativeButton("Close",null).show();}
    private void requestHome(){RoleManager role=getSystemService(RoleManager.class);if(role!=null&&role.isRoleAvailable(RoleManager.ROLE_HOME)&&!role.isRoleHeld(RoleManager.ROLE_HOME))startActivityForResult(role.createRequestRoleIntent(RoleManager.ROLE_HOME),1);else Toast.makeText(this,"PARC is already Home, or select it in Android settings.",Toast.LENGTH_LONG).show();}
    private void theme(){String[] names={"Auto","Light","Dark"};String current=prefs.getString("theme","Auto");int sel=0;for(int i=0;i<names.length;i++)if(names[i].equals(current))sel=i;new AlertDialog.Builder(this).setTitle("Appearance").setSingleChoiceItems(names,sel,(d,i)->{prefs.edit().putString("theme",names[i]).apply();d.dismiss();build();}).setNegativeButton("Cancel",null).show();}
    private void elements(){String[] labels={"Day diagram","Contextual app suggestions","Battery"};String[] keys={"dial","suggest","battery"};boolean[] checked=new boolean[3];for(int i=0;i<3;i++)checked[i]=prefs.getBoolean(keys[i],true);new AlertDialog.Builder(this).setTitle("Display elements").setMultiChoiceItems(labels,checked,(d,i,v)->checked[i]=v).setPositiveButton("Save",(d,w)->{SharedPreferences.Editor edit=prefs.edit();for(int i=0;i<3;i++)edit.putBoolean(keys[i],checked[i]);edit.apply();build();}).setNegativeButton("Cancel",null).show();}
    private void chooseParc(){Set<String> old=visible();String[] labels=new String[APPS.length];boolean[] checked=new boolean[APPS.length];for(int i=0;i<APPS.length;i++){labels[i]=APPS[i][1];checked[i]=old.contains(APPS[i][0]);}new AlertDialog.Builder(this).setTitle("Library").setMultiChoiceItems(labels,checked,(d,i,v)->checked[i]=v).setPositiveButton("Save",(d,w)->{Set<String> v=new LinkedHashSet<>();for(int i=0;i<checked.length;i++)if(checked[i])v.add(APPS[i][0]);prefs.edit().putStringSet("visible",v).apply();build();}).setNegativeButton("Cancel",null).show();}
    private void chooseNative(){ArrayList<ResolveInfo> installed=installed();Set<String> old=prefs.getStringSet("extras",Set.of());String[] labels=new String[installed.size()],values=new String[installed.size()];boolean[] checked=new boolean[installed.size()];for(int i=0;i<installed.size();i++){ResolveInfo r=installed.get(i);labels[i]=r.loadLabel(getPackageManager()).toString();values[i]=new ComponentName(r.activityInfo.packageName,r.activityInfo.name).flattenToString()+"|"+labels[i];checked[i]=old.contains(values[i]);}new AlertDialog.Builder(this).setTitle("Installed apps").setMultiChoiceItems(labels,checked,(d,i,v)->checked[i]=v).setPositiveButton("Save",(d,w)->{Set<String> v=new LinkedHashSet<>();for(int i=0;i<checked.length;i++)if(checked[i])v.add(values[i]);prefs.edit().putStringSet("extras",v).apply();build();}).setNegativeButton("Cancel",null).show();}
    private void schedule(){LinearLayout form=column();form.setPadding(dp(24),dp(12),dp(24),dp(12));String[] keys={"morning","day","evening"};EditText[] times=new EditText[3],notes=new EditText[3];for(int i=0;i<3;i++){form.addView(text(DayContext.NAMES[i]+" begins (hour 0–23)",13,0xff555555,false));times[i]=new EditText(this);times[i].setInputType(android.text.InputType.TYPE_CLASS_NUMBER);times[i].setText(String.valueOf(prefs.getInt(keys[i],new int[]{6,13,18}[i])));form.addView(times[i]);notes[i]=new EditText(this);notes[i].setHint("Optional note");notes[i].setText(prefs.getString("note."+i,""));notes[i].setSingleLine(false);form.addView(notes[i]);}ScrollView scroll=new ScrollView(this);scroll.addView(form);AlertDialog dialog=new AlertDialog.Builder(this).setTitle("Daily context").setView(scroll).setPositiveButton("Save",null).setNegativeButton("Cancel",null).create();dialog.setOnShowListener(d->dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(v->{try{int m=Integer.parseInt(times[0].getText().toString()),a=Integer.parseInt(times[1].getText().toString()),e=Integer.parseInt(times[2].getText().toString());if(!DayContext.valid(m,a,e))throw new IllegalArgumentException();SharedPreferences.Editor edit=prefs.edit();for(int i=0;i<3;i++)edit.putInt(keys[i],new int[]{m,a,e}[i]).putString("note."+i,notes[i].getText().toString());edit.apply();dialog.dismiss();build();}catch(Exception ex){Toast.makeText(this,"Use three increasing hours from 0 to 23.",Toast.LENGTH_LONG).show();}}));dialog.show();}
    private final class DayDial extends View {private final Paint p=new Paint(Paint.ANTI_ALIAS_FLAG);DayDial(){super(HomeActivity.this);setContentDescription("Diagram of progress through the day, not a solar position forecast.");}
        @Override protected void onDraw(Canvas c){super.onDraw(c);float w=getWidth(),h=getHeight(),cx=w*.5f,cy=h*.50f,r=Math.min(w*.36f,h*.38f);p.setStyle(Paint.Style.STROKE);p.setStrokeWidth(dp(1));p.setColor(rule);c.drawCircle(cx,cy,r,p);c.drawLine(cx-r*1.22f,cy,cx+r*1.22f,cy,p);for(int i=0;i<24;i++){double a=(i/24.0)*Math.PI*2-Math.PI/2;float x=(float)Math.cos(a),y=(float)Math.sin(a);p.setColor(i%6==0?muted:rule);c.drawLine(cx+x*(r-dp(i%6==0?7:3)),cy+y*(r-dp(i%6==0?7:3)),cx+x*r,cy+y*r,p);}LocalDateTime now=LocalDateTime.now();double a=(now.getHour()+now.getMinute()/60.0)/24*Math.PI*2-Math.PI/2;float x=cx+(float)Math.cos(a)*r,y=cy+(float)Math.sin(a)*r;p.setColor(ink);c.drawLine(cx,cy,x,y,p);p.setStyle(Paint.Style.FILL);c.drawCircle(x,y,dp(5),p);c.drawCircle(cx,cy,dp(2),p);p.setTextSize(dp(10));p.setColor(muted);p.setTextAlign(Paint.Align.CENTER);c.drawText("00",cx,cy-r-dp(9),p);c.drawText("12",cx,cy+r+dp(15),p);}
    }
}

