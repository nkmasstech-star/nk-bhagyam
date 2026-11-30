#!/bin/bash
# Signs the Play bundle with the upload key.  Usage: tools/sign-aab.sh unsigned.aab keystore.jks out.aab
# The keystore password is read from the environment variable MALABAR_KEY_PASS (never stored in the repo).
set -e
IN=$1; KS=$2; OUT=$3
cp "$IN" "$OUT"
jarsigner -keystore "$KS" -storepass:env MALABAR_KEY_PASS -keypass:env MALABAR_KEY_PASS -sigalg SHA256withRSA -digestalg SHA-256 "$OUT" malabar
jarsigner -verify "$OUT" | tail -1
