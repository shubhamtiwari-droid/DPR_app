# DPR — InfinityFree Deployment Guide
# Complete step-by-step instructions

See the full guide in the chat. Quick reference:

FILES TO UPLOAD TO INFINITYFREE htdocs/:
  .htaccess
  index.html
  pages/
  assets/
  api/

FILES TO EDIT BEFORE UPLOADING:
  api/config.php   → fill in your MySQL details + JWT secret
  assets/js/api.js → set BASE_URL to your InfinityFree domain

ANDROID APK UPDATE:
  Replace android-api.js content into:
  DPRAndroid/app/src/main/assets/www/assets/js/api.js
  Then rebuild APK in Android Studio.
