#!/bin/zsh
# usage: tools/run.sh <script.js>  — runs a jsc tool from project root
cd "$(dirname "$0")/.." || exit 1
JSC=/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc
exec "$JSC" "$@"
