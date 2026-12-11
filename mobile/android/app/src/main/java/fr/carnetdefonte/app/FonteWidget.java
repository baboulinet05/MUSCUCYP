package fr.carnetdefonte.app;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.SharedPreferences;
import android.widget.RemoteViews;

import java.util.Calendar;

/** Widget d'écran d'accueil : séance du jour et régularité. */
public class FonteWidget extends AppWidgetProvider {
    static final String PREFS = "fonte_widget";

    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        for (int id : ids) draw(c, m, id);
    }

    static void draw(Context c, AppWidgetManager m, int id) {
        SharedPreferences p = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_fonte);
        v.setTextViewText(R.id.w_title, p.getString("title", "Carnet de fonte"));
        // Le texte vient de l'appli : passé minuit il parle d'hier. Mieux vaut inviter
        // à ouvrir l'appli que d'afficher une séance périmée comme si elle était du jour.
        if (sameDay(p.getLong("day", 0))) {
            v.setTextViewText(R.id.w_line1, p.getString("line1", "Ouvre l'appli pour voir ta séance du jour"));
            v.setTextViewText(R.id.w_line2, p.getString("line2", ""));
        } else {
            v.setTextViewText(R.id.w_line1, "Ouvre l'appli pour voir ta séance du jour");
            v.setTextViewText(R.id.w_line2, "");
        }
        v.setOnClickPendingIntent(R.id.w_root, Rest.openApp(c));
        m.updateAppWidget(id, v);
    }

    private static boolean sameDay(long t) {
        if (t <= 0) return false;
        Calendar a = Calendar.getInstance(), b = Calendar.getInstance();
        b.setTimeInMillis(t);
        return a.get(Calendar.YEAR) == b.get(Calendar.YEAR) && a.get(Calendar.DAY_OF_YEAR) == b.get(Calendar.DAY_OF_YEAR);
    }

    static void updateAll(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        int[] ids = m.getAppWidgetIds(new ComponentName(c, FonteWidget.class));
        for (int id : ids) draw(c, m, id);
    }
}
