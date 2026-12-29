package com.applyalert.app

import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.fabricEnabled
import com.facebook.react.defaults.DefaultReactActivityDelegate
import android.content.Intent
import android.os.Bundle
import com.swmansion.rnscreens.fragment.restoration.RNScreensFragmentFactory

class MainActivity : ReactActivity() {

  /**
   * Returns the name of the main component registered from JavaScript. This is used to schedule
   * rendering of the component.
   */
  override fun getMainComponentName(): String = "ApplyAlert"

  /**
   * Returns the instance of the [ReactActivityDelegate]. We use [DefaultReactActivityDelegate]
   * which allows you to enable New Architecture with a single boolean flags [fabricEnabled]
   */
  override fun createReactActivityDelegate(): ReactActivityDelegate =
      DefaultReactActivityDelegate(this, mainComponentName, fabricEnabled)

  override fun onCreate(savedInstanceState: Bundle?) {
      // Android closes background apps to free memory. Without this, react-native-screens
      // crashes when the user comes back, also from a tapped reminder.
      supportFragmentManager.fragmentFactory = RNScreensFragmentFactory()
      super.onCreate(savedInstanceState)

      // Coming back that way repeats the intent the app was first opened with
      val action = intent?.action
      val isShare = action == Intent.ACTION_SEND || action == Intent.ACTION_SEND_MULTIPLE
      val isWidget = action == Intent.ACTION_VIEW && intent?.data?.host != "auth"
      val fromRecents = ((intent?.flags ?: 0) and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0
      if ((savedInstanceState != null && (isShare || isWidget)) || (fromRecents && isWidget)) {
          setIntent(Intent(Intent.ACTION_MAIN))
      }
  }

  override fun onNewIntent(intent: Intent?) {
      super.onNewIntent(intent)
      if (intent != null) {
          setIntent(intent) // Update current intent
          // Try to get ShareModule and notify it
          // reactNativeHost throws under the New Architecture
          val currentContext = reactHost?.currentReactContext
          if (currentContext != null) {
              val shareModule = currentContext.getNativeModule(ShareModule::class.java)
              shareModule?.handleIntent(intent)
          }
      }
  }
}
