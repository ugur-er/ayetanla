/**
 * `assets/db/content.db` içerik sürümü.
 *
 * İçerik veritabanı yeniden üretildiğinde bu değer artırılmalı; uygulama ilk
 * açılışta eski kopyayı silip yeni paketlenmiş veritabanını kopyalar.
 * (`pipeline/05_optimize_app_db.py` aynı değeri `meta.content_version` olarak yazar.)
 */
export const CONTENT_VERSION = '1.3.0';
