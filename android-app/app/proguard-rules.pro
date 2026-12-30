# Keep Android Application, Accessibility & Foreground Service entry points
-keep class com.highbeenetrox.highbee.HighbeeApplication { *; }
-keep class com.highbeenetrox.highbee.service.** { *; }
-keep class com.highbeenetrox.highbee.MainActivity { *; }
-keep class com.highbeenetrox.highbee.data.** { *; }
-keepattributes Signature,InnerClasses,EnclosingMethod,*Annotation*
-dontwarn okhttp3.**
-dontwarn okio.**
