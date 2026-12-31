# ことば軌道
5人で通話または対面で相談。招待リンクは仲間だけに共有し、再参加は同じブラウザで行います。作成から24時間で部屋を削除します。ホストの交代やメンバー入替は新しい部屋で行います。

## 起動と公開
Node 24 で npm ci 後、npx wrangler dev で起動。Cloudflare Workers の Git 連携でこのリポジトリを選び、ビルドなし、デプロイコマンド npx wrangler deploy を指定。または本人の端末から npx wrangler login と npx wrangler deploy を実行。Workers の静的アセットと SQLite Durable Objects を同一オリジンで提供します。GitHub Pages 単独では動作しません。無料枠を超えると利用制限があり、公開前にプランを確認してください。

## 動作確認
Python Playwright を導入し、CHROME に Chromium の実行パス、URL に起動先（末尾 /）を指定し python test.py を実行。5コンテキストで2ラウンド検証。判定音は発振処理を検査。iOS実機の音声は別途確認してください。
