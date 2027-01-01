package org.parc.launcher;

import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.view.accessibility.AccessibilityManager;
import android.accessibilityservice.AccessibilityServiceInfo;

final class AccessGuard {
    private AccessGuard(){}
    static volatile boolean connected=false;
    static EconomyLedger read(Context c) {
        return EconomyLedger.load(c.getSharedPreferences("parc_economy_v1",Context.MODE_PRIVATE).getString("ledger",""));
    }
    static boolean configured(Context c){
        AccessibilityManager m=(AccessibilityManager)c.getSystemService(Context.ACCESSIBILITY_SERVICE);
        if(m==null)return false;
        ComponentName own=new ComponentName(c,AppAccessService.class);
        for(AccessibilityServiceInfo i:m.getEnabledAccessibilityServiceList(AccessibilityServiceInfo.FEEDBACK_ALL_MASK)){
            if(i.getResolveInfo()!=null){
                var si=i.getResolveInfo().serviceInfo;
                if(own.equals(new ComponentName(si.packageName,si.name)))return true;
            }
        }
        return false;
    }
    static boolean ready(Context c){return configured(c)&&connected;}
    static boolean eligible(Context c,String pkg){
        if(pkg==null||pkg.equals(c.getPackageName())||pkg.equals("android")||pkg.equals("com.android.settings")||pkg.equals("com.android.systemui")||
            pkg.contains("permissioncontroller")||pkg.contains("packageinstaller")||pkg.equals("com.android.phone")||pkg.equals("com.android.dialer")||pkg.equals("com.samsung.android.dialer"))return false;
        PackageManager pm=c.getPackageManager();
        for(ResolveInfo r:pm.queryIntentActivities(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME),0))if(pkg.equals(r.activityInfo.packageName))return false;
        ResolveInfo settings=pm.resolveActivity(new Intent(android.provider.Settings.ACTION_SETTINGS),0);
        if(settings!=null&&pkg.equals(settings.activityInfo.packageName))return false;
        return pm.getLaunchIntentForPackage(pkg)!=null;
    }
    static boolean needsPurchase(Context c,String pkg) {
        if(pkg==null)return false;
        EconomyLedger e=read(c);
        return e.restricted(pkg)&&(!e.allowed(pkg,System.currentTimeMillis())||!ready(c));
    }
}
