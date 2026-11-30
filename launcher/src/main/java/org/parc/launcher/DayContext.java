package org.parc.launcher;

final class DayContext {
    static final String[] NAMES = {"Morning","Day","Evening"};
    static final int DEFAULT_MORNING = 6, DEFAULT_DAY = 13, DEFAULT_EVENING = 18;
    static boolean valid(int morning, int day, int evening) {
        return morning >= 0 && morning < day && day < evening && evening <= 23;
    }
    static int at(int hour, int morning, int day, int evening) {
        if (!valid(morning, day, evening)) { morning=DEFAULT_MORNING;day=DEFAULT_DAY;evening=DEFAULT_EVENING; }
        return hour < morning || hour >= evening ? 2 : hour < day ? 0 : 1;
    }
    static String[] suggested(int context) {
        return switch (context) {
            case 0 -> new String[]{"principles","anatomy","stories"};
            case 1 -> new String[]{"projects","world","workshop"};
            default -> new String[]{"stories","music","anatomy"};
        };
    }
}