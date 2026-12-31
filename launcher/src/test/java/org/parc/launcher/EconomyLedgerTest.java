package org.parc.launcher;
import org.junit.Test;
import static org.junit.Assert.*;
public class EconomyLedgerTest {
    @Test public void workTaxAndPolicySnapshot(){
        EconomyLedger e=new EconomyLedger().next("policy","25","100","Household experiment")
            .next("submit","c","boat","2026-12-30")
            .next("policy","50","100","New policy")
            .next("approve","c");
        assertEquals(15,e.wallet);assertEquals(5,e.treasury);assertEquals(20,e.supply);
        assertEquals(15,EconomyLedger.load(e.serialized()).wallet);
        EconomyLedger f=e;assertThrows(IllegalArgumentException.class,()->f.next("approve","c"));
        assertThrows(IllegalArgumentException.class,()->f.next("submit","c2","boat","2026-12-31"));
    }
    @Test public void marketEscrowRefundAndPhysicalAssets(){
        EconomyLedger e=new EconomyLedger().next("income","Sold plants","100").next("order","o","filament");
        assertEquals(70,e.wallet);assertEquals(30,e.escrow);assertTrue(e.inventory.isEmpty());
        e=e.next("refund","o");assertEquals(100,e.wallet);assertEquals(0,e.escrow);
        e=e.next("order","o2","filament").next("deliver","o2");
        assertEquals(30,e.reserve);assertEquals(100,e.inventory.get("resource / Filament / g").amount());
        e=e.next("resource","resource","Filament","g","30","false","Printed model");
        assertEquals(70,e.inventory.get("resource / Filament / g").amount());
        EconomyLedger f=e;assertThrows(IllegalArgumentException.class,()->f.next("resource","resource","Filament","g","71","false","test"));
    }
    @Test public void treasurySpendAndRecycledWages(){
        EconomyLedger e=new EconomyLedger().next("policy","25","100","Experiment").next("income","Work","20").next("spend","5","Household upkeep").next("income","More work","5");
        assertEquals(19,e.wallet);assertEquals(1,e.treasury);assertEquals(20,e.supply);assertEquals(0,e.reserve);
        EconomyLedger f=e;assertThrows(IllegalArgumentException.class,()->f.next("spend","2","Too much"));
    }
    @Test public void dailyClaimsAndCorruption(){
        EconomyLedger e=new EconomyLedger().next("submit","one","dog","2026-12-30");
        EconomyLedger f=e;assertThrows(IllegalArgumentException.class,()->f.next("submit","two","dog","2026-12-30"));
        assertThrows(IllegalArgumentException.class,()->f.next("submit","three","dog","2026-12-31"));
        e=e.next("approve","one").next("submit","three","dog","2026-12-31");
        assertEquals(2,e.wallet);
        String log=e.serialized();String bad=(log.charAt(0)=='A'?"B":"A")+log.substring(1);assertThrows(IllegalArgumentException.class,()->EconomyLedger.load(bad));
        assertThrows(IllegalArgumentException.class,()->f.next("order","bad","tv"));
    }
    @Test public void paidAccessUsesWalletAndTimeBoundaries(){
        EconomyLedger e=new EconomyLedger().next("income","Work","20")
            .next("gate","org.game","Game","5","15","true").next("limit","30");
        assertTrue(e.restricted("org.game"));assertFalse(e.allowed("org.game",System.currentTimeMillis()));
        assertTrue(e.allowed("org.study",System.currentTimeMillis()));
        e=e.next("permit","org.game","2026-12-31");
        assertEquals(15,e.wallet);assertEquals(5,e.reserve);assertEquals(15,e.minutesBought("2026-12-31"));
        long start=e.activePermit.start(),end=e.activePermit.end();
        assertFalse(e.allowed("org.game",start-1));assertTrue(e.allowed("org.game",start));assertTrue(e.allowed("org.game",end-1));assertFalse(e.allowed("org.game",end));
        EconomyLedger f=e;assertThrows(IllegalArgumentException.class,()->f.next("permit","org.game","2026-12-31"));
        e=EconomyLedger.load(e.serialized()).next("revoke");
        assertFalse(e.allowed("org.game",System.currentTimeMillis()));assertEquals(15,e.minutesBought("2026-12-31"));
        e=e.next("permit","org.game","2026-12-31").next("revoke");
        assertEquals(30,e.minutesBought("2026-12-31"));EconomyLedger g=e;
        assertThrows(IllegalArgumentException.class,()->g.next("permit","org.game","2026-12-31"));
        e=e.next("gate","org.game","Game","5","15","false");assertTrue(e.allowed("org.game",System.currentTimeMillis()));
    }
}
