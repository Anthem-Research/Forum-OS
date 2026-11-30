package org.parc.launcher;
import org.junit.Test;
import static org.junit.Assert.*;
public class DayContextTest {
 @Test public void boundaries(){assertEquals(2,DayContext.at(5,6,13,18));assertEquals(0,DayContext.at(6,6,13,18));assertEquals(0,DayContext.at(12,6,13,18));assertEquals(1,DayContext.at(13,6,13,18));assertEquals(2,DayContext.at(18,6,13,18));assertEquals(2,DayContext.at(23,6,13,18));}
 @Test public void custom(){assertEquals(0,DayContext.at(8,8,15,20));assertEquals(1,DayContext.at(19,8,15,20));assertFalse(DayContext.valid(12,9,18));assertEquals(1,DayContext.at(15,12,9,18));}
 @Test public void suggestions(){for(int i=0;i<3;i++)assertEquals(3,DayContext.suggested(i).length);}
}