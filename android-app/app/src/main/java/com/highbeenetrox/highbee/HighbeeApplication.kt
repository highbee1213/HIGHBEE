package com.highbeenetrox.highbee

import android.app.Application
import com.highbeenetrox.highbee.data.HighbeeAudioEngine
import com.highbeenetrox.highbee.data.HighbeePreferencesStore

class HighbeeApplication : Application() {
    lateinit var prefsStore: HighbeePreferencesStore
        private set

    lateinit var audioEngine: HighbeeAudioEngine
        private set

    override fun onCreate() {
        super.onCreate()
        instance = this
        prefsStore = HighbeePreferencesStore(this)
        audioEngine = HighbeeAudioEngine(this)
    }

    override fun onTerminate() {
        audioEngine.release()
        super.onTerminate()
    }

    companion object {
        @Volatile
        lateinit var instance: HighbeeApplication
            private set
    }
}
