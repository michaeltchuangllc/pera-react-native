/* eslint-disable @typescript-eslint/no-require-imports */
const {
  withAppBuildGradle,
  withProjectBuildGradle,
} = require('expo/config-plugins');

// The Seed Vault SDK's AAR metadata demands a minor API level, which
// expo-build-properties' integer compileSdkVersion can't express.
const COMPILE_SDK = `compileSdk {
        version = release(rootProject.ext.compileSdkVersion as int) {
            minorApiLevel = 2
        }
    }`;

const withMinorCompileSdk = (config) =>
  withAppBuildGradle(config, (config) => {
    config.modResults.contents = config.modResults.contents.replace(
      /compileSdk rootProject\.ext\.compileSdkVersion/,
      COMPILE_SDK,
    );
    return config;
  });

const KOTLIN_SNIPPET = `

// The Seed Vault SDK is built with Kotlin 2.5 and drags in its stdlib; keep the
// app on its own Kotlin version and let it read the SDK's newer metadata.
subprojects {
  configurations.configureEach { configuration ->
    // Compile against the app's own stdlib (the 2.2 compiler cannot read newer stdlib contracts), but package
    // the SDK's stdlib: its coroutines code needs classes that only exist in the version it was built with.
    def isRuntime = configuration.name.toLowerCase().contains('runtimeclasspath')
    resolutionStrategy.eachDependency { details ->
      if (isRuntime && details.requested.group == 'org.jetbrains.kotlin' && details.requested.name == 'kotlin-stdlib') {
        details.useVersion('2.5.0')
      } else if (details.requested.group == 'org.jetbrains.kotlin' && details.requested.name.startsWith('kotlin-stdlib')) {
        // kotlin-stdlib-jdk7/jdk8 are empty shims that do not exist at 2.5.0.
        details.useVersion(findProperty('android.kotlinVersion') ?: '2.2.10')
      }
    }
  }
  tasks.configureEach { task ->
    if (task.class.name.contains('KotlinCompile')) {
      task.compilerOptions.freeCompilerArgs.add('-Xskip-metadata-version-check')
    }
  }
}
`;
const KOTLIN_MARKER = '-Xskip-metadata-version-check';

const withSeedVaultKotlin = (config) =>
  withProjectBuildGradle(config, (config) => {
    if (!config.modResults.contents.includes(KOTLIN_MARKER)) {
      config.modResults.contents = config.modResults.contents.replace(
        /\napply plugin: "expo-root-project"/,
        `${KOTLIN_SNIPPET}\napply plugin: "expo-root-project"`,
      );
    }
    return config;
  });

const withAndroidSeedVault = (config) =>
  withSeedVaultKotlin(withMinorCompileSdk(config));

module.exports = withAndroidSeedVault;
