#!/bin/sh
set -eu
cd "$(mktemp -d)"

if [ "$1" = newkey ] || [ "$1" = release ]; then
    umask 077
    # Standard input comes from Windows. Keep the password inside this disposable container.
    tr -d '\r' > key.pass
    test -s key.pass
fi

if [ "$1" = newkey ]; then
    test ! -e /signing/release.p12
    keytool -genkeypair -alias gameportal-tv -keyalg RSA -keysize 3072 -validity 12000 \
        -dname 'CN=Gameportal TV' -storetype PKCS12 -keystore /signing/release.p12 \
        -storepass:file key.pass
    exit 0
fi

jar xf /project/build/sdk/platform-36_r02.zip android-36/android.jar
jar xf /project/build/sdk/build-tools_r36_linux.zip
export PATH="$PWD/android-16:$PATH"
chmod +x android-16/aapt2 android-16/d8 android-16/zipalign android-16/apksigner
platform="$PWD/android-36/android.jar"
bundletool() {
    java -jar /project/build/sdk/bundletool-all-1.18.3.jar "$@"
}

javac -encoding UTF-8 -d checks /project/src/TvPage.java /project/tools/Configure.java /project/tests/*.java
java -cp checks no.hereme.gameportal.tv.TvPageTest
java -cp checks no.hereme.gameportal.tv.Configure > BuildConfig.java

aapt2 compile --dir /project/res -o resources.zip
aapt2 link -I "$platform" --manifest /project/AndroidManifest.xml --java generated \
    --version-code "$2" --version-name "1.$2" -o package.apk resources.zip
javac -encoding UTF-8 --release 8 -classpath "$platform" -d classes \
    /project/src/*.java BuildConfig.java generated/no/hereme/gameportal/tv/R.java
d8 --release --min-api 26 --lib "$platform" classes/no/hereme/gameportal/tv/*.class
# Convert the very same linked resources to the module layout Play expects.
aapt2 convert --output-format proto -o base.apk package.apk
mkdir -p base/manifest base/dex
(cd base && jar xf ../base.apk)
mv base/AndroidManifest.xml base/manifest/
cp classes.dex base/dex/
jar --create --file base.zip --no-manifest -C base .
bundletool build-bundle --modules=base.zip --output=Gameportal.aab
bundletool validate --bundle=Gameportal.aab

jar uf package.apk classes.dex
zipalign -f 4 package.apk aligned.apk
check_tv() {
    aapt2 dump badging "$1" > badging.txt
    grep -F "application: label='Gameportal'" badging.txt | grep -E "icon='.+' banner='.+'"
    grep -F "package: name='no.hereme.gameportal.tv' versionCode='$2'" badging.txt
    grep -F "leanback-launchable-activity: name='no.hereme.gameportal.tv.TvActivity'" badging.txt
    grep -F "uses-permission: name='android.permission.INTERNET'" badging.txt
    grep -F "uses-feature-not-required: name='android.hardware.touchscreen'" badging.txt
    grep -F "targetSdkVersion:'36'" badging.txt
}
check_tv aligned.apk "$2"

if [ "$1" = release ]; then
    apksigner sign --ks /signing/release.p12 --ks-key-alias gameportal-tv \
        --ks-pass file:key.pass --v4-signing-enabled false \
        --out Gameportal.apk aligned.apk
    apksigner verify --verbose --print-certs Gameportal.apk
    zipalign -c 4 Gameportal.apk
    jarsigner -keystore /signing/release.p12 -storepass:file key.pass Gameportal.aab gameportal-tv
    jarsigner -verify -strict -keystore /signing/release.p12 -storepass:file key.pass Gameportal.aab gameportal-tv
    bundletool validate --bundle=Gameportal.aab
    bundletool build-apks --bundle=Gameportal.aab --output=release.apks --mode=universal \
        --ks=/signing/release.p12 --ks-key-alias=gameportal-tv --ks-pass=file:key.pass
    jar xf release.apks universal.apk
    apksigner verify --verbose --print-certs universal.apk
    check_tv universal.apk "$2"
    for file in Gameportal.apk Gameportal.aab; do
        cp "$file" "/output/$file.part"
        mv "/output/$file.part" "/output/$file"
    done
fi
