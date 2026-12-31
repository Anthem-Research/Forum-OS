package org.parc.launcher;

import android.accessibilityservice.AccessibilityService;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Handler;
import android.os.Looper;
import android.view.accessibility.AccessibilityEvent;
import android.widget.Toast;

/** No screen text, gestures, screenshots, URL inspection or network access.
 * Responds only to package-level window state events and the local permit ledger. */
public final class AppAccessService extends AccessibilityService {
    private final Handler handler=new Handler(Looper.getMainLooper());
    private SharedPreferences prefs;
    private EconomyLedger ledger;
    private String foreground;
    private boolean running,invalid;
    private final SharedPreferences.OnSharedPreferenceChangeListener changed=(p,k)->{
        if("ledger".equals(k)){reload();check();}
    };
    private final Runnable tick=new Runnable(){public void run(){
        check();if(running&&foreground!=null&&ledger!=null&&ledger.restricted(foreground))handler.postDelayed(this,500);
    }};
    @Override protected void onServiceConnected(){
        super.onServiceConnected();running=true;AccessGuard.connected=true;
        prefs=getSharedPreferences("parc_economy_v1",MODE_PRIVATE);prefs.registerOnSharedPreferenceChangeListener(changed);reload();
    }
    private void reload(){try{ledger=AccessGuard.read(this);invalid=false;}catch(Exception e){invalid=true;} }
    @Override public void onAccessibilityEvent(AccessibilityEvent e){
        if(!running||e.getEventType()!=AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED||e.getPackageName()==null)return;
        String pkg=e.getPackageName().toString();
        // Transient system surfaces do not stand in for the underlying application.
        if(pkg.equals("com.android.systemui")||pkg.equals("android"))return;
        android.view.inputmethod.InputMethodManager ime=(android.view.inputmethod.InputMethodManager)getSystemService(INPUT_METHOD_SERVICE);
        if(ime!=null)for(android.view.inputmethod.InputMethodInfo i:ime.getEnabledInputMethodList())if(pkg.equals(i.getPackageName()))return;
        foreground=pkg;handler.removeCallbacks(tick);tick.run();
    }
    private void check(){
        if(!running||foreground==null||ledger==null||!ledger.restricted(foreground))return;
        if(invalid||!ledger.allowed(foreground,System.currentTimeMillis())){
            boolean exited=performGlobalAction(GLOBAL_ACTION_HOME);
            if(exited){foreground=null;Toast.makeText(this,"PARC · app access ended or not purchased",Toast.LENGTH_SHORT).show();}
        }
    }
    @Override public void onInterrupt(){}
    private void stop(){running=false;AccessGuard.connected=false;handler.removeCallbacks(tick);if(prefs!=null)prefs.unregisterOnSharedPreferenceChangeListener(changed);foreground=null;}
    @Override public boolean onUnbind(Intent i){stop();return super.onUnbind(i);}
    @Override public void onDestroy(){stop();super.onDestroy();}
}
