import org.jetbrains.kotlin.gradle.dsl.JvmTarget

plugins { id("com.android.application") }

val run = (System.getenv("LW_SEQ") ?: "1").toInt() // the run number of the publishing workflow
val worldVersion = Regex("\"version\": *\"([^\"]+)\"").find(rootDir.resolve("../package.json").readText())!!.groupValues[1]
val packed = rootDir.resolve("../out/assets") // made by: npm run build && node tools/pack.mjs world

android {
    namespace = "app.livingworld"
    compileSdk = 36
    defaultConfig {
        applicationId = "app.livingworld" // never change: it is what ties updates and saved worlds together
        minSdk = 29
        targetSdk = 36
        versionCode = run
        versionName = "$worldVersion.$run"
        buildConfigField("int", "API", "1") // what the web side may ask of this shell; raise when a command is added
        buildConfigField("String", "SHELL", "\"${System.getenv("LW_SHELL") ?: "local"}\"") // fingerprint of the native part
        buildConfigField("String", "UPDATES", "\"https://github.com/gavrielhain/living-world/releases/download/latest/\"")
    }
    signingConfigs {
        // One key for every build, on purpose in the repository (the owner accepted the risk).
        // Losing it would mean no update can ever be installed over the app again.
        create("world") {
            storeFile = rootDir.resolve("signing/livingworld.jks")
            storePassword = "living-world"
            keyAlias = "world"
            keyPassword = "living-world"
        }
    }
    buildTypes {
        debug { signingConfig = signingConfigs["world"] }
        release { signingConfig = signingConfigs["world"]; isMinifyEnabled = false }
    }
    buildFeatures { buildConfig = true }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
    sourceSets["main"].assets.directories.add(packed.path)
    lint { abortOnError = true; warningsAsErrors = false }
    dependenciesInfo { includeInApk = false }
}
kotlin { compilerOptions { jvmTarget = JvmTarget.JVM_17 } }

tasks.named("preBuild") { doFirst { check(packed.resolve("www/index.html").exists()) { "Build the world first: npm run build && node tools/pack.mjs world" } } }

dependencies {
    implementation("androidx.activity:activity-ktx:1.13.1")
    implementation("androidx.core:core-ktx:1.18.0")
    implementation("androidx.core:core-splashscreen:1.2.0")
    implementation("androidx.webkit:webkit:1.18.0")
    testImplementation("junit:junit:4.13.2")
}
