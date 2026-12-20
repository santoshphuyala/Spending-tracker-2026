package com.kharchatracker.app;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

/**
 * Capacitor host for the shared Kharcha Tracker web application.
 * Developer and copyright: Santosh Phuyal, 2026.
 */
public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // AppCompat must see an AppCompat theme before its delegate initializes.
        setTheme(R.style.Theme_KharchaTracker);
        super.onCreate(savedInstanceState);
    }
}
