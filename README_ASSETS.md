Run `node scripts/decode-assets.js` to decode base64 placeholders into `assets/*.png`, copy them to Android `mipmap-*/ic_launcher.png`, and place them in the iOS `AppIcon.appiconset`.

Commands:

```bash
cd react-native-app
node scripts/decode-assets.js
```

Replace the generated PNGs with your real icons afterwards.