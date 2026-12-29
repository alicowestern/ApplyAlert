package com.applyalert.app

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Rect
import android.graphics.Typeface
import android.net.Uri
import android.text.format.DateFormat
import android.view.View
import android.widget.RemoteViews
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.module.annotations.ReactModule
import java.util.Calendar
import java.util.Locale
import org.json.JSONArray

private const val PREFERENCES = "applyalert-widgets"
private const val DEADLINES = "deadlines"

/** Saves the deadlines the app has, so widgets can count days without starting it. */
@ReactModule(name = WidgetModule.NAME)
class WidgetModule(private val context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    companion object {
        const val NAME = "ApplyAlertWidgets"
    }

    override fun getName(): String = NAME

    /** JSON list of { id, title, date: "YYYY-MM-DD" }, soonest first. */
    @ReactMethod
    fun setDeadlines(json: String) {
        val preferences = context.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE)
        if (preferences.getString(DEADLINES, null) == json) return
        preferences.edit().putString(DEADLINES, json).apply()

        val manager = AppWidgetManager.getInstance(context) ?: return
        for (widget in listOf(DeadlinesWidget(), NextDeadlineWidget())) {
            val ids = manager.getAppWidgetIds(ComponentName(context, widget.javaClass))
            if (ids.isNotEmpty()) widget.onUpdate(context, manager, ids)
        }
    }
}

private class WidgetDeadline(val id: String, val title: String, val day: Calendar, val daysLeft: Int) {
    val date: String
        get() = DateFormat.format(DateFormat.getBestDateTimePattern(Locale.getDefault(), "EEEEMMMd"), day).toString()
}

/** Counted now rather than by the app, so the numbers stay right on days it isn't opened. */
private fun upcomingDeadlines(context: Context): List<WidgetDeadline> {
    val json = context.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE).getString(DEADLINES, null) ?: return emptyList()
    val today = noon(Calendar.getInstance())
    return try {
        val saved = JSONArray(json)
        (0 until saved.length()).mapNotNull { index ->
            val item = saved.getJSONObject(index)
            val (year, month, date) = item.getString("date").split("-").map { it.toInt() }
            val day = noon(Calendar.getInstance().apply { set(year, month - 1, date) })
            // Rounded because days with a clock change are not exactly 24 hours
            val daysLeft = Math.round((day.timeInMillis - today.timeInMillis) / 86_400_000.0).toInt()
            if (daysLeft < 0) null else WidgetDeadline(item.getString("id"), item.getString("title"), day, daysLeft)
        }
    } catch (e: Exception) {
        emptyList()
    }
}

private fun noon(day: Calendar): Calendar = day.apply {
    set(Calendar.HOUR_OF_DAY, 12)
    set(Calendar.MINUTE, 0)
    set(Calendar.SECOND, 0)
    set(Calendar.MILLISECOND, 0)
}

private fun openApp(context: Context, link: String): PendingIntent {
    val intent = Intent(Intent.ACTION_VIEW, Uri.parse("applyalert://$link"), context, MainActivity::class.java)
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    return PendingIntent.getActivity(context, 0, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
}

/** Widgets can't use the app's own fonts for text, so the big number is a picture. */
private fun numberPicture(context: Context, number: Int, color: Int, heightDp: Int): Bitmap {
    val text = number.toString()
    val height = heightDp * context.resources.displayMetrics.density
    val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        this.color = color
        typeface = Typeface.createFromAsset(context.assets, "fonts/BricolageGrotesque-ExtraBold.ttf")
        textSize = height * 1.4f
        letterSpacing = -0.04f
    }
    val bounds = Rect()
    paint.getTextBounds(text, 0, text.length, bounds)
    val bitmap = Bitmap.createBitmap(bounds.width() + 2, bounds.height() + 2, Bitmap.Config.ARGB_8888)
    Canvas(bitmap).drawText(text, 1f - bounds.left, 1f - bounds.top, paint)
    return bitmap
}

private fun brightColor(context: Context, daysLeft: Int): Int = context.getColorCompat(
    when {
        daysLeft <= 3 -> R.color.deadline_urgent
        daysLeft <= 7 -> R.color.deadline_soon
        else -> R.color.deadline_later
    }
)

