package ru.voennayapensiya.app;

import android.os.SystemClock;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;
import org.junit.Test;
import org.junit.runner.RunWith;
import static org.junit.Assert.*;

@RunWith(AndroidJUnit4.class)
public class OfflineTest {
    private ActivityScenario<MainActivity> app;

    private String js(String script) throws Exception {
        LinkedBlockingQueue<String> reply = new LinkedBlockingQueue<>();
        app.onActivity(activity -> activity.getBridge().getWebView().evaluateJavascript(script, reply::offer));
        return reply.poll(10, TimeUnit.SECONDS);
    }

    private void waitFor(String expr) throws Exception {
        long until = SystemClock.elapsedRealtime() + 35000;
        while (SystemClock.elapsedRealtime() < until) {
            if ("true".equals(js("Boolean(" + expr + ")"))) return;
            SystemClock.sleep(300);
        }
        fail("No result for " + expr + ", page " + js("document.title + ' ' + document.body.innerText.slice(0,200)"));
    }

    @Test
    public void firstLaunchWithoutNetwork() throws Exception {
        try (ActivityScenario<MainActivity> scenario = ActivityScenario.launch(MainActivity.class)) {
            app = scenario;
            waitFor("window.vpAndroid && document.querySelector('#pay-home') && document.querySelector('header b').textContent.includes('Тест')");
            assertEquals("true", js("isSecureContext && Capacitor.isNativePlatform() && !document.getElementById('installOffer')"));
            assertEquals("true", js("Capacitor.isPluginAvailable('PensionDocuments') && Capacitor.isPluginAvailable('LocalNotifications')"));
            js("document.querySelector('#androidTransfer .installAction').click()");
            waitFor("document.querySelector('#androidImportDialog[open] .full')?.textContent.includes('Выбрать файл')");
            assertEquals("true", js("new Set([...document.querySelectorAll('dialog[id]')].map(e=>e.id)).size===document.querySelectorAll('dialog[id]').length"));
            js("$('androidImportDialog').close()");
            js("const target=document.createElement('div');target.id='geo';document.body.append(target);territorySearch({value:'Уссурийск'},target)");
            waitFor("document.querySelector('#geo button')?.textContent.includes('Уссурийск')");
            js("go('pension');$('eligible').checked=true;" +
               "for(const [id,value] of Object.entries({coefpreset:'93.59',post:'30000',rank:'10000',bonusyears:'20',years:'20',months:'0'})){" +
               "$(id).value=value;$(id).dispatchEvent(new Event('input',{bubbles:true}));$(id).dispatchEvent(new Event('change',{bubbles:true}))}" +
               "$('pf').requestSubmit()");
            waitFor("document.querySelector('#pres .amount')?.textContent.replace(/\\s/g,'').includes('24333,40')");
            js("go('payments');$('pay-regular').value='32000,50';$('pay-regular').dispatchEvent(new Event('input',{bubbles:true}));" +
               "$('pay-match').click();$('pay-save').click()");
            waitFor("load('vp_payments',[])[0]?.receipts[0]===3200050");
            js("(async()=>{const pw='local-test-only',b=await lockBackup(new TextEncoder().encode(JSON.stringify(backupSnapshot())),pw);" +
               "const data=(await unlockBackup(b,pw)).data;store('vp_payments',[]);applyBackup(data);window.restored=load('vp_payments',[])[0].regular})()");
            waitFor("window.restored===3200050");
            js("location.reload()");
            waitFor("!window.restored && document.querySelector('#pay-home')?.textContent.includes('Суммы совпадают')");
            js("store('vp_android_reminders',true);const d=new Date(Date.now()+4*DAY);" +
               "vpAndroid.reminders([{day:d,iso:isoDay(d),lead:1}])");
            waitFor("document.querySelector('[data-alert-hint]')?.textContent.includes('· 1')");
            js("vpAndroid.reminders([])");
            waitFor("document.querySelector('[data-alert-hint]')?.textContent.includes('будущую дату')");
            js("Capacitor.Plugins.LocalNotifications.getPending().then(r=>window.remaining=r.notifications.length)");
            waitFor("window.remaining===0");
            js("go('settings')");
            waitFor("!$('androidCheck').disabled && !document.querySelector('#usagePanel')");
        }
    }
}
