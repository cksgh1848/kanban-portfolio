# Kanbanボード – タスク管理Webアプリケーション

Kanbanボードは、Kanban方式のタスク管理を行うシングルページWebアプリケーションです。Vue.js 3製のフロントエンドとExpress (Node.js) + SQLite3製のバックエンドで構成されており、ドラッグ＆ドロップによる直感的な操作でタスクの状態変更が可能です。また、担当者ごとのタスク絞り込みや担当者管理機能、完了済みタスクの自動クリーンアップなどの機能を備えています。

## 概要

このアプリケーションでは、タスクを「TO DO」「DOING」「DONE」の3つの状態で管理します。各タスクはカード形式でボード上に表示され、**ドラッグ＆ドロップ操作**で別のカラムに移動することでステータスを変更できます。タスクにはタイトル・詳細・担当者を設定でき、担当者ごとに表示をフィルタリングすることも可能です。担当者（ユーザー）は自由に追加でき、削除する際にはその担当者に割り当てられていたタスクは「未設定」の担当者に自動的に変更されます。また、**完了済み（DONE）のタスクは24時間後に自動削除**される仕様になっており、長期間放置されたタスクをクリーンアップします。

## デモ / スクリーンショット

以下はアプリケーションの画面例です:

### ボード全体ビュー（初期状態）
![ボード全体](frontend/public/screenshot-empty.png)

### 担当者フィルター未適用（全員表示）
![担当者未適用](frontend/public/screenshot-columns.png)

### 担当者フィルター適用中（例: 担当者2）
![担当者フィルター](frontend/public/screenshot-filter.png)

### タスク作成モーダル
![タスク作成](frontend/public/screenshot-task-create.png)

### タスク編集モーダル
![タスク編集](frontend/public/screenshot-task-edit.png)

### 担当者管理モーダル
![担当者管理](frontend/public/screenshot-assignee-manage.png)

### DONEタスク自動削除後の状態
![自動クリーンアップ](frontend/public/screenshot-after-cleanup.png)

### レスポンシブ表示（モバイル幅）
![モバイル表示](frontend/public/screenshot-responsive.png)

## 主な機能

- **ドラッグ＆ドロップ操作**: 状態変更や並び替えが直感的に可能。
- **タスク管理**: タスクの新規作成、編集、削除が可能。タイトル・詳細・担当者を設定できます。
- **カンバンボード**: タスクを「TO DO」「DOING」「DONE」の3列で表示。
- **担当者フィルター**: 担当者ごとに表示タスクをフィルタリング可能（未設定含む）。
- **担当者管理**: 担当者の追加・削除が可能で、削除時は自動的に「未設定」に変更。
- **自動クリーンアップ**: DONE状態のタスクは24時間経過後にデータベースから削除。
- **レスポンシブ対応**: モバイルサイズにも自動レイアウト調整。

## 使用技術

- **フロントエンド**: Vue.js 3, Pinia, Tailwind CSS, vuedraggable, Axios
- **バックエンド**: Node.js, Express, SQLite3, NanoID
- **開発ツール**: Vite, Nodemon

## アーキテクチャ

フロントエンド（SPA）とバックエンド（REST API）はHTTPのJSON通信で連携。データ永続化はSQLite3を用い、フロントエンド→API→DBの構造を取ります。

```mermaid
flowchart LR
    FE[Vue.js 3 SPA] -- API --> BE[Express API]
    BE --> DB[(SQLite3 DB)]
```

## セットアップ方法

```bash
# リポジトリ取得
git clone https://github.com/cksgh1848/kanban-portfolio.git
cd kanban-portfolio

# バックエンドセットアップ（ポート: 3001）
cd backend  
npm install  
node server.js  

# フロントエンドセットアップ（ポート: 5173）
cd ../frontend  
npm install  
npm run dev  
```

## テストと品質保証

- 手動で全機能（作成、編集、削除、ドラッグ、担当者切替、24時間経過削除）を確認済み
- 現時点で自動テスト（Jest等）は未導入
- 品質向上のため、今後テストスクリプト導入を計画中

## 今後の改善点

- TypeScript化による型安全性向上
- ユーザー認証機能とマルチユーザー対応
- タグ/締切/検索などの高機能化
- WebSocketによるリアルタイム同期
- Docker化とクラウドデプロイ (Heroku/Railway など)