private fun Context.getColorCompat(id: Int): Int = resources.getColor(id, theme)

/** The next deadline with the two after it. */
class DeadlinesWidget : AppWidgetProvider() {
    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
        val deadlines = upcomingDeadlines(context)
        val views = RemoteViews(context.packageName, R.layout.widget_deadlines)
        val next = deadlines.firstOrNull()
        views.setViewVisibility(R.id.widget_empty, if (next == null) View.VISIBLE else View.GONE)
        views.setViewVisibility(R.id.widget_content, if (next == null) View.GONE else View.VISIBLE)
        views.setOnClickPendingIntent(R.id.widget_root, openApp(context, next?.let { "opportunity/${it.id}" } ?: "home"))

        if (next != null) {
            views.setImageViewBitmap(R.id.widget_number, numberPicture(context, next.daysLeft, brightColor(context, next.daysLeft), 62))
            views.setContentDescription(R.id.widget_number, next.daysLeft.toString())
            views.setTextViewText(R.id.widget_left, context.resources.getQuantityString(R.plurals.widget_days_left, next.daysLeft))
            views.setTextViewText(R.id.widget_title, next.title)
            val rows = listOf(
                Triple(R.id.widget_row1, R.id.widget_row1_days, R.id.widget_row1_title),
                Triple(R.id.widget_row2, R.id.widget_row2_days, R.id.widget_row2_title),
            )
            rows.forEachIndexed { index, (row, days, title) ->
                val item = deadlines.getOrNull(index + 1)
                views.setViewVisibility(row, if (item == null) View.GONE else View.VISIBLE)
                if (item != null) {
                    views.setTextViewText(days, item.daysLeft.toString())
                    views.setTextColor(days, brightColor(context, item.daysLeft))
                    views.setTextViewText(title, item.title)
                    views.setOnClickPendingIntent(row, openApp(context, "opportunity/${item.id}"))
                }
            }
            views.setViewVisibility(R.id.widget_line, if (deadlines.size > 1) View.VISIBLE else View.GONE)
        }
        manager.updateAppWidget(ids, views)
    }
}

/** Only the next deadline, coloured by how close it is. */
class NextDeadlineWidget : AppWidgetProvider() {
    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
        val next = upcomingDeadlines(context).firstOrNull()
        val views = RemoteViews(context.packageName, R.layout.widget_next)
        views.setOnClickPendingIntent(R.id.widget_root, openApp(context, next?.let { "opportunity/${it.id}" } ?: "home"))
        views.setViewVisibility(R.id.widget_days_row, if (next == null) View.GONE else View.VISIBLE)
        views.setInt(
            R.id.widget_root, "setBackgroundResource",
            when {
                next == null || next.daysLeft > 7 -> R.drawable.widget_later
                next.daysLeft > 3 -> R.drawable.widget_soon
                else -> R.drawable.widget_urgent
            },
        )
        if (next == null) {
            views.setTextViewText(R.id.widget_title, context.getString(R.string.widget_empty_title))
            views.setTextViewText(R.id.widget_date, context.getString(R.string.widget_empty_text))
        } else {
            views.setImageViewBitmap(R.id.widget_number, numberPicture(context, next.daysLeft, context.getColorCompat(R.color.widget_ink), 40))
            views.setContentDescription(R.id.widget_number, next.daysLeft.toString())
            views.setTextViewText(R.id.widget_days, context.resources.getQuantityString(R.plurals.widget_days, next.daysLeft))
            views.setTextViewText(R.id.widget_title, next.title)
            views.setTextViewText(R.id.widget_date, next.date)
        }
        manager.updateAppWidget(ids, views)
    }
}

/** Opens the camera to add an opportunity from a poster. */
class ScanWidget : AppWidgetProvider() {
    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
        val views = RemoteViews(context.packageName, R.layout.widget_scan)
        views.setOnClickPendingIntent(R.id.widget_root, openApp(context, "scan"))
        manager.updateAppWidget(ids, views)
    }
}
