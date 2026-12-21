/* Apply stable versioning and optional GitHub Actions release signing to the generated Android app. */
const fs = require('node:fs');
const path = require('node:path');

const gradleFile = path.join(__dirname, '..', 'android', 'app', 'build.gradle');
if (!fs.existsSync(gradleFile)) {
  throw new Error('Android project not found. Run npm run cap:add:android first.');
}

const marker = '// ASTAWASH_ANDROID_BUILD_CONFIG';
let source = fs.readFileSync(gradleFile, 'utf8');
if (!source.includes(marker)) {
  source += `\n\n${marker}\ndef astawashVersionCode = System.getenv('ASTAWASH_VERSION_CODE')\ndef astawashVersionName = System.getenv('ASTAWASH_VERSION_NAME')\ndef astawashKeystorePath = System.getenv('ASTAWASH_KEYSTORE_PATH')\n\nandroid {\n    defaultConfig {\n        if (astawashVersionCode) {\n            versionCode astawashVersionCode.toInteger()\n        }\n        if (astawashVersionName) {\n            versionName astawashVersionName\n        }\n    }\n\n    if (astawashKeystorePath) {\n        signingConfigs {\n            release {\n                storeFile file(astawashKeystorePath)\n                storeType 'PKCS12'\n                storePassword System.getenv('ASTAWASH_KEYSTORE_PASSWORD')\n                keyAlias System.getenv('ASTAWASH_KEY_ALIAS')\n                keyPassword System.getenv('ASTAWASH_KEY_PASSWORD')\n                enableV1Signing true\n                enableV2Signing true\n                enableV3Signing true\n            }\n        }\n        buildTypes {\n            release {\n                signingConfig signingConfigs.release\n            }\n        }\n    }\n}\n`;
  fs.writeFileSync(gradleFile, source);
}
console.log('Astawash Android versioning and optional release-signing configuration applied.');
