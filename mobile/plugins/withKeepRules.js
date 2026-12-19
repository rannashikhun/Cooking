/**
 * Extra R8 keep rules for the release build.
 * Google's ads SDK uses WorkManager, whose database class is created by name.
 * R8's full mode dropped its empty constructor, so the app closed on start
 * ("Failed to create an instance of androidx.work.impl.WorkDatabase").
 */
const { withDangerousMod } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

const MARK = '# rannashikhun keep rules';
const RULES = `
${MARK}
-keep class * extends androidx.room.RoomDatabase { <init>(); }
-keep class androidx.work.impl.WorkDatabase_Impl { *; }
-keep class * extends androidx.work.ListenableWorker { <init>(android.content.Context, androidx.work.WorkerParameters); }
-keep class * extends androidx.work.InputMerger { <init>(); }
`;

module.exports = function withKeepRules(config) {
  return withDangerousMod(config, [
    'android',
    async (cfg) => {
      const file = path.join(cfg.modRequest.platformProjectRoot, 'app', 'proguard-rules.pro');
      const current = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
      if (!current.includes(MARK)) fs.writeFileSync(file, current + RULES);
      return cfg;
    },
  ]);
};
