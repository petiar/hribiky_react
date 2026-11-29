import 'dotenv/config';

export default {
  expo: {
    name: "Hríbiky",
    slug: "hribiky",
    scheme: "hribiky",
    plugins: [
      "expo-router",
      "expo-localization",
      "expo-font",
      ["react-native-maps", {
        "iosGoogleMapsApiKey": process.env.GOOGLE_MAPS_API_KEY,
        "androidGoogleMapsApiKey": process.env.GOOGLE_MAPS_API_KEY_ANDROID
      }]
    ],
    version: "1.1.1",
    orientation: "portrait",
    userInterfaceStyle: "light",
    newArchEnabled: true,
    icon: "./assets/icon.png",
    splash: {
      image: "./assets/splash.png",
      resizeMode: "contain",
      backgroundColor: "#ffffff"
    },
    ios: {
      supportsTablet: true,
      bundleIdentifier: "sk.hribiky.app",
      // Universal Links: odkaz na hribiky.sk / .cz otvorí appku (súbor na webe:
      // /.well-known/apple-app-site-association, hribiky/web AppLinksController).
      associatedDomains: ["applinks:hribiky.sk", "applinks:hribiky.cz"],
      buildNumber: "4",
      infoPlist: {
        NSLocationWhenInUseUsageDescription: "Aplikácia používa vašu aktuálnu polohu na automatické zaznamenanie GPS súradníc turistického rozcestníka (hríbika), ktorý pridávate do databázy. Súradnice sa uložia spolu so záznamom a zobrazia sa ostatným turistom na mape.",
        NSCameraUsageDescription: "Aplikácia používa kameru na fotenie turistických rozcestníkov (hríbikov). Odfotené snímky môžete priložiť k novému záznamu alebo komentáru a zdieľať ich s ostatnými turistami v aplikácii.",
        NSPhotoLibraryUsageDescription: "Aplikácia potrebuje prístup k fotoknižnici, aby ste mohli vybrať existujúce fotky turistických rozcestníkov (hríbikov) a priložiť ich k novému záznamu alebo komentáru v aplikácii.",
        NSPhotoLibraryAddUsageDescription: "Aplikácia ukladá fotky turistických rozcestníkov (hríbikov) do vašej fotoknižnice, ak si ich chcete ponechať lokálne po odfotení.",
        ITSAppUsesNonExemptEncryption: false,
      }
    },
    android: {
      package: "sk.hribiky.app",
      versionCode: 5,
      adaptiveIcon: {
        foregroundImage: "./assets/icon.png",
        backgroundColor: "#ffffff"
      },
      predictiveBackGestureEnabled: false,
      // App Links: úvod, detail hríbika (/{id}) a leaderboard otvorí appka, zvyšok webu ostane
      // v prehliadači. Overenie: /.well-known/assetlinks.json na webe (odtlačok certifikátu
      // z Play Console). Preklad ciest na obrazovky: app/+native-intent.tsx.
      intentFilters: [
        {
          action: "VIEW",
          autoVerify: true,
          data: ["hribiky.sk", "hribiky.cz"].flatMap(host => [
            { scheme: "https", host, path: "/" },
            { scheme: "https", host, path: "/leaderboard" },
            { scheme: "https", host, pathAdvancedPattern: "/[0-9]+" },
          ]),
          category: ["BROWSABLE", "DEFAULT"],
        },
      ],
      permissions: [
        "android.permission.ACCESS_FINE_LOCATION",
        "android.permission.ACCESS_COARSE_LOCATION",
        "android.permission.CAMERA",
        "android.permission.READ_EXTERNAL_STORAGE",
        "android.permission.WRITE_EXTERNAL_STORAGE"
      ],
      // expo-media-library (jeho config plugin sa aplikuje automaticky) pridáva tieto povolenia,
      // ale na Androide ukladanie do galérie nepoužívame (viď utils/photoGallery.ts).
      // READ_MEDIA_IMAGES/VIDEO Google Play povoľuje len so zdôvodnením, preto ich blokujeme.
      blockedPermissions: [
        "android.permission.READ_MEDIA_IMAGES",
        "android.permission.READ_MEDIA_VIDEO",
        "android.permission.READ_MEDIA_AUDIO",
        "android.permission.READ_MEDIA_VISUAL_USER_SELECTED"
      ]
    },
    web: {
      favicon: "./assets/favicon.png"
    },
    extra: {
      router: {},
      eas: {
        projectId: "cb85f0c9-f616-492e-ad3c-07d0f0c71a39"
      }
    }
  }
};